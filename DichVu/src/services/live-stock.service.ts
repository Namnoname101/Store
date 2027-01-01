import { prisma, ItemStatus, FulfillmentType } from "@/lib/prisma";
import { getSupplierAdapter } from "@/services/suppliers/adapter.registry";
import { isAllowManualFulfillmentProduct } from "@/lib/product-types";

export interface LiveStockResult {
  productId: string;
  slug: string;
  title: string;
  stockCount: number;
  localStock: number;
  supplierStock: number;
  isAvailable: boolean;
  supplierPrice?: number;
  lastCheckedAt: string;
  fromCache: boolean;
}

interface StockCacheEntry {
  timestamp: number;
  data: LiveStockResult;
}

const STOCK_CACHE_TTL_MS = 30 * 1000; // 30 seconds debounce window
const stockCache = new Map<string, StockCacheEntry>();
const inFlightRequests = new Map<string, Promise<LiveStockResult>>();

export function invalidateLiveStockCache(productIdOrSlug?: string): void {
  if (!productIdOrSlug) {
    stockCache.clear();
    return;
  }
  const key = productIdOrSlug.trim();
  const entry = stockCache.get(key);
  stockCache.delete(key);
  if (entry?.data?.productId) stockCache.delete(entry.data.productId);
  if (entry?.data?.slug) stockCache.delete(entry.data.slug);
}

/**
 * Checks live stock for a product on-demand.
 * Uses Single-Flight Request Deduplication to prevent spamming upstream bots/APIs
 * when multiple users access the same product simultaneously.
 */
export async function getLiveProductStock(
  productIdOrSlug: string,
  forceRefresh: boolean = false
): Promise<LiveStockResult> {
  const cacheKey = productIdOrSlug.trim();
  const now = Date.now();

  // 1. Check in-memory cache if not forced
  if (!forceRefresh) {
    const cached = stockCache.get(cacheKey);
    if (cached && now - cached.timestamp < STOCK_CACHE_TTL_MS) {
      return {
        ...cached.data,
        fromCache: true,
      };
    }
  }

  // 2. Single-Flight Deduplication: If a query is already running, await it
  if (inFlightRequests.has(cacheKey)) {
    return await inFlightRequests.get(cacheKey)!;
  }

  // 3. Initiate fresh check
  const checkPromise = executeLiveStockCheck(productIdOrSlug);
  inFlightRequests.set(cacheKey, checkPromise);

  try {
    const result = await checkPromise;
    stockCache.set(cacheKey, { timestamp: Date.now(), data: result });
    if (result.slug && result.slug !== cacheKey) {
      stockCache.set(result.slug, { timestamp: Date.now(), data: result });
    }
    if (result.productId && result.productId !== cacheKey) {
      stockCache.set(result.productId, { timestamp: Date.now(), data: result });
    }
    return result;
  } finally {
    inFlightRequests.delete(cacheKey);
  }
}

