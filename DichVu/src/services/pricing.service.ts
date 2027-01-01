import { prisma, MarkupType, ItemStatus } from "@/lib/prisma";
import { getSupplierAdapter } from "@/services/suppliers/adapter.registry";
import { getProductCommissionRate } from "@/services/affiliate.service";
import { isAllowManualFulfillmentProduct } from "@/lib/product-types";
import {
  notifyAutoPilotSyncSummary,
  type AutoPilotSyncEvent,
} from "@/services/telegram-assistant/notification-dispatcher";
import { syncSnapshotAndNotifyCodexLowBalance } from "@/services/codex-fulfillment.service";

/**
 * Out-of-stock auto-hide grace window: keep temporarily out-of-stock products visible
 * on the storefront ("Tạm hết hàng") for 2-3 days (~60 hours / 240 x 15m sync cycles)
 * before Auto-Pilot hides them (autoPausedByStock: true). Immediately restored on restock.
 */
export const AUTO_HIDE_OOS_THRESHOLD = 240;
export const AUTO_HIDE_OOS_DURATION_MS = 60 * 60 * 60 * 1000; // 60 hours (~2.5 days)
const DEAD_SKU_ALERT_COOLDOWN_MS = 24 * 60 * 60 * 1000;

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
  autoPilotEvents?: AutoPilotSyncEvent[];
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
  events?: AutoPilotSyncEvent[];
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
 * Computes the minimum safe Charm retail price so that even after a 5% referral coupon
 * AND CTV commission payout, Shop Net Profit remains strictly greater than CTV Commission
 * with a healthy margin floor.
 */
export function computeSafeMinRetailPrice(
  supplierCost: number,
  ctvRatePct: number = 10
): number {
  if (!Number.isFinite(supplierCost) || supplierCost <= 0) return 0;

  const r = Math.min(Math.max(ctvRatePct, 0), 35) / 100;
  const denom = 0.95 * (1 - 2 * r);
  const ctvSafeFloor = Math.ceil((supplierCost + 1) / (denom > 0.1 ? denom : 0.5));

  // Micro SMM per-unit items (< 1,000 VND)
  if (supplierCost < 1000) {
    return Math.max(ctvSafeFloor, Math.ceil(supplierCost * 1.5));
  }

  // Small items (1,000 - 14,999 VND): round up to clean .000đ
  if (supplierCost < 15000) {
    const raw = Math.max(ctvSafeFloor, Math.ceil(supplierCost * 1.5));
    return Math.ceil(raw / 1000) * 1000;
  }

  // Standard digital items (>= 15,000 VND): Charm Pricing ending in 9,000đ
  const raw = Math.max(ctvSafeFloor, Math.ceil(supplierCost * 1.45));
  const charm = Math.ceil((raw - 9000) / 10000) * 10000 + 9000;
  return Math.max(charm, Math.ceil(raw / 1000) * 1000);
}

function isUpstreamNotFoundError(err: any): boolean {
  const msg = String(err?.message || err || "").toLowerCase();
  return /không tìm thấy|not found|\b404\b|removed|deleted|không tồn tại|invalid product/i.test(
    msg
  );
}

/**
 * Synchronizes single product price and stock status directly from upstream supplier.
 * Includes Auto-Pilot 24/7 safeguards:
 *  1. Auto-Failover promotion when primary SKU is deleted upstream and an HTTP alternative has live stock.
 *  2. Anti-Loss Price Spike Guard (even on priceLock=true products) ensuring Shop Net Profit > CTV Commission.
 *  3. Smart Auto-Hide after 3 consecutive OOS cycles (or immediately on deleted SKU) & instant Auto-Restore
 *     on restock, while strictly respecting manual admin hides and [NGỪNG BÁN].
 */
