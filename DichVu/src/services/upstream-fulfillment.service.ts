import {
  prisma,
  OrderStatus,
  ItemStatus,
  FulfillmentType,
  UpstreamStatus,
} from "@/lib/prisma";
import { getSupplierAdapter } from "@/services/suppliers/adapter.registry";
import { fulfillCodexCreditOrder, isCodexProduct } from "@/services/codex-fulfillment.service";
import { releaseExpiredReservations } from "@/services/inventory.service";
import { fetchLiveSocialMetric } from "@/services/social-metrics.service";
import {
  notifyFulfillmentSuccess,
  notifyFulfillmentFailure,
  notifyInsufficientSupplierBalance,
  notifyPendingManualUpgrade,
} from "@/services/telegram-assistant/notification-dispatcher";
import { extractInviteEmailFromNote } from "@/lib/slot-invite";
import { normalizeDeliveredItemStrings } from "@/services/suppliers/secret-parser";
import { isSmmServiceTitleOrSlug } from "@/lib/product-types";
import { isLocketDnsProduct } from "@/lib/locket-username";
import { isSlotEmailInviteProduct } from "@/lib/slot-invite";
import { isAccountUpgradeProduct } from "@/lib/account-upgrade";

function mergeUpstreamOrderIds(
  existing?: string | null,
  incoming?: string | null
): string | null {
  const seen = new Set<string>();
  const merged: string[] = [];
  for (const raw of [existing, incoming]) {
    if (!raw) continue;
    for (const part of String(raw).split(",")) {
      const id = part.trim();
      if (id && !seen.has(id)) {
        seen.add(id);
        merged.push(id);
      }
    }
  }
  return merged.length > 0 ? merged.join(",") : null;
}

function countFulfilledQuantityForItem(
  existingItems: Array<{ secretContent: string }>
): number {
  let splitPlacedTotal = 0;
  for (const row of existingItems) {
    const matches = row.secretContent.matchAll(/\[SPLIT_PLACED_QTY:(\d+)\]/g);
    for (const m of matches) {
      const n = Number(m[1]);
      if (Number.isFinite(n) && n > 0) {
        splitPlacedTotal += n;
      }
    }
  }
  return splitPlacedTotal > 0 ? splitPlacedTotal : existingItems.length;
}

function isMailUpgradeSlotProduct(product?: { slug?: string | null; title?: string | null }): boolean {
  const slug = (product?.slug || "").toLowerCase();
  const title = (product?.title || "").toLowerCase();
  return (
    slug.includes("gemini-pro-5tb") ||
    slug.includes("slot-chinh-chu") ||
    slug.includes("slot-chatgpt-business") ||
    (slug.includes("icloud") && slug.includes("slot")) ||
    slug.includes("canva-pro-edu") ||
    slug.includes("autodesk") ||
    slug.includes("up-gemini") ||
    slug.includes("youtube") ||
    title.includes("nâng mail chính chủ") ||
    title.includes("up pro 5tb")
  );
}

export interface UpstreamFulfillmentResult {
  success: boolean;
  status: string;
  upstreamOrderId?: string | null;
  error?: string | null;
  itemsDelivered?: number;
}

/**
 * Fulfills dropship order items via configured upstream suppliers.
 *
 * @param orderId ID of the order to fulfill
 * @returns UpstreamFulfillmentResult
 */