async function executeLiveStockCheck(productIdOrSlug: string): Promise<LiveStockResult> {
  const product = await prisma.product.findFirst({
    where: {
      OR: [{ id: productIdOrSlug }, { slug: productIdOrSlug }],
    },
    include: {
      supplierMapping: {
        include: {
          supplier: true,
        },
      },
    },
  });

  if (!product) {
    return {
      productId: productIdOrSlug,
      slug: "",
      title: "Unknown",
      stockCount: 0,
      localStock: 0,
      supplierStock: 0,
      isAvailable: false,
      lastCheckedAt: new Date().toISOString(),
      fromCache: false,
    };
  }

  // Count local warehouse stock
  const localStock = await prisma.productItem.count({
    where: {
      productId: product.id,
      status: ItemStatus.AVAILABLE,
    },
  });

  let liveSupplierStock = product.supplierMapping?.supplierStock || 0;
  let supplierPrice = product.supplierMapping?.supplierPrice;

  // If dropship with active supplier adapter, query live info
  if (
    product.fulfillmentType === FulfillmentType.API_DROPSHIP &&
    product.supplierMapping?.supplier?.isActive
  ) {
    liveSupplierStock = 0;
    let primarySucceeded = false;
    let primaryNotFound = false;
    let anyAltSucceeded = false;
    let detectedSupplierCode = product.supplierMapping.supplierProductCode;

    try {
      const adapter = getSupplierAdapter(product.supplierMapping.supplier.type);
      const info = await adapter.fetchProductInfo(
        {
          baseUrl: product.supplierMapping.supplier.baseUrl,
          apiKey: product.supplierMapping.supplier.apiKey,
          apiSecret: product.supplierMapping.supplier.apiSecret,
        },
        product.supplierMapping.supplierProductCode
      );

      primarySucceeded = true;
      liveSupplierStock = Math.max(0, info.inStock);
      supplierPrice = info.price;
      detectedSupplierCode = info.supplierProductCode || detectedSupplierCode;
    } catch (primaryErr: any) {
      const errMsg = String(primaryErr?.message || primaryErr || "");
      const lowerMsg = errMsg.toLowerCase();
      primaryNotFound =
        lowerMsg.includes("not found") ||
        lowerMsg.includes("không tìm thấy") ||
        lowerMsg.includes("không tồn tại") ||
        lowerMsg.includes("không còn");
      console.warn(
        `[LiveStockService] Primary supplier fetch failed for ${product.slug}:`,
        errMsg
      );
    }

    // If primary supplier is out of stock or unavailable, check alternative suppliers for fallback stock
    if (liveSupplierStock === 0 && product.supplierMapping?.customConfig) {
      try {
        const parsed = JSON.parse(product.supplierMapping.customConfig);
        if (Array.isArray(parsed.alternativeSuppliers)) {
          const seenAltKeys = new Set<string>([
            `${product.supplierMapping.supplierId}:${product.supplierMapping.supplierProductCode}`,
          ]);
          for (const alt of parsed.alternativeSuppliers) {
            const altSupplier = await prisma.supplier.findFirst({
              where: {
                OR: [
                  { code: alt.supplierCode },
                  { id: alt.supplierId },
                ],
                isActive: true,
              },
            });
            if (!altSupplier) continue;
            const altKey = `${altSupplier.id}:${alt.supplierProductCode}`;
            if (seenAltKeys.has(altKey)) continue;
            seenAltKeys.add(altKey);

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
              anyAltSucceeded = true;
              if (altInfo.inStock > 0) {
                liveSupplierStock += altInfo.inStock;
                if (!supplierPrice || supplierPrice <= 0) {
                  supplierPrice = altInfo.price;
                }
              }
            } catch {
              // Ignore individual fallback supplier error and continue checking remaining alternatives
            }
          }
        }
      } catch {
        // ignore customConfig parsing errors
      }
    }

    if (primarySucceeded || anyAltSucceeded || primaryNotFound) {
      try {
        // Persist updated stock & code ONLY — never overwrite supplierPrice here so pricing.service.ts
        // anti-loss costIncreased spike guard is never poisoned by page-view probes.
        await prisma.supplierProductMapping.update({
          where: { id: product.supplierMapping.id },
          data: {
            supplierProductCode: detectedSupplierCode,
            supplierStock: liveSupplierStock,
            lastSyncAt: new Date(),
          },
        });
      } catch (dbErr: any) {
        console.warn(
          `[LiveStockService] Failed to persist live supplier stock for ${product.slug}:`,
          dbErr?.message || dbErr
        );
      }

      // Product visibility (isActive) is controlled by admin only.
      // Out-of-stock products remain active on storefront displaying "Hết hàng" with disabled purchase button,
      // so we must NOT auto re-activate products an admin has intentionally hidden.
    } else {
      liveSupplierStock = Math.max(0, product.supplierMapping.supplierStock);
    }
  }

  const isManualAllowed = isAllowManualFulfillmentProduct(product);
  const totalStock = isManualAllowed ? Math.max(localStock + liveSupplierStock, 999) : localStock + liveSupplierStock;
  const isAvailable = product.isActive && (totalStock > 0 || isManualAllowed);

  return {
    productId: product.id,
    slug: product.slug,
    title: product.title,
    stockCount: totalStock,
    localStock,
    supplierStock: liveSupplierStock,
    isAvailable,
    supplierPrice,
    lastCheckedAt: new Date().toISOString(),
    fromCache: false,
  };
}
