import {
  prisma,
  OrderStatus,
  FulfillmentType,
  ReconciliationStatus,
  AuditAction,
  PaymentIntentStatus,
  UpstreamStatus,
  WalletTransactionType,
} from "@/lib/prisma";
import { commitReservedItemsToSold } from "@/services/inventory.service";
import { fulfillOrderViaUpstream } from "@/services/upstream-fulfillment.service";
import { fulfillCodexCreditOrder, isCodexOrder } from "@/services/codex-fulfillment.service";
import { processAffiliateCommission } from "@/services/affiliate.service";

export interface PendingReconciliationStats {
  underpaidCount: number;
  overpaidCount: number;
  expiredPaymentCount: number;
  unmatchedCount: number;
  refundPendingCount: number;
  totalPending: number;
}

/**
 * Retrieves all pending reconciliation transactions (including REFUND_PENDING!) with summary counts.
 */
export async function getPendingReconciliations() {
  const transactions = await prisma.paymentTransaction.findMany({
    where: {
      reconciliationStatus: {
        in: [
          ReconciliationStatus.UNDERPAID,
          ReconciliationStatus.OVERPAID,
          ReconciliationStatus.EXPIRED_PAYMENT,
          ReconciliationStatus.UNMATCHED_ORDER,
          "REFUND_PENDING",
        ],
      },
    },
    select: {
      id: true,
      orderId: true,
      depositOrderId: true,
      transactionId: true,
      amount: true,
      bankCode: true,
      content: true,
      reconciliationStatus: true,
      reconciliationNote: true,
      refundStatus: true,
      refundProof: true,
      refundedAt: true,
      resolvedAt: true,
      resolvedBy: true,
      createdAt: true,
      order: {
        select: {
          id: true,
          orderCode: true,
          customerEmail: true,
          totalAmount: true,
          subtotalAmount: true,
          discountAmount: true,
          status: true,
          upstreamStatus: true,
          reconciliationStatus: true,
          reconciliationNote: true,
          reconciledAt: true,
          refundStatus: true,
          refundProof: true,
          refundedAt: true,
          paidAt: true,
          expiresAt: true,
          createdAt: true,
          updatedAt: true,
          orderItems: {
            select: {
              id: true,
              quantity: true,
              price: true,
              product: {
                select: {
                  id: true,
                  title: true,
                  slug: true,
                  type: true,
                },
              },
            },
          },
        },
      },
    },
    orderBy: { createdAt: "desc" },
    take: 150,
  });

  const stats: PendingReconciliationStats = {
    underpaidCount: 0,
    overpaidCount: 0,
    expiredPaymentCount: 0,
    unmatchedCount: 0,
    refundPendingCount: 0,
    totalPending: transactions.length,
  };

  for (const t of transactions) {
    if (t.reconciliationStatus === ReconciliationStatus.UNDERPAID) stats.underpaidCount++;
    else if (t.reconciliationStatus === ReconciliationStatus.OVERPAID) stats.overpaidCount++;
    else if (t.reconciliationStatus === ReconciliationStatus.EXPIRED_PAYMENT) stats.expiredPaymentCount++;
    else if (t.reconciliationStatus === ReconciliationStatus.UNMATCHED_ORDER) stats.unmatchedCount++;
    else if (t.reconciliationStatus === "REFUND_PENDING") stats.refundPendingCount++;
  }

  return { transactions, stats };
}

export interface ResolveReconciliationOptions {
  orderCode?: string;
  note?: string;
  performedBy?: string;
  refundProof?: string;
  refundStatus?: "REFUND_PENDING" | "REFUNDED";
}