export async function fulfillOrderViaUpstream(
  orderId: string
): Promise<UpstreamFulfillmentResult> {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: {
      orderItems: {
        include: {
          product: {
            include: {
              supplierMapping: {
                include: {
                  supplier: true,
                },
              },
            },
          },
        },
      },
    },
  });

  if (!order) {
    return {
      success: false,
      status: UpstreamStatus.FAILED,
      error: `Order not found: ${orderId}`,
    };
  }

  if (order.status !== OrderStatus.PAID) {
    return {
      success: false,
      status: order.upstreamStatus,
      error: `Order ${order.orderCode} is not in PAID status (current: ${order.status})`,
    };
  }

  const dropshipItems = order.orderItems.filter(
    (item) =>
      item.product?.fulfillmentType === FulfillmentType.API_DROPSHIP &&
      !isCodexProduct(item.product)
  );

  if (dropshipItems.length === 0) {
    const hasCodexItems = order.orderItems.some((item) => isCodexProduct(item.product));
    if (hasCodexItems) {
      const codexResult = await fulfillCodexCreditOrder(order.id);
      return {
        success: codexResult.success,
        status: codexResult.status,
        error: codexResult.error,
        itemsDelivered: codexResult.deliveredKey ? 1 : 0,
      };
    }

    await prisma.order.update({
      where: { id: order.id },
      data: {
        upstreamStatus: UpstreamStatus.NOT_APPLICABLE,
      },
    });

    return {
      success: true,
      status: UpstreamStatus.NOT_APPLICABLE,
    };
  }

  // Concurrency lock: atomically transition to PENDING_UPSTREAM only if not already PENDING_UPSTREAM or COMPLETED
  const lockAcquired = await prisma.order.updateMany({
    where: {
      id: order.id,
      upstreamStatus: {
        notIn: [UpstreamStatus.PENDING_UPSTREAM, UpstreamStatus.COMPLETED],
      },
    },
    data: {
      upstreamStatus: UpstreamStatus.PENDING_UPSTREAM,
    },
  });

  if (lockAcquired.count === 0) {
    // Another worker is running or it was already completed
    const current = await prisma.order.findUnique({
      where: { id: order.id },
      select: { upstreamStatus: true, upstreamOrderId: true },
    });
    return {
      success: current?.upstreamStatus === UpstreamStatus.COMPLETED,
      status: current?.upstreamStatus || UpstreamStatus.PENDING_UPSTREAM,
      upstreamOrderId: current?.upstreamOrderId,
      error:
        current?.upstreamStatus === UpstreamStatus.PENDING_UPSTREAM
          ? "Đang có tiến trình giao hàng tự động khác xử lý đơn này."
          : undefined,
    };
  }

  try {
    let lastUpstreamOrderId: string | null = order.upstreamOrderId || null;
    let capturedBaselineCount: number | null =
      typeof (order as any).buffStartCount === "number"
        ? (order as any).buffStartCount
        : null;
    let capturedBaselineSource: string | null =
      (order as any).buffBaselineSource || null;
    let totalKeysDelivered = 0;
    const MAX_RETRIES = 3;

    for (const item of dropshipItems) {
      // Check if this item was already delivered in a previous attempt or committed from reservation
      const existingDeliveredItems = await prisma.productItem.findMany({
        where: {
          orderId: order.id,
          productId: item.productId,
        },
        select: { secretContent: true },
      });
      const alreadyFulfilledCount = countFulfilledQuantityForItem(existingDeliveredItems);

      let quantityNeeded = item.quantity - alreadyFulfilledCount;
      if (quantityNeeded <= 0) {
        continue;
      }

      // Release any expired reservations first
      await releaseExpiredReservations();

      // Check if there are available warehouse items that can fulfill the remaining needed
      const availableWarehouseItems = await prisma.productItem.findMany({
        where: {
          productId: item.productId,
          status: ItemStatus.AVAILABLE,
        },
        take: quantityNeeded,
        orderBy: { createdAt: "asc" },
        select: { id: true },
      });

      if (availableWarehouseItems.length > 0) {
        const itemIds = availableWarehouseItems.map((ai) => ai.id);
        const updateResult = await prisma.productItem.updateMany({
          where: {
            id: { in: itemIds },
            status: ItemStatus.AVAILABLE,
          },
          data: {
            status: ItemStatus.SOLD,
            orderId: order.id,
            reservedUntil: null,
          },
        });

        totalKeysDelivered += updateResult.count;
        quantityNeeded -= updateResult.count;
      }

      // Only reclaim expired reservations or reservations belonging to EXPIRED/CANCELLED orders.
      // NEVER steal stock actively reserved for another PENDING order within its payment window!
      if (quantityNeeded > 0) {
        const reclaimableReservedItems = await prisma.productItem.findMany({
          where: {
            productId: item.productId,
            status: ItemStatus.RESERVED,
            orderId: { not: order.id },
            OR: [
              { reservedUntil: { lt: new Date() } },
              {
                order: {
                  status: {
                    in: [OrderStatus.EXPIRED, OrderStatus.CANCELLED],
                  },
                },
              },
            ],
          },
          take: quantityNeeded,
          orderBy: { createdAt: "asc" },
          select: { id: true },
        });

        if (reclaimableReservedItems.length > 0) {
          const reclaimIds = reclaimableReservedItems.map((ri) => ri.id);
          const updateResult = await prisma.productItem.updateMany({
            where: {
              id: { in: reclaimIds },
              status: ItemStatus.RESERVED,
            },
            data: {
              status: ItemStatus.SOLD,
              orderId: order.id,
              reservedUntil: null,
            },
          });

          totalKeysDelivered += updateResult.count;
          quantityNeeded -= updateResult.count;
          console.log(
            `[Fulfillment] Reclaimed ${updateResult.count} expired/cancelled warehouse item(s) for paid order ${order.orderCode}`
          );
        }
      }

      // If completely fulfilled from warehouse, skip calling external supplier
      if (quantityNeeded <= 0) {
        continue;
      }

      const mapping = item.product?.supplierMapping;
      if (!mapping || !mapping.supplier || !mapping.supplier.isActive) {
        const errorMsg = "Cần Chủ sở hữu xử lý: Cấu hình nhà cung cấp chưa khả dụng (supplier mapping missing or inactive).";
        await prisma.order.update({
          where: { id: order.id },
          data: {
            upstreamStatus: UpstreamStatus.FAILED,
            upstreamError: errorMsg,
          },
        });

        notifyFulfillmentFailure(
          order.orderCode,
          item.product?.title || "Sản phẩm",
          errorMsg
        ).catch((e) => console.error("[TelegramAssistant] notify failure err:", e));

        return {
          success: false,
          status: UpstreamStatus.FAILED,
          error: errorMsg,
        };
      }

      // Extract item-specific targetLink, or customerNote, or order customerNote
      const targetLink =
        (item as any).targetLink ||
        (item as any).customerNote ||
        order.customerNote ||
        undefined;

      // Kick off non-blocking baseline scan in parallel (up to 700ms inline, continues async in DB if slower)
      const baselineScanPromise =
        capturedBaselineCount === null && targetLink
          ? fetchLiveSocialMetric({
              targetLink,
              productTitle: item.product?.title,
              productSlug: item.product?.slug,
              maxWaitMs: 700,
              onResolved: async (metric) => {
                await prisma.order
                  .updateMany({
                    where: { id: order.id, buffStartCount: null },
                    data: {
                      buffStartCount: metric.count,
                      buffBaselineSource: metric.source,
                    },
                  })
                  .catch(() => {});
              },
            }).catch(() => null)
          : Promise.resolve(null);

      // 1. Gather all candidate suppliers for this product (deduplicated)
      interface CandidateSupplier {
        supplier: {
          id: string;
          name: string;
          code: string;
          type: string;
          baseUrl: string;
          apiKey: string;
          apiSecret: string | null;
          isActive: boolean;
        };
        supplierProductCode: string;
        supplierPrice: number;
        liveInStock: number | null;
      }

      const candidates: CandidateSupplier[] = [];
      const seenCandidates = new Set<string>();

      const addCandidate = (
        supplierObj: CandidateSupplier["supplier"],
        productCode: string,
        price: number
      ) => {
        const key = `${supplierObj.id}:${productCode}`;
        if (seenCandidates.has(key)) return;
        seenCandidates.add(key);
        candidates.push({
          supplier: supplierObj,
          supplierProductCode: productCode,
          supplierPrice: price,
          liveInStock: null,
        });
      };

      // Primary mapping supplier
      addCandidate(
        mapping.supplier,
        mapping.supplierProductCode,
        mapping.supplierPrice
      );

      // Check customConfig for alternative suppliers & split-order config
      let parsedCustomConfig: Record<string, any> | null = null;
      if (mapping.customConfig) {
        try {
          const parsed = JSON.parse(mapping.customConfig);
          if (parsed && typeof parsed === "object") {
            parsedCustomConfig = parsed;
          }
          if (Array.isArray(parsed.alternativeSuppliers)) {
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
              if (altSupplier) {
                addCandidate(
                  altSupplier,
                  alt.supplierProductCode,
                  alt.supplierPrice || alt.lastPrice || 999999999
                );
              }
            }
          }
        } catch (e) {
          // Ignore customConfig parse errors
        }
      }

      // 2. When multiple suppliers exist, probe live stock & live price for HTTP API suppliers
      // so the cheapest IN-STOCK supplier is tried first and out-of-stock suppliers are skipped immediately.
      if (candidates.length > 1) {
        await Promise.allSettled(
          candidates.map(async (candidate) => {
            if (candidate.supplier.type === "TELEGRAM_BOT") return;
            const adapter = getSupplierAdapter(candidate.supplier.type);
            if (typeof adapter.fetchProductInfo !== "function") return;
            try {
              const infoPromise = adapter.fetchProductInfo(
                {
                  baseUrl: candidate.supplier.baseUrl,
                  apiKey: candidate.supplier.apiKey,
                  apiSecret: candidate.supplier.apiSecret,
                },
                candidate.supplierProductCode
              );
              const info = await Promise.race([
                infoPromise,
                new Promise<null>((resolve) =>
                  setTimeout(() => resolve(null), 5500)
                ),
              ]);
              if (info) {
                candidate.liveInStock = Math.max(0, Number(info.inStock ?? 0));
                if (typeof info.price === "number" && info.price > 0) {
                  candidate.supplierPrice = info.price;
                }
              }
            } catch {
              // Keep configured fallback price & unknown live stock on transient probe errors
            }
          })
        );
      }

      // Rank candidates:
      //   Bucket 0: confirmed liveInStock >= quantityNeeded (in-stock first)
      //   Bucket 1: liveInStock === null (unprobed / Telegram / probe timeout)
      //   Bucket 2: confirmed liveInStock < quantityNeeded (out of stock -> tried only as last resort)
      // Within each bucket, sort strictly by supplierPrice ascending (cheapest first).
      const getStockRank = (c: CandidateSupplier): number => {
        if (c.liveInStock === null) return 1;
        return c.liveInStock >= quantityNeeded ? 0 : 2;
      };
      candidates.sort((a, b) => {
        const rankDiff = getStockRank(a) - getStockRank(b);
        if (rankDiff !== 0) return rankDiff;
        return a.supplierPrice - b.supplierPrice;
      });

      let purchaseResult: any = null;
      let lastError: string | null = null;
      let hadPartialDelivery = false;
      let hadAmbiguousUpstreamCreation = false;

      // 3. Try candidates in ranked order with strict anti-loss price ceiling & stable idempotency keys
      for (const candidate of candidates) {
        // HARD ANTI-LOSS PRICE CEILING GUARD:
        // Never auto-buy from a supplier whose unit cost exceeds what the customer paid!
        if (
          typeof candidate.supplierPrice === "number" &&
          candidate.supplierPrice > 0 &&
          item.price > 0 &&
          candidate.supplierPrice > item.price
        ) {
          lastError = `Anti-Loss Guard: Giá vốn NCC ${candidate.supplier.name} (${candidate.supplierPrice.toLocaleString("vi-VN")}đ) vượt giá khách trả (${item.price.toLocaleString("vi-VN")}đ). Đã bỏ qua để tránh lỗ!`;
          console.warn(`[Fulfillment] ${lastError} (order ${order.orderCode})`);
          continue;
        }

        const adapter = getSupplierAdapter(candidate.supplier.type);
        // STABLE IDEMPOTENCY KEY: DO NOT append _${attempt}!
        // Ensures retries & daemon re-runs never double-purchase on idempotent REST adapters.
        const stableIdempotencyCode = `${order.orderCode}_${item.id.slice(-8)}_${candidate.supplier.id.slice(-6)}`;

        for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
          if (attempt > 1 && process.env.NODE_ENV !== "test") {
            await new Promise((resolve) => setTimeout(resolve, attempt * 2000));
          }
          try {
            const itemCustomerNote = (item as any).customerNote || order.customerNote || undefined;
            const resolvedCustomerEmail = extractInviteEmailFromNote(
              itemCustomerNote,
              order.customerEmail
            );
            const resolvedCustomerAccounts = resolvedCustomerEmail
              ? Array.from({ length: Math.max(1, quantityNeeded) }, () => resolvedCustomerEmail)
              : undefined;
            purchaseResult = await adapter.buyProduct(
              {
                baseUrl: candidate.supplier.baseUrl,
                apiKey: candidate.supplier.apiKey,
                apiSecret: candidate.supplier.apiSecret,
              },
              candidate.supplierProductCode,
              quantityNeeded,
              stableIdempotencyCode,
              {
                link: targetLink,
                customerNote: itemCustomerNote,
                customerEmail: resolvedCustomerEmail,
                customerAccounts: resolvedCustomerAccounts,
                expectedPrice: candidate.supplierPrice,
                supplierPrice: candidate.supplierPrice,
                customConfig: parsedCustomConfig,
                splitOrder: parsedCustomConfig?.splitOrder,
              }
            );

            if (purchaseResult && purchaseResult.success) {
              lastError = null;
              break;
            }

            lastError = purchaseResult?.error || "Giao dịch không thành công";

            // Partial split-order safeguard FIRST: persist partial keys/qty & NEVER retry from scratch once some sub-orders succeeded
            if (
              purchaseResult &&
              typeof purchaseResult.partialDeliveredQuantity === "number" &&
              purchaseResult.partialDeliveredQuantity > 0
            ) {
              hadPartialDelivery = true;
              if (purchaseResult.upstreamOrderId) {
                lastUpstreamOrderId = mergeUpstreamOrderIds(
                  lastUpstreamOrderId,
                  purchaseResult.upstreamOrderId
                );
              }
              if (
                Array.isArray(purchaseResult.deliveredKeys) &&
                purchaseResult.deliveredKeys.length > 0
              ) {
                await prisma.productItem.createMany({
                  data: purchaseResult.deliveredKeys.map((key: string) => ({
                    productId: item.productId,
                    secretContent: key,
                    status: ItemStatus.SOLD,
                    orderId: order.id,
                  })),
                });
                totalKeysDelivered += purchaseResult.deliveredKeys.length;
              }
              quantityNeeded = Math.max(
                0,
                quantityNeeded - purchaseResult.partialDeliveredQuantity
              );
              break;
            }

            // If upstream already created/charged an order (upstreamOrderId present or paid/pending 409),
            // NEVER retry or failover (prevents double/triple real-money purchases!)
            const alreadyCreatedUpstream =
              Boolean(purchaseResult?.upstreamOrderId) ||
              /pending_manual|status\s*[:=]\s*"?paid"?|409\s*pending|đơn\s*hàng\s*đang\s*xử\s*lý/i.test(
                String(lastError)
              );
            if (alreadyCreatedUpstream) {
              hadAmbiguousUpstreamCreation = true;
              if (purchaseResult?.upstreamOrderId) {
                lastUpstreamOrderId = mergeUpstreamOrderIds(
                  lastUpstreamOrderId,
                  purchaseResult.upstreamOrderId
                );
              }
              break;
            }

            // Fail over immediately when retrying cannot fix this supplier's stock or wallet.
            if (
              typeof lastError === "string" &&
              /(?:hết\s*hàng|out\s*of\s*stock|sold\s*out|không\s*đủ\s*(?:hàng|số\s*lượng|tồn)|product\s*not\s*found|INSUFFICIENT_STOCK|STOCK_CHANGED|NOT_FULFILLABLE|PRODUCT_NOT_AVAILABLE|INSUFFICIENT_BALANCE|(?:HTTP\s*)?402|số\s*dư.*không\s*đủ|số\s*dư.*chưa\s*đủ|not\s+enough\s+balance|insufficient\s+balance)/i.test(
                lastError
              )
            ) {
              break;
            }
          } catch (err: any) {
            const msg = err?.message || "Lỗi kết nối máy chủ cấp phát";
            lastError = msg;
            // Ambiguous timeout: supplier may have charged wallet before socket closed!
            // Stop retries & failover immediately to prevent double-spend.
            if (
              err?.name === "AbortError" ||
              err?.name === "TimeoutError" ||
              /timeout|etimedout|aborted|econnreset/i.test(msg)
            ) {
              hadAmbiguousUpstreamCreation = true;
              break;
            }
          }
        }

        if ((purchaseResult && purchaseResult.success) || hadPartialDelivery || hadAmbiguousUpstreamCreation) {
          break;
        }
      }

      if (hadAmbiguousUpstreamCreation && (!purchaseResult || !purchaseResult.success)) {
        const manualMsg = `Tạm dừng tự động (nguy cơ đã tạo đơn ở NCC): ${lastError || "Timeout / đơn đang xử lý"}. Vui lòng kiểm tra đơn tại NCC trước khi đặt lại!`;
        await prisma.order.update({
          where: { id: order.id },
          data: {
            upstreamStatus: UpstreamStatus.PENDING_MANUAL,
            upstreamOrderId: lastUpstreamOrderId,
            upstreamError: manualMsg,
          },
        });
        notifyFulfillmentFailure(
          order.orderCode,
          item.product?.title || "Sản phẩm",
          manualMsg
        ).catch(() => {});
        return {
          success: false,
          status: UpstreamStatus.PENDING_MANUAL,
          upstreamOrderId: lastUpstreamOrderId,
          error: manualMsg,
        };
      }

      if (!purchaseResult || !purchaseResult.success) {
        const isBalanceIssue =
          typeof lastError === "string" &&
          (/(?:số\s*dư\s*không\s*đủ|ví\s*chưa\s*đủ|không\s*đủ\s*để|nạp\s*thêm|insufficient|balance|402)/i.test(lastError) ||
            lastError.includes("Lỗi kết nối Shop Xoài Non") ||
            lastError.includes("AUTH_KEY_DUPLICATED"));

        const primarySupplier = mapping.supplier;
        const amountNeeded = Math.max(10000, quantityNeeded * (mapping.supplierPrice || item.price || 20000));

        if (isBalanceIssue && process.env.NODE_ENV !== "test" && !process.env.VITEST) {
          if (isMailUpgradeSlotProduct(item.product)) {
            const manualNote = `Chờ xử lý thủ công (NCC ${primarySupplier.name} thiếu số dư): Đã chuyển đơn sang trạng thái Đang đợi.`;
            await prisma.order.update({
              where: { id: order.id },
              data: {
                upstreamStatus: UpstreamStatus.PENDING_MANUAL,
                upstreamError: null,
                reconciliationNote: order.reconciliationNote
                  ? `${order.reconciliationNote} - [Đang đợi xử lý thủ công]`
                  : "[Đang đợi xử lý thủ công]",
              },
            });

            notifyPendingManualUpgrade(
              order.orderCode,
              item.product?.title || "Sản phẩm",
              order.customerEmail,
              manualNote
            ).catch((e) => console.error("[TelegramAssistant] notify pending manual err:", e));

            notifyInsufficientSupplierBalance({
              orderCode: order.orderCode,
              orderId: order.id,
              productTitle: item.product?.title || "Sản phẩm",
              supplier: primarySupplier,
              amountNeeded,
            }).catch((e) => console.error("[TelegramAssistant] notify insufficient balance err:", e));

            return {
              success: false,
              status: UpstreamStatus.PENDING_MANUAL,
              error: manualNote,
            };
          }

          const waitingErrorMsg = `Chờ nạp tiền NCC: Số dư ví ${primarySupplier.name} không đủ. Đã gửi ảnh VietQR nạp tiền tới Telegram Chủ sở hữu.`;
          await prisma.order.update({
            where: { id: order.id },
            data: {
              upstreamStatus: UpstreamStatus.AWAITING_SUPPLIER_PAYMENT,
              upstreamOrderId: lastUpstreamOrderId,
              upstreamError: waitingErrorMsg,
            },
          });

          notifyInsufficientSupplierBalance({
            orderCode: order.orderCode,
            orderId: order.id,
            productTitle: item.product?.title || "Sản phẩm",
            supplier: primarySupplier,
            amountNeeded,
          }).catch((e) => console.error("[TelegramAssistant] notify insufficient balance err:", e));

          return {
            success: false,
            status: UpstreamStatus.AWAITING_SUPPLIER_PAYMENT,
            error: waitingErrorMsg,
          };
        }

        if (isMailUpgradeSlotProduct(item.product)) {
          const manualReason = lastError || "Đang đợi hệ thống / Admin xử lý thủ công";
          await prisma.order.update({
            where: { id: order.id },
            data: {
              upstreamStatus: UpstreamStatus.PENDING_MANUAL,
              upstreamError: null,
              reconciliationNote: order.reconciliationNote
                ? `${order.reconciliationNote} - [Đang đợi xử lý thủ công]`
                : "[Đang đợi xử lý thủ công]",
            },
          });

          notifyPendingManualUpgrade(
            order.orderCode,
            item.product?.title || "Sản phẩm",
            order.customerEmail,
            manualReason
          ).catch((e) => console.error("[TelegramAssistant] notify pending manual err:", e));

          return {
            success: false,
            status: UpstreamStatus.PENDING_MANUAL,
            error: manualReason,
          };
        }

        const errorMsg = `Cần Chủ sở hữu xử lý: ${lastError || "Lỗi cấp phát tự động"}`;
        await prisma.order.update({
          where: { id: order.id },
          data: {
            upstreamStatus: UpstreamStatus.FAILED,
            upstreamOrderId: lastUpstreamOrderId,
            upstreamError: errorMsg,
          },
        });

        notifyFulfillmentFailure(
          order.orderCode,
          item.product?.title || "Sản phẩm",
          errorMsg
        ).catch((e) => console.error("[TelegramAssistant] notify failure err:", e));

        return {
          success: false,
          status: UpstreamStatus.FAILED,
          error: errorMsg,
        };
      }

      if (purchaseResult.upstreamOrderId) {
        lastUpstreamOrderId = mergeUpstreamOrderIds(
          lastUpstreamOrderId,
          purchaseResult.upstreamOrderId
        );
      }

      const scannedBaseline = await baselineScanPromise;
      if (scannedBaseline && capturedBaselineCount === null) {
        capturedBaselineCount = scannedBaseline.count;
        capturedBaselineSource = scannedBaseline.source;
      }

      const normalizedKeys = Array.isArray(purchaseResult.deliveredKeys)
        ? purchaseResult.deliveredKeys.flatMap((k: string) => normalizeDeliveredItemStrings(k))
        : [];

      if (normalizedKeys.length > 0) {
        await prisma.productItem.createMany({
          data: normalizedKeys.map((key: string) => ({
            productId: item.productId,
            secretContent: key,
            status: ItemStatus.SOLD,
            orderId: order.id,
          })),
        });
        totalKeysDelivered += normalizedKeys.length;
      }

      const isServiceOrUpgradeItem =
        isMailUpgradeSlotProduct(item.product) ||
        (item.product?.slug || "").toLowerCase().startsWith("tang-") ||
        isSmmServiceTitleOrSlug({ title: item.product?.title, slug: item.product?.slug }) ||
        isLocketDnsProduct({ title: item.product?.title, slug: item.product?.slug }) ||
        isSlotEmailInviteProduct({ title: item.product?.title, slug: item.product?.slug }) ||
        isAccountUpgradeProduct({ title: item.product?.title, slug: item.product?.slug });

      if (!isServiceOrUpgradeItem && normalizedKeys.length < quantityNeeded) {
        const shortErr = `Nhà cung cấp chỉ giao ${normalizedKeys.length}/${quantityNeeded} key/tài khoản cho ${item.product?.title || "sản phẩm"}. Cần Admin kiểm tra & cấp bù!`;
        await prisma.order.update({
          where: { id: order.id },
          data: {
            upstreamStatus: UpstreamStatus.PENDING_MANUAL,
            upstreamOrderId: lastUpstreamOrderId,
            upstreamError: shortErr,
          },
        });
        notifyFulfillmentFailure(
          order.orderCode,
          item.product?.title || "Sản phẩm",
          shortErr
        ).catch(() => {});
        return {
          success: false,
          status: UpstreamStatus.PENDING_MANUAL,
          upstreamOrderId: lastUpstreamOrderId,
          itemsDelivered: totalKeysDelivered,
          error: shortErr,
        };
      }

      // Decrement supplierStock so inventory decreases when sold
      if (item.productId) {
        try {
          const mapping = await prisma.supplierProductMapping.findUnique({
            where: { productId: item.productId },
            select: { id: true, supplierStock: true },
          });
          if (mapping && mapping.supplierStock > 0) {
            await prisma.supplierProductMapping.update({
              where: { id: mapping.id },
              data: {
                supplierStock: Math.max(0, mapping.supplierStock - quantityNeeded),
              },
            });
          }
        } catch (stockErr) {
          console.warn(`Failed to decrement supplierStock for product ${item.productId}:`, stockErr);
        }
      }
    }

    // Update order as COMPLETED
    await prisma.order.update({
      where: { id: order.id },
      data: {
        upstreamStatus: UpstreamStatus.COMPLETED,
        upstreamOrderId: lastUpstreamOrderId,
        upstreamError: null,
        ...(capturedBaselineCount !== null
          ? {
              buffStartCount: capturedBaselineCount,
              buffBaselineSource: capturedBaselineSource,
            }
          : {}),
      },
    });

    notifyFulfillmentSuccess(
      order.orderCode,
      `Đã cấp phát ${totalKeysDelivered} sản phẩm tự động qua nhà cung cấp`
    ).catch((e) => console.error("[TelegramAssistant] notify success err:", e));

    return {
      success: true,
      status: UpstreamStatus.COMPLETED,
      upstreamOrderId: lastUpstreamOrderId,
      itemsDelivered: totalKeysDelivered,
    };
  } catch (unexpectedErr: any) {
    const errMsg = `Lỗi hệ thống khi cấp phát tự động: ${unexpectedErr?.message || String(unexpectedErr)}`;
    await prisma.order.updateMany({
      where: { id: order.id, upstreamStatus: UpstreamStatus.PENDING_UPSTREAM },
      data: {
        upstreamStatus: UpstreamStatus.FAILED,
        upstreamOrderId: order.upstreamOrderId || null,
        upstreamError: errMsg,
      },
    }).catch(() => {});
    notifyFulfillmentFailure(
      order.orderCode,
      dropshipItems[0]?.product?.title || "Sản phẩm",
      errMsg
    ).catch(() => {});
    return {
      success: false,
      status: UpstreamStatus.FAILED,
      error: errMsg,
    };
  }
}

