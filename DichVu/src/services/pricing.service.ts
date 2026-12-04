import { prisma, MarkupType } from "@/lib/prisma";
import { getSupplierAdapter } from "@/services/suppliers/adapter.registry";

export interface SyncProductResult {
  success: boolean;
  mappingId: string;
  productId: string;
  supplierProductCode: string;
  oldSupplierPrice: number;
  newSupplierPrice: number;
  supplierPrice: number;
  oldRetailPrice: number;
  newRetailPrice: number;
  retailPrice: number;
  inStock: number;
  isActive: boolean;
  isPaused: boolean;
  error?: string;
}

export interface BulkSyncError {
  mappingId: string;
  error: string;
}

export interface BulkSyncResult {
  totalMappings: number;
  syncedCount: number;
  pausedCount: number;
  errors: BulkSyncError[];
}

/**
 * Calculates normalized retail price based on supplier cost and markup rules.
 * Automatically rounds to the nearest 1,000 VND.
 * Enforces Loss Prevention Guard: retail price is never strictly less than supplier price.
 */
export function calculateRetailPrice(
  supplierPrice: number,
  markupType: string,
  markupValue: number
): number {
  let basePrice = supplierPrice;
  const normalizedType = markupType?.toUpperCase();

  if (normalizedType === MarkupType.PERCENTAGE) {
    basePrice = supplierPrice * (1 + markupValue / 100);
  } else if (normalizedType === MarkupType.FIXED_AMOUNT) {
    basePrice = supplierPrice + markupValue;
  } else {
    basePrice = supplierPrice + markupValue;
  }

  // For micro-transactions/SMM buff services (< 1,000 VND per unit), preserve exact integer price.
  // For standard products (keys, accounts >= 1,000 VND), round to nearest 1,000 VND.
  let retailPrice: number;
  if (basePrice < 1000) {
    retailPrice = Math.round(basePrice);
  } else {
    retailPrice = Math.round(basePrice / 1000) * 1000;
  }

  // Guard: Retail price must never be strictly less than supplierPrice
  if (retailPrice < supplierPrice) {
    retailPrice = supplierPrice;
  }

  return retailPrice;
}

/**
 * Synchronizes single product price and stock status directly from upstream supplier.
 * Updates supplier mapping price, recalculates retail price, and handles auto-pausing
 * when product is out of stock. Supports multi-supplier fallback checks.
 */
export async function syncProductFromSupplier(
  mappingId: string
): Promise<SyncProductResult> {
  const mapping = await prisma.supplierProductMapping.findUnique({
    where: { id: mappingId },
    include: {
      product: true,
      supplier: true,
    },
  });

  if (!mapping) {
    throw new Error(`Supplier product mapping not found: ${mappingId}`);
  }

  if (!mapping.product) {
    throw new Error(`Product not found for mapping: ${mappingId}`);
  }

  if (!mapping.supplier) {
    throw new Error(`Supplier not found for mapping: ${mappingId}`);
  }

  const adapter = getSupplierAdapter(mapping.supplier.type);
  const info = await adapter.fetchProductInfo(
    {
      baseUrl: mapping.supplier.baseUrl,
      apiKey: mapping.supplier.apiKey,
      apiSecret: mapping.supplier.apiSecret,
    },
    mapping.supplierProductCode
  );

  let totalStock = Math.max(0, info.inStock);
  let effectiveSupplierPrice = info.price > 0 ? info.price : mapping.supplierPrice;

  let parsedCustomConfig: Record<string, any> | null = null;
  if (mapping.customConfig) {
    try {
      parsedCustomConfig = JSON.parse(mapping.customConfig);
    } catch {
      parsedCustomConfig = null;
    }
  }

  // Aggregate live stock from alternative HTTP API suppliers (and Telegram fallbacks when primary is 0)
  if (Array.isArray(parsedCustomConfig?.alternativeSuppliers)) {
    const seenAltKeys = new Set<string>([
      `${mapping.supplierId}:${mapping.supplierProductCode}`,
    ]);
    for (const alt of parsedCustomConfig.alternativeSuppliers) {
      const altSupplier = await prisma.supplier.findFirst({
        where: {
          OR: [{ code: alt.supplierCode }, { id: alt.supplierId }],
          isActive: true,
        },
      });
      if (!altSupplier) continue;
      const altKey = `${altSupplier.id}:${alt.supplierProductCode}`;
      if (seenAltKeys.has(altKey)) continue;
      seenAltKeys.add(altKey);

      if (altSupplier.type === "TELEGRAM_BOT" && totalStock > 0) {
        continue;
      }

      try {
        const altAdapter = getSupplierAdapter(altSupplier.type);
        const altInfo = await altAdapter.fetchProductInfo(
          {
            baseUrl: altSupplier.baseUrl,
            apiKey: altSupplier.apiKey,
            apiSecret: altSupplier.apiSecret,
          },
          alt.supplierProductCode
        );
        if (altInfo.inStock > 0) {
          totalStock += altInfo.inStock;
          if (effectiveSupplierPrice <= 0 && altInfo.price > 0) {
            effectiveSupplierPrice = altInfo.price;
          }
        }
      } catch {
        // Skip flaky alternative supplier during stock aggregation
      }
    }
  }

  // Product visibility (isActive) is controlled by admin only.
  // Never re-activate products marked as discontinued ([NGỪNG BÁN]) or deactivated by admin.
  const isDiscontinued = mapping.product.title.includes("[NGỪNG BÁN]");
  const shouldBeActive = isDiscontinued ? false : mapping.product.isActive;
  // Price Lock Guard: preserve admin's fixed retail price when isAutoSync is false OR customConfig.priceLock is true
  const isPriceLocked = !mapping.isAutoSync || parsedCustomConfig?.priceLock === true;
  const targetRetailPrice = isPriceLocked
    ? mapping.product.price
    : calculateRetailPrice(effectiveSupplierPrice, mapping.markupType, mapping.markupValue);

  const [updatedMapping, updatedProduct] = await prisma.$transaction([
    prisma.supplierProductMapping.update({
      where: { id: mappingId },
      data: {
        supplierProductCode: info.supplierProductCode || mapping.supplierProductCode,
        supplierPrice: effectiveSupplierPrice,
        supplierStock: totalStock,
        lastSyncAt: new Date(),
      },
    }),
    prisma.product.update({
      where: { id: mapping.productId },
      data: {
        price: targetRetailPrice,
        isActive: shouldBeActive,
      },
    }),
  ]);

  return {
    success: true,
    mappingId: mapping.id,
    productId: mapping.productId,
    supplierProductCode: mapping.supplierProductCode,
    oldSupplierPrice: mapping.supplierPrice,
    newSupplierPrice: updatedMapping.supplierPrice,
    supplierPrice: updatedMapping.supplierPrice,
    oldRetailPrice: mapping.product.price,
    newRetailPrice: updatedProduct.price,
    retailPrice: updatedProduct.price,
    inStock: totalStock,
    isActive: updatedProduct.isActive,
    isPaused: totalStock === 0,
  };
}