export async function resolveReconciliation(
  txId: string,
  action: "MATCH_AND_FULFILL" | "MARK_REFUNDED" | "DISMISS",
  options: ResolveReconciliationOptions = {}
) {
  const actor = options.performedBy || "OWNER";
  const tx = await prisma.paymentTransaction.findUnique({
    where: { id: txId },
    include: { order: true },
  });

  if (!tx) {
    throw new Error(`Transaction ${txId} not found`);
  }

  if (action === "MATCH_AND_FULFILL") {
    let order = tx.order;
    if (!order && options.orderCode) {
      order = await prisma.order.findUnique({
        where: { orderCode: options.orderCode.trim() },
      });
    }

    if (!order) {
      throw new Error("Không tìm thấy đơn hàng để khớp và giao hàng.");
    }

    if (
      tx.reconciliationStatus === ReconciliationStatus.MANUAL_RESOLVED ||
      tx.reconciliationStatus === "REFUNDED" ||
      tx.reconciliationStatus === "DISMISSED"
    ) {
      throw new Error(
        `Giao dịch này đã được xử lý trước đó (${tx.reconciliationStatus}). Không thể xử lý lại.`
      );
    }

    if (order.status === OrderStatus.PAID) {
      throw new Error(
        `Đơn hàng #${order.orderCode} đã ở trạng thái PAID trước đó. Không thể khớp và giao hàng lần 2.`
      );
    }

    if (tx.orderId && tx.orderId !== order.id) {
      throw new Error("Giao dịch ngân hàng này đã được liên kết với một đơn hàng khác.");
    }

    const note = options.note || "Khớp thủ công bởi Chủ sở hữu";

    await prisma.$transaction(async (db) => {
      const updateResult = await db.order.updateMany({
        where: { id: order!.id, status: { not: OrderStatus.PAID } },
        data: {
          status: OrderStatus.PAID,
          paidAt: new Date(),
          reconciliationStatus: ReconciliationStatus.MANUAL_RESOLVED,
          reconciliationNote: note,
          reconciledAt: new Date(),
          reconciledBy: actor,
        },
      });

      if (updateResult.count === 0) {
        throw new Error(
          `Đơn hàng #${order!.orderCode} đã được thanh toán bởi một tiến trình khác.`
        );
      }

      await db.paymentTransaction.update({
        where: { id: tx.id },
        data: {
          orderId: order!.id,
          reconciliationStatus: ReconciliationStatus.MANUAL_RESOLVED,
          reconciliationNote: note,
          resolvedAt: new Date(),
          resolvedBy: actor,
        },
      });

      await db.paymentIntent.updateMany({
        where: { orderId: order!.id, status: PaymentIntentStatus.ACTIVE },
        data: { status: PaymentIntentStatus.PAID },
      });

      await commitReservedItemsToSold(order!.id, db);

      await db.auditLog.create({
        data: {
          action: AuditAction.RECONCILE_MATCH,
          entityType: "Order",
          entityId: order!.id,
          performedBy: actor,
          details: JSON.stringify({
            transactionId: tx.transactionId,
            orderCode: order!.orderCode,
            amount: tx.amount,
            note,
          }),
        },
      });
    });

    const fullOrder = await prisma.order.findUnique({
      where: { id: order.id },
      include: {
        orderItems: { include: { product: true } },
      },
    });

    const hasCodex = fullOrder ? isCodexOrder(fullOrder.orderItems) : false;
    const hasDropship = fullOrder?.orderItems.some(
      (item) =>
        item.product?.fulfillmentType === FulfillmentType.API_DROPSHIP &&
        !isCodexOrder([item])
    );

    let fulfillmentOk = true;
    if (hasCodex) {
      try {
        const res = await fulfillCodexCreditOrder(order.id);
        if (!res.success) fulfillmentOk = false;
      } catch (err) {
        fulfillmentOk = false;
        console.error("Manual match Codex error:", err);
      }
    }

    if (hasDropship) {
      try {
        const res = await fulfillOrderViaUpstream(order.id);
        if (!res.success) fulfillmentOk = false;
      } catch (err) {
        fulfillmentOk = false;
        console.error("Manual match upstream error:", err);
      }
    }

    if (fulfillmentOk) {
      const latest = await prisma.order.findUnique({
        where: { id: order.id },
        select: { upstreamStatus: true, deliveredItems: { select: { id: true } } },
      });
      if (
        latest?.upstreamStatus === UpstreamStatus.COMPLETED ||
        (!hasDropship && !hasCodex && (latest?.deliveredItems?.length || 0) > 0)
      ) {
        await processAffiliateCommission(order.id).catch((err) =>
          console.error("[Reconciliation] Affiliate commission err:", err)
        );
      }
    }

    return { success: true, action, orderCode: order.orderCode };
  }

  if (action === "MARK_REFUNDED") {
    if (tx.reconciliationStatus === "REFUNDED" || tx.reconciliationStatus === "DISMISSED") {
      throw new Error(`Giao dịch này đã được xử lý trước đó (${tx.reconciliationStatus}).`);
    }

    if (!options.refundProof || !options.refundProof.trim()) {
      throw new Error(
        "Vui lòng cung cấp mã giao dịch ngân hàng hoặc bằng chứng chuyển khoản hoàn tiền thực tế."
      );
    }

    const refundProof = options.refundProof.trim();
    const refundStatus = options.refundStatus || "REFUNDED";
    const refundedAt = refundStatus === "REFUNDED" ? new Date() : null;
    const note =
      options.note ||
      (refundStatus === "REFUNDED"
        ? "Đã chuyển hoàn tiền cho khách qua ngân hàng"
        : "Đang xử lý chuyển tiền hoàn");

    await prisma.$transaction(async (db) => {
      const claimed = await db.paymentTransaction.updateMany({
        where: {
          id: tx.id,
          reconciliationStatus: { notIn: ["REFUNDED", "DISMISSED"] },
        },
        data: {
          reconciliationStatus: refundStatus,
          refundStatus,
          refundProof,
          refundedAt,
          reconciliationNote: note,
          resolvedAt: new Date(),
          resolvedBy: actor,
        },
      });
      if (claimed.count === 0) {
        throw new Error("Giao dịch này đã được hoàn tiền hoặc bỏ qua bởi tiến trình khác.");
      }

      if (tx.orderId) {
        const ord = await db.order.findUnique({
          where: { id: tx.orderId },
          select: {
            id: true,
            orderCode: true,
            isCommissionPaid: true,
            affiliateUserId: true,
            affiliateCommission: true,
          },
        });

        await db.order.update({
          where: { id: tx.orderId },
          data: {
            reconciliationStatus: refundStatus,
            refundStatus,
            refundProof,
            refundedAt,
            reconciliationNote: note,
            reconciledAt: new Date(),
            reconciledBy: actor,
            ...(refundStatus === "REFUNDED" ? { upstreamStatus: UpstreamStatus.REFUNDED } : {}),
          },
        });

        // Claw back paid affiliate commission when marking bank refund completed
        if (
          refundStatus === "REFUNDED" &&
          ord?.isCommissionPaid &&
          ord.affiliateUserId &&
          ord.affiliateCommission > 0
        ) {
          const ctv = await db.user.findUnique({
            where: { id: ord.affiliateUserId },
            select: { id: true, balance: true, totalCommission: true, totalAffOrders: true },
          });
          if (ctv) {
            const clawback = Math.min(ord.affiliateCommission, Math.max(0, ctv.balance));
            const updatedCtv = await db.user.update({
              where: { id: ctv.id },
              data: {
                ...(clawback > 0 ? { balance: { decrement: clawback } } : {}),
                totalCommission: Math.max(0, ctv.totalCommission - ord.affiliateCommission),
                totalAffOrders: Math.max(0, ctv.totalAffOrders - 1),
              },
              select: { balance: true },
            });
            await db.walletTransaction.create({
              data: {
                userId: ctv.id,
                type: WalletTransactionType.ADMIN_ADJUST,
                amount: -clawback,
                balanceBefore: updatedCtv.balance + clawback,
                balanceAfter: updatedCtv.balance,
                referenceId: `CLAWBACK_${ord.orderCode}`,
                description: `Thu hồi hoa hồng CTV do hoàn tiền ngân hàng đơn #${ord.orderCode}`,
              },
            });
          }
          await db.order.update({
            where: { id: ord.id },
            data: { isCommissionPaid: false },
          });
        }
      }

      await db.auditLog.create({
        data: {
          action: AuditAction.RECONCILE_REFUND,
          entityType: "PaymentTransaction",
          entityId: tx.id,
          performedBy: actor,
          details: JSON.stringify({
            transactionId: tx.transactionId,
            amount: tx.amount,
            refundProof,
            refundStatus,
            note,
            isManualBankTransfer: true,
          }),
        },
      });
    });

    return { success: true, action, refundStatus, refundProof };
  }

  if (action === "DISMISS") {
    const note = options.note || "Đã bỏ qua / giao dịch không hợp lệ";

    await prisma.$transaction(async (db) => {
      const claimed = await db.paymentTransaction.updateMany({
        where: {
          id: tx.id,
          reconciliationStatus: { notIn: ["REFUNDED", "DISMISSED", ReconciliationStatus.MANUAL_RESOLVED] },
        },
        data: {
          reconciliationStatus: "DISMISSED",
          reconciliationNote: note,
          resolvedAt: new Date(),
          resolvedBy: actor,
        },
      });
      if (claimed.count === 0) {
        throw new Error("Giao dịch này đã được xử lý trước đó.");
      }

      await db.auditLog.create({
        data: {
          action: AuditAction.RECONCILE_DISMISS,
          entityType: "PaymentTransaction",
          entityId: tx.id,
          performedBy: actor,
          details: JSON.stringify({
            transactionId: tx.transactionId,
            amount: tx.amount,
            note,
          }),
        },
      });
    });

    return { success: true, action };
  }

  throw new Error(`Hành động "${action}" không được hỗ trợ`);
}