/**
 * Retries upstream fulfillment for an order that previously failed or remains pending.
 *
 * @param orderId ID of the order to retry
 * @returns UpstreamFulfillmentResult
 */
export async function retryUpstreamFulfillment(
  orderId: string
): Promise<UpstreamFulfillmentResult> {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: {
      orderItems: { include: { product: true } },
    },
  });

  if (!order) {
    return {
      success: false,
      status: UpstreamStatus.FAILED,
      error: `Order not found: ${orderId}`,
    };
  }

  const hasCodex = order.orderItems.some((item) => isCodexProduct(item.product));
  const hasNonCodexDropship = order.orderItems.some(
    (item) =>
      item.product?.fulfillmentType === "API_DROPSHIP" &&
      !isCodexProduct(item.product)
  );

  if (hasCodex && !hasNonCodexDropship) {
    const codexRes = await fulfillCodexCreditOrder(order.id);
    return {
      success: codexRes.success,
      status: codexRes.status,
      error: codexRes.error,
      itemsDelivered: codexRes.deliveredKey ? 1 : 0,
    };
  }

  if (hasCodex && hasNonCodexDropship) {
    await fulfillCodexCreditOrder(order.id).catch(() => {});
  }

  if (
    order.upstreamStatus !== UpstreamStatus.FAILED &&
    order.upstreamStatus !== UpstreamStatus.AWAITING_SUPPLIER_PAYMENT &&
    order.upstreamStatus !== UpstreamStatus.PENDING_UPSTREAM &&
    order.upstreamStatus !== UpstreamStatus.PENDING_MANUAL &&
    !(hasCodex && hasNonCodexDropship)
  ) {
    return {
      success: false,
      status: order.upstreamStatus,
      error: `Order upstreamStatus is ${order.upstreamStatus}; only FAILED or PENDING_UPSTREAM orders can be retried`,
    };
  }

  // Break PENDING_UPSTREAM deadlock atomically so retryUpstreamFulfillment can re-acquire lock
  if (
    order.upstreamStatus === UpstreamStatus.PENDING_UPSTREAM ||
    (hasCodex && hasNonCodexDropship && order.upstreamStatus === UpstreamStatus.COMPLETED)
  ) {
    await prisma.order.updateMany({
      where: { id: order.id, upstreamStatus: order.upstreamStatus },
      data: { upstreamStatus: UpstreamStatus.FAILED },
    });
  }

  return await fulfillOrderViaUpstream(orderId);
}