/**
 * Iterates through all active mappings where auto-sync is enabled and synchronizes
 * pricing and inventory from suppliers. Handles individual errors gracefully.
 */
export async function syncAllActiveSuppliers(): Promise<BulkSyncResult> {
  const mappings = await prisma.supplierProductMapping.findMany({
    where: {
      isAutoSync: true,
      supplier: {
        isActive: true,
      },
    },
    select: {
      id: true,
      supplier: {
        select: {
          id: true,
          type: true,
          baseUrl: true,
          apiKey: true,
          apiSecret: true,
          currentBalance: true,
        },
      },
    },
  });

  // Refresh cached wallet balance once per unique active HTTP API supplier
  const strictThrowingBalanceTypes = new Set([
    "CANBOSO_BUYER",
    "DKEY",
    "HXN",
    "HACKTIM",
    "HACKLIKE17",
    "HACKLIKE17_API",
    "GENZSHOP",
  ]);
  const seenSupplierIds = new Set<string>();
  for (const m of mappings) {
    const sup = m.supplier;
    if (
      !sup ||
      sup.type === "TELEGRAM_BOT" ||
      sup.type === "DBOT_API" ||
      seenSupplierIds.has(sup.id)
    ) {
      continue;
    }
    seenSupplierIds.add(sup.id);
    try {
      const adapter = getSupplierAdapter(sup.type);
      if (typeof adapter.checkBalance === "function") {
        const balance = await adapter.checkBalance({
          baseUrl: sup.baseUrl,
          apiKey: sup.apiKey,
          apiSecret: sup.apiSecret,
        });
        const rounded = typeof balance === "number" ? Math.round(balance) : NaN;
        if (
          Number.isFinite(rounded) &&
          rounded >= 0 &&
          (rounded > 0 || sup.currentBalance === 0 || strictThrowingBalanceTypes.has(sup.type))
        ) {
          await prisma.supplier.update({
            where: { id: sup.id },
            data: { currentBalance: rounded },
          });
        }
      }
    } catch {
      // Preserve existing currentBalance when balance endpoint transiently fails
    }
  }

  const totalMappings = mappings.length;
  let syncedCount = 0;
  let pausedCount = 0;
  const errors: BulkSyncError[] = [];

  for (const mapping of mappings) {
    try {
      const result = await syncProductFromSupplier(mapping.id);
      syncedCount++;
      if (result.isPaused) {
        pausedCount++;
      }
    } catch (err: any) {
      errors.push({
        mappingId: mapping.id,
        error: err?.message || String(err),
      });
    }

    // Throttle supplier API requests to prevent supplier IP rate limiting
    await new Promise((resolve) => setTimeout(resolve, 200));
  }

  return {
    totalMappings,
    syncedCount,
    pausedCount,
    errors,
  };
}
