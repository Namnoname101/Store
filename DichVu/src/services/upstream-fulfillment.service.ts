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
import {
  notifyFulfillmentSuccess,
  notifyFulfillmentFailure,
  notifyInsufficientSupplierBalance,
  notifyPendingManualUpgrade,
} from "@/services/telegram-assistant/notification-dispatcher";

function isMailUpgradeSlotProduct(product?: { slug?: string | null; title?: string | null }): boolean {
  const slug = (product?.slug || "").toLowerCase();
  const title = (product?.title || "").toLowerCase();
  return (
    slug.includes("gemini-pro-5tb") ||
    slug.includes("slot-chinh-chu") ||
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

  let lastUpstreamOrderId: string | null = order.upstreamOrderId || null;
  let totalKeysDelivered = 0;
  const MAX_RETRIES = 3;

  for (const item of dropshipItems) {
    // Check if this item was already delivered in a previous attempt or committed from reservation
    const alreadyFulfilledCount = await prisma.productItem.count({
      where: {
        orderId: order.id,
        productId: item.productId,
      },
    });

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

    // If still needing items, check for items RESERVED by UNPAID orders
    // (A real paid order takes absolute priority over unconfirmed/abandoned carts to save supplier balance)
    if (quantityNeeded > 0) {
      const unconfirmedReservedItems = await prisma.productItem.findMany({
        where: {
          productId: item.productId,
          status: ItemStatus.RESERVED,
          orderId: { not: order.id },
          order: {
            status: {
              in: [OrderStatus.PENDING, OrderStatus.EXPIRED, OrderStatus.CANCELLED],
            },
          },
        },
        take: quantityNeeded,
        orderBy: { createdAt: "asc" },
        select: { id: true },
      });

      if (unconfirmedReservedItems.length > 0) {
        const reclaimIds = unconfirmedReservedItems.map((ri) => ri.id);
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
          `[Fulfillment] Reclaimed ${updateResult.count} warehouse item(s) from unpaid order(s) for paid order ${order.orderCode}`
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

    // 1. Gather all candidate suppliers for this product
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
    }

    const candidates: CandidateSupplier[] = [];

    // Primary mapping supplier
    candidates.push({
      supplier: mapping.supplier,
      supplierProductCode: mapping.supplierProductCode,
      supplierPrice: mapping.supplierPrice,
    });

    // Check customConfig for alternative suppliers
    if (mapping.customConfig) {
      try {
        const parsed = JSON.parse(mapping.customConfig);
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
              candidates.push({
                supplier: altSupplier,
                supplierProductCode: alt.supplierProductCode,
                supplierPrice: alt.supplierPrice || alt.lastPrice || 999999999,
              });
            }
          }
        }
      } catch (e) {
        // Ignore customConfig parse errors
      }
    }

    // 2. Sort candidates by supplierPrice ascending (Best-Price Routing: cheapest first)
    candidates.sort((a, b) => a.supplierPrice - b.supplierPrice);

    let purchaseResult: any = null;
    let lastError: string | null = null;

    // 3. Try candidates in order from cheapest to most expensive
    for (const candidate of candidates) {
      const adapter = getSupplierAdapter(candidate.supplier.type);

      for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
        if (attempt > 1 && process.env.NODE_ENV !== "test") {
          // Backoff delay to allow provider cooldown / rate-limit window to reset
          await new Promise((resolve) => setTimeout(resolve, attempt * 2000));
        }
        try {
          purchaseResult = await adapter.buyProduct(
            {
              baseUrl: candidate.supplier.baseUrl,
              apiKey: candidate.supplier.apiKey,
              apiSecret: candidate.supplier.apiSecret,
            },
            candidate.supplierProductCode,
            quantityNeeded,
            `${order.orderCode}_${item.id.slice(-4)}_${attempt}`,
            {
              link: targetLink,
              customerNote: (item as any).customerNote || order.customerNote || undefined,
              expectedPrice: candidate.supplierPrice,
              supplierPrice: candidate.supplierPrice,
            }
          );

          if (purchaseResult && purchaseResult.success) {
            lastError = null;
            break;
          }

          lastError = purchaseResult?.error || "Giao dịch không thành công";
        } catch (err: any) {
          lastError = err?.message || "Lỗi kết nối máy chủ cấp phát";
        }
      }

      if (purchaseResult && purchaseResult.success) {
        break;
      }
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
      lastUpstreamOrderId = purchaseResult.upstreamOrderId;
    }

    if (
      purchaseResult.deliveredKeys &&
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

  if (order.orderItems.some((item) => isCodexProduct(item.product))) {
    const codexRes = await fulfillCodexCreditOrder(order.id);
    return {
      success: codexRes.success,
      status: codexRes.status,
      error: codexRes.error,
      itemsDelivered: codexRes.deliveredKey ? 1 : 0,
    };
  }

  if (
    order.upstreamStatus !== UpstreamStatus.FAILED &&
    order.upstreamStatus !== UpstreamStatus.AWAITING_SUPPLIER_PAYMENT &&
    order.upstreamStatus !== UpstreamStatus.PENDING_UPSTREAM
  ) {
    return {
      success: false,
      status: order.upstreamStatus,
      error: `Order upstreamStatus is ${order.upstreamStatus}; only FAILED or PENDING_UPSTREAM orders can be retried`,
    };
  }

  return await fulfillOrderViaUpstream(orderId);
}