export async function syncProductFromSupplier(
  mappingId: string
): Promise<SyncProductResult> {
  const mapping = await prisma.supplierProductMapping.findUnique({
    where: { id: mappingId },
    include: {
      product: {
        include: {
          category: { select: { name: true, slug: true } },
        },
      },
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

  let parsedCustomConfig: Record<string, any> | null = null;
  if (mapping.customConfig) {
    try {
      parsedCustomConfig = JSON.parse(mapping.customConfig);
    } catch {
      parsedCustomConfig = null;
    }
  }
  const nextCustomConfig: Record<string, any> = parsedCustomConfig
    ? { ...parsedCustomConfig }
    : {};

  const events: AutoPilotSyncEvent[] = [];
  const adapter = getSupplierAdapter(mapping.supplier.type);

  let primaryInfo: {
    supplierProductCode?: string;
    name?: string;
    price: number;
    inStock: number;
  } | null = null;
  let primaryNotFound = false;
  let primaryFetchError: any = null;

  try {
    primaryInfo = await adapter.fetchProductInfo(
      {
        baseUrl: mapping.supplier.baseUrl,
        apiKey: mapping.supplier.apiKey,
        apiSecret: mapping.supplier.apiSecret,
      },
      mapping.supplierProductCode
    );
    if (
      primaryInfo.name === "Sản phẩm không tìm thấy" ||
      (primaryInfo.price === 0 && primaryInfo.inStock === 0)
    ) {
      primaryNotFound = true;
    }
  } catch (err: any) {
    if (isUpstreamNotFoundError(err)) {
      primaryNotFound = true;
    } else {
      primaryFetchError = err;
    }
  }

  let primaryStock = primaryInfo ? Math.max(0, primaryInfo.inStock) : 0;
  let totalStock = primaryStock;
  let effectiveSupplierPrice =
    primaryInfo && primaryInfo.price > 0 ? primaryInfo.price : mapping.supplierPrice;

  let activeSupplierId = mapping.supplierId;
  let activeSupplierCode = mapping.supplier.code;
  let activeProductCode = primaryInfo?.supplierProductCode || mapping.supplierProductCode;

  interface LiveAltCandidate {
    supplierId: string;
    supplierCode: string;
    supplierProductCode: string;
    price: number;
    inStock: number;
  }
  let bestLiveHttpAlt: LiveAltCandidate | null = null;
  let firstExistingHttpAlt: LiveAltCandidate | null = null;
  let anyAltSucceeded = false;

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
        anyAltSucceeded = true;
        const altExistsOnApi =
          altInfo.name !== "Sản phẩm không tìm thấy" &&
          (altInfo.price > 0 || altInfo.inStock > 0);
        const altPrice = altInfo.price > 0 ? altInfo.price : Number(alt.supplierPrice || 0);
        if (altExistsOnApi && altSupplier.type !== "TELEGRAM_BOT" && !firstExistingHttpAlt) {
          firstExistingHttpAlt = {
            supplierId: altSupplier.id,
            supplierCode: altSupplier.code,
            supplierProductCode: altInfo.supplierProductCode || alt.supplierProductCode,
            price: altPrice > 0 ? altPrice : mapping.supplierPrice,
            inStock: Math.max(0, altInfo.inStock),
          };
        }
        if (altInfo.inStock > 0) {
          totalStock += altInfo.inStock;
          if (effectiveSupplierPrice <= 0 && altPrice > 0) {
            effectiveSupplierPrice = altPrice;
          }
          if (altSupplier.type !== "TELEGRAM_BOT" && altPrice > 0) {
            if (!bestLiveHttpAlt || altPrice < bestLiveHttpAlt.price) {
              bestLiveHttpAlt = {
                supplierId: altSupplier.id,
                supplierCode: altSupplier.code,
                supplierProductCode: altInfo.supplierProductCode || alt.supplierProductCode,
                price: altPrice,
                inStock: altInfo.inStock,
              };
            }
          }
        }
      } catch {
        // Skip flaky alternative supplier during stock aggregation
      }
    }
  }

  // If primary failed with a transient network/API error (not 404) and NO alternative succeeded, rethrow so caller records sync error
  if (primaryFetchError && !anyAltSucceeded) {
    throw primaryFetchError;
  }

  // 1. AUTO-FAILOVER PROMOTION: If primary SKU was removed/deleted upstream and an HTTP API alternative exists
  // (preferring one with live stock > 0; otherwise an existing valid SKU waiting for restock), promote it cleanly.
  const promotedAlt = bestLiveHttpAlt || (primaryNotFound ? firstExistingHttpAlt : null);
  if (primaryNotFound && promotedAlt) {
    const oldSourceLabel = `${mapping.supplier.code}#${mapping.supplierProductCode}`;
    activeSupplierId = promotedAlt.supplierId;
    activeSupplierCode = promotedAlt.supplierCode;
    activeProductCode = promotedAlt.supplierProductCode;
    if (promotedAlt.price > 0) {
      effectiveSupplierPrice = promotedAlt.price;
    }
    primaryStock = promotedAlt.inStock;
    primaryNotFound = false;

    if (Array.isArray(nextCustomConfig.alternativeSuppliers)) {
      nextCustomConfig.alternativeSuppliers = nextCustomConfig.alternativeSuppliers.filter(
        (a: any) =>
          !(
            (a.supplierCode === promotedAlt.supplierCode ||
              a.supplierId === promotedAlt.supplierId) &&
            String(a.supplierProductCode) === String(promotedAlt.supplierProductCode)
          )
      );
    }
    nextCustomConfig.lastAutoPromotedAt = new Date().toISOString();

    if (mapping.product.isActive) {
      events.push({
        type: "AUTO_FAILOVER_PROMOTED",
        slug: mapping.product.slug,
        title: mapping.product.title,
        detail: `${oldSourceLabel} đã mất -> chuyển sang ${activeSupplierCode}#${activeProductCode} (vốn ${effectiveSupplierPrice.toLocaleString("vi-VN")}đ, kho ${promotedAlt.inStock})`,
      });
    }
  }

  // 2. PRICING + ANTI-LOSS PRICE SPIKE GUARD
  const isDiscontinued = mapping.product.title.includes("[NGỪNG BÁN]");
  const isPriceLocked = !mapping.isAutoSync || parsedCustomConfig?.priceLock === true;
  let targetRetailPrice = isPriceLocked
    ? mapping.product.price
    : calculateRetailPrice(effectiveSupplierPrice, mapping.markupType, mapping.markupValue);
  let nextMarkupValue = mapping.markupValue;
  let pausedByPriceSpikeNow = false;

  // Worst-case active wholesale cost: if primary is OOS but orders will route to bestLiveHttpAlt, guard against alt cost too
  const activeCostForGuard =
    primaryStock === 0 && bestLiveHttpAlt
      ? Math.max(effectiveSupplierPrice, bestLiveHttpAlt.price)
      : effectiveSupplierPrice;

  const isManuallyDisabled =
    !mapping.product.isActive &&
    parsedCustomConfig?.autoPausedByStock !== true &&
    parsedCustomConfig?.autoPausedByPriceSpike !== true;

  if (
    !isDiscontinued &&
    !isManuallyDisabled &&
    activeCostForGuard > 0 &&
    totalStock > 0
  ) {
    const ctvRatePct = getProductCommissionRate(
      mapping.product.category?.name,
      10.0,
      mapping.product.slug
    );
    const r = Math.min(Math.max(ctvRatePct, 0), 35) / 100;
    const netAfterCoupon = 0.95 * targetRetailPrice;
    const ctvPayout = netAfterCoupon * r;
    const shopNetProfit = netAfterCoupon - ctvPayout - activeCostForGuard;

    const outrightLoss = targetRetailPrice < activeCostForGuard;

    // ALWAYS enforce Shop Net Profit > CTV Commission (never bypass on auto-sync or cached cost!)
    if (outrightLoss || shopNetProfit <= ctvPayout) {
      // Extreme price spike (> 2.2x jump on items >= 10k) -> pause for admin verification instead of silently listing crazy price
      if (mapping.supplierPrice >= 10000 && activeCostForGuard > mapping.supplierPrice * 2.2) {
        pausedByPriceSpikeNow = true;
        nextCustomConfig.autoPausedByPriceSpike = true;
        nextCustomConfig.lastPriceSpikeAt = new Date().toISOString();
        if (mapping.product.isActive) {
          events.push({
            type: "PRICE_SPIKE_PAUSED",
            slug: mapping.product.slug,
            title: mapping.product.title,
            detail: `Giá nhập tăng đột biến ${mapping.supplierPrice.toLocaleString("vi-VN")}đ -> ${activeCostForGuard.toLocaleString("vi-VN")}đ (>2.2x). Đã tạm ẩn để tránh lỗ!`,
          });
        }
      } else {
        const safeRetail = computeSafeMinRetailPrice(activeCostForGuard, ctvRatePct);
        if (safeRetail > targetRetailPrice) {
          const prevRetail = targetRetailPrice;
          targetRetailPrice = safeRetail;
          if (mapping.markupType === MarkupType.FIXED_AMOUNT) {
            nextMarkupValue = Math.max(0, safeRetail - activeCostForGuard);
          }
          nextCustomConfig.retailPrice = safeRetail;
          nextCustomConfig.supplierCost = activeCostForGuard;
          nextCustomConfig.lastAntiLossBumpAt = new Date().toISOString();
          events.push({
            type: "PRICE_SPIKE_BUMPED",
            slug: mapping.product.slug,
            title: mapping.product.title,
            detail: `NCC tăng vốn ${mapping.supplierPrice.toLocaleString("vi-VN")}đ -> ${activeCostForGuard.toLocaleString("vi-VN")}đ | Giá bán tự nâng ${prevRetail.toLocaleString("vi-VN")}đ -> ${safeRetail.toLocaleString("vi-VN")}đ`,
          });
        }
      }
    }
  }

  // 3. SMART AUTO-HIDE / AUTO-RESTORE VISIBILITY (respects local stock, manual-allowed products, and manual admin hides)
  const localAvailableCount = await prisma.productItem.count({
    where: {
      productId: mapping.productId,
      status: ItemStatus.AVAILABLE,
    },
  });
  const manualAllowed = isAllowManualFulfillmentProduct(mapping.product);
  const effectiveAvailableTotal = localAvailableCount + totalStock;

  let shouldBeActive = isDiscontinued ? false : mapping.product.isActive;

  if (isDiscontinued) {
    shouldBeActive = false;
  } else if (pausedByPriceSpikeNow) {
    shouldBeActive = false;
  } else if (effectiveAvailableTotal > 0 || manualAllowed) {
    nextCustomConfig.outOfStockStreak = 0;
    delete nextCustomConfig.outOfStockSince;

    // Auto-restore ONLY products that were previously auto-paused by Auto-Pilot (never override manual admin hides)
    if (
      !mapping.product.isActive &&
      (parsedCustomConfig?.autoPausedByStock === true ||
        parsedCustomConfig?.autoPausedByPriceSpike === true)
    ) {
      shouldBeActive = true;
      nextCustomConfig.autoPausedByStock = false;
      nextCustomConfig.autoPausedByPriceSpike = false;
      nextCustomConfig.lastAutoRestoredAt = new Date().toISOString();
      events.push({
        type: "AUTO_RESTORED",
        slug: mapping.product.slug,
        title: mapping.product.title,
        detail: `Kho đã có lại ${effectiveAvailableTotal} slot (${activeSupplierCode}) -> đã tự bật mở bán lại!`,
      });
    } else if (parsedCustomConfig?.autoPausedByStock === true) {
      nextCustomConfig.autoPausedByStock = false;
    }
  } else {
    // Out of stock everywhere (localAvailableCount === 0 && totalStock === 0 && !manualAllowed)
    const nextStreak = (Number(parsedCustomConfig?.outOfStockStreak) || 0) + 1;
    const oosSinceIso =
      typeof parsedCustomConfig?.outOfStockSince === "string" && parsedCustomConfig.outOfStockSince
        ? parsedCustomConfig.outOfStockSince
        : typeof parsedCustomConfig?.autoPausedAt === "string" && parsedCustomConfig.autoPausedAt
        ? parsedCustomConfig.autoPausedAt
        : new Date().toISOString();
    const oosSinceMs = new Date(oosSinceIso).getTime();
    const oosElapsedMs = Number.isFinite(oosSinceMs) ? Math.max(0, Date.now() - oosSinceMs) : 0;

    nextCustomConfig.outOfStockStreak = nextStreak;
    nextCustomConfig.outOfStockSince = oosSinceIso;

    const shouldAutoHideNow =
      primaryNotFound ||
      oosElapsedMs >= AUTO_HIDE_OOS_DURATION_MS ||
      nextStreak >= AUTO_HIDE_OOS_THRESHOLD;

    if (!mapping.product.isActive && parsedCustomConfig?.autoPausedByStock === true && !shouldAutoHideNow) {
      // Un-hide items paused prematurely before the 2-3 day grace period so storefront displays "Tạm hết hàng"
      shouldBeActive = true;
      nextCustomConfig.autoPausedByStock = false;
    } else if (mapping.product.isActive && shouldAutoHideNow) {
      shouldBeActive = false;
      nextCustomConfig.autoPausedByStock = true;
      nextCustomConfig.autoPausedAt = new Date().toISOString();

      if (primaryNotFound) {
        const lastAlertMs = parsedCustomConfig?.lastDeadAlertAt
          ? new Date(parsedCustomConfig.lastDeadAlertAt).getTime()
          : 0;
        if (!lastAlertMs || Date.now() - lastAlertMs >= DEAD_SKU_ALERT_COOLDOWN_MS) {
          nextCustomConfig.lastDeadAlertAt = new Date().toISOString();
          events.push({
            type: "DEAD_SKU_HIDDEN",
            slug: mapping.product.slug,
            title: mapping.product.title,
            detail: `Mã ${mapping.supplier.code}#${mapping.supplierProductCode} không còn trên API & không có nguồn dự phòng còn kho -> đã tự ẩn`,
          });
        }
      } else {
        const elapsedHours = Math.round(oosElapsedMs / (60 * 60 * 1000));
        events.push({
          type: "AUTO_HIDDEN_OOS",
          slug: mapping.product.slug,
          title: mapping.product.title,
          detail: `Hết kho liên tục ${elapsedHours}h / ${nextStreak} chu kỳ (${mapping.supplier.code}#${mapping.supplierProductCode}) -> đã tạm ẩn, sẽ tự bật lại khi NCC có hàng`,
        });
      }
    }
  }

  const nextCustomConfigStr =
    Object.keys(nextCustomConfig).length > 0 ? JSON.stringify(nextCustomConfig) : mapping.customConfig;

  const [updatedMapping, updatedProduct] = await prisma.$transaction([
    prisma.supplierProductMapping.update({
      where: { id: mappingId },
      data: {
        supplierId: activeSupplierId,
        supplierProductCode: activeProductCode,
        supplierPrice: effectiveSupplierPrice,
        supplierStock: totalStock,
        markupValue: nextMarkupValue,
        customConfig: nextCustomConfigStr,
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
    supplierProductCode: updatedMapping.supplierProductCode,
    oldSupplierPrice: mapping.supplierPrice,
    newSupplierPrice: updatedMapping.supplierPrice,
    supplierPrice: updatedMapping.supplierPrice,
    oldRetailPrice: mapping.product.price,
    newRetailPrice: updatedProduct.price,
    retailPrice: updatedProduct.price,
    inStock: totalStock,
    isActive: updatedProduct.isActive,
    isPaused: totalStock === 0,
    autoPilotEvents: events,
  };
}

function withSyncTimeout<T>(promise: Promise<T>, timeoutMs: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`Timeout (${timeoutMs}ms) syncing ${label}`));
    }, timeoutMs);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

/**
 * Iterates through all active mappings where auto-sync is enabled and synchronizes
 * pricing, inventory, failover promotion, anti-loss guards, and auto-hide/auto-restore
 * across suppliers in parallel, emitting one batched Telegram report when transitions occur.
 */
let syncAllInFlight: Promise<BulkSyncResult> | null = null;

export async function syncAllActiveSuppliers(): Promise<BulkSyncResult> {
  if (syncAllInFlight) {
    return await syncAllInFlight;
  }
  syncAllInFlight = executeSyncAllActiveSuppliers().finally(() => {
    syncAllInFlight = null;
  });
  return await syncAllInFlight;
}

async function executeSyncAllActiveSuppliers(): Promise<BulkSyncResult> {
  const mappings = await prisma.supplierProductMapping.findMany({
    where: {
      supplier: {
        isActive: true,
      },
      OR: [
        { isAutoSync: true },
        { product: { fulfillmentType: "API_DROPSHIP", isActive: true } },
      ],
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

  // 1. Refresh cached wallet balance concurrently once per unique active HTTP API supplier
  const strictThrowingBalanceTypes = new Set([
    "CANBOSO_BUYER",
    "DKEY",
    "HXN",
    "HACKTIM",
    "HACKLIKE17",
    "HACKLIKE17_API",
    "GENZSHOP",
    "DSHOP_API",
  ]);
  const uniqueSuppliersMap = new Map<string, NonNullable<(typeof mappings)[number]["supplier"]>>();
  for (const m of mappings) {
    const sup = m.supplier;
    if (!sup || sup.type === "TELEGRAM_BOT" || sup.type === "DBOT_API") continue;
    if (!uniqueSuppliersMap.has(sup.id)) {
      uniqueSuppliersMap.set(sup.id, sup);
    }
  }

  await Promise.allSettled(
    Array.from(uniqueSuppliersMap.values()).map(async (sup) => {
      try {
        const adapter = getSupplierAdapter(sup.type);
        if (typeof adapter.checkBalance === "function") {
          const balance = await withSyncTimeout(
            adapter.checkBalance({
              baseUrl: sup.baseUrl,
              apiKey: sup.apiKey,
              apiSecret: sup.apiSecret,
            }),
            8000,
            `balance:${sup.id}`
          );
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
    })
  );

  // 2. Group mappings by supplier so distinct suppliers sync concurrently while each supplier stays rate-limit safe
  const mappingsBySupplier = new Map<string, typeof mappings>();
  for (const m of mappings) {
    const key = m.supplier?.id || "unknown";
    const bucket = mappingsBySupplier.get(key) || [];
    bucket.push(m);
    mappingsBySupplier.set(key, bucket);
  }

  const totalMappings = mappings.length;
  let syncedCount = 0;
  let pausedCount = 0;
  const errors: BulkSyncError[] = [];
  const allEvents: AutoPilotSyncEvent[] = [];

  await Promise.allSettled(
    Array.from(mappingsBySupplier.values()).map(async (supplierMappings) => {
      for (let i = 0; i < supplierMappings.length; i++) {
        const mapping = supplierMappings[i];
        try {
          const result = await withSyncTimeout(
            syncProductFromSupplier(mapping.id),
            12000,
            `mapping:${mapping.id}`
          );
          syncedCount++;
          if (result.isPaused) {
            pausedCount++;
          }
          if (result.autoPilotEvents && result.autoPilotEvents.length > 0) {
            allEvents.push(...result.autoPilotEvents);
          }
        } catch (err: any) {
          errors.push({
            mappingId: mapping.id,
            error: err?.message || String(err),
          });
        }

        if (i < supplierMappings.length - 1) {
          await new Promise((resolve) => setTimeout(resolve, 60));
        }
      }
    })
  );

  // 3. Emit one batched Telegram Auto-Pilot notification if any product state changed
  if (allEvents.length > 0) {
    await notifyAutoPilotSyncSummary(allEvents).catch((err) => {
      console.warn("[AutoPilot] Failed to dispatch batched Telegram summary:", err?.message || err);
    });
  }

  // 4. Periodic Codex/ModelAPI master balance safeguard (cooldown-throttled)
  if (
    process.env.NODE_ENV !== "test" &&
    !process.env.VITEST &&
    process.env.MODELAPI_SYSTEM_ACCESS_TOKEN
  ) {
    await syncSnapshotAndNotifyCodexLowBalance({ isPeriodic: true }).catch((err) => {
      console.warn("[CodexBalanceCheck] Periodic check err:", err?.message || err);
    });
  }

  return {
    totalMappings,
    syncedCount,
    pausedCount,
    errors,
    events: allEvents,
  };
}
