import prisma, {
  ItemStatus,
  OrderStatus,
  RefundStatus,
  UpstreamStatus,
  WalletTransactionType,
} from "@/lib/prisma";

export interface RefundOrderToWalletParams {
  orderIdOrCode: string;
  reason?: string;
  performedBy?: string;
}

export interface RefundOrderToWalletResult {
  success: boolean;
  orderCode: string;
  userId: string;
  refundedAmount: number;
  balanceBefore: number;
  balanceAfter: number;
}

/**
 * Atomically refunds a PAID order back into the owning customer's store Wallet,
 * marks status as CANCELLED / REFUNDED, claws back paid affiliate commission,
 * releases any reserved stock, and records AuditLog.
 */
export async function refundOrderToWallet({
  orderIdOrCode,
  reason,
  performedBy = "ADMIN",
}: RefundOrderToWalletParams): Promise<RefundOrderToWalletResult> {
  const cleanId = orderIdOrCode?.trim();
  if (!cleanId) {
    throw new Error("Thiếu mã đơn hàng cần hoàn tiền.");
  }

  const cleanReason =
    reason?.trim() || "Hoàn tiền đơn hàng về ví theo yêu cầu quản trị viên";

  return await prisma.$transaction(async (tx) => {
    const order = await tx.order.findFirst({
      where: {
        OR: [{ id: cleanId }, { orderCode: cleanId }],
      },
      include: {
        user: {
          select: { id: true, username: true, email: true, balance: true },
        },
      },
    });

    if (!order) {
      throw new Error(`Không tìm thấy đơn hàng "${cleanId}".`);
    }

    if (
      order.upstreamStatus === UpstreamStatus.REFUNDED ||
      order.refundStatus === RefundStatus.REFUNDED
    ) {
      throw new Error(`Đơn #${order.orderCode} đã được hoàn tiền trước đó.`);
    }

    if (order.status !== OrderStatus.PAID) {
      throw new Error(
        `Đơn #${order.orderCode} đang ở trạng thái "${order.status}", chỉ có thể hoàn tiền đơn đã thanh toán (PAID).`
      );
    }

    if (!order.userId || !order.user) {
      throw new Error(
        `Đơn #${order.orderCode} là đơn khách vãng lai (không có tài khoản ví để hoàn).`
      );
    }

    if (order.totalAmount <= 0) {
      throw new Error("Số tiền hoàn phải lớn hơn 0.");
    }

    // 1. Atomic precondition claim FIRST to eliminate SQLite double-refund TOCTOU race
    const claimed = await tx.order.updateMany({
      where: {
        id: order.id,
        status: OrderStatus.PAID,
        AND: [
          {
            OR: [
              { refundStatus: null },
              { refundStatus: { not: RefundStatus.REFUNDED } },
            ],
          },
          { upstreamStatus: { not: UpstreamStatus.REFUNDED } },
        ],
      },
      data: {
        status: OrderStatus.CANCELLED,
        upstreamStatus: UpstreamStatus.REFUNDED,
        refundStatus: RefundStatus.REFUNDED,
        refundProof: `WALLET_REFUND_${order.orderCode}`,
        refundedAt: new Date(),
        reconciliationStatus: "REFUNDED",
        reconciliationNote: cleanReason,
      },
    });

    if (claimed.count !== 1) {
      throw new Error(`Đơn #${order.orderCode} đã được hoàn tiền bởi tiến trình khác.`);
    }

    const existingRefundTx = await tx.walletTransaction.findFirst({
      where: {
        userId: order.userId,
        type: WalletTransactionType.REFUND,
        referenceId: order.orderCode,
      },
      select: { id: true },
    });

    if (existingRefundTx) {
      throw new Error(
        `Đã tồn tại giao dịch hoàn tiền ví cho đơn #${order.orderCode}.`
      );
    }

    // 2. Credit buyer wallet
    const updatedUser = await tx.user.update({
      where: { id: order.userId },
      data: {
        balance: { increment: order.totalAmount },
      },
      select: { id: true, balance: true },
    });

    const balanceAfter = updatedUser.balance;
    const balanceBefore = balanceAfter - order.totalAmount;

    await tx.walletTransaction.create({
      data: {
        userId: order.userId,
        type: WalletTransactionType.REFUND,
        amount: order.totalAmount,
        balanceBefore,
        balanceAfter,
        referenceId: order.orderCode,
        description: `Hoàn tiền đơn hàng #${order.orderCode}: ${cleanReason}`,
      },
    });

    // 3. Claw back paid affiliate commission to prevent infinite refund/commission farming
    if (
      order.isCommissionPaid &&
      order.affiliateUserId &&
      order.affiliateCommission > 0
    ) {
      const ctv = await tx.user.findUnique({
        where: { id: order.affiliateUserId },
        select: { id: true, balance: true, totalCommission: true, totalAffOrders: true },
      });

      if (ctv) {
        const clawbackAmount = Math.min(order.affiliateCommission, Math.max(0, ctv.balance));
        const updatedCtv = await tx.user.update({
          where: { id: ctv.id },
          data: {
            ...(clawbackAmount > 0 ? { balance: { decrement: clawbackAmount } } : {}),
            totalCommission: Math.max(0, ctv.totalCommission - order.affiliateCommission),
            totalAffOrders: Math.max(0, ctv.totalAffOrders - 1),
          },
          select: { balance: true },
        });

        await tx.walletTransaction.create({
          data: {
            userId: ctv.id,
            type: WalletTransactionType.ADMIN_ADJUST,
            amount: -clawbackAmount,
            balanceBefore: updatedCtv.balance + clawbackAmount,
            balanceAfter: updatedCtv.balance,
            referenceId: `CLAWBACK_${order.orderCode}`,
            description: `Thu hồi hoa hồng CTV do hoàn tiền đơn #${order.orderCode}`,
          },
        });
      }

      await tx.order.update({
        where: { id: order.id },
        data: { isCommissionPaid: false },
      });
    }

    // 4. Release any reserved (undelivered) stock back to AVAILABLE
    await tx.productItem.updateMany({
      where: {
        orderId: order.id,
        status: ItemStatus.RESERVED,
      },
      data: {
        status: ItemStatus.AVAILABLE,
        orderId: null,
        reservedUntil: null,
      },
    });

    await tx.auditLog
      .create({
        data: {
          action: "ORDER_WALLET_REFUND",
          entityType: "ORDER",
          entityId: order.id,
          performedBy,
          details: JSON.stringify({
            orderCode: order.orderCode,
            userId: order.userId,
            username: order.user.username,
            refundedAmount: order.totalAmount,
            balanceBefore,
            balanceAfter,
            reason: cleanReason,
            commissionClawedBack: order.isCommissionPaid ? order.affiliateCommission : 0,
          }),
        },
      })
      .catch(() => {});

    return {
      success: true,
      orderCode: order.orderCode,
      userId: order.userId,
      refundedAmount: order.totalAmount,
      balanceBefore,
      balanceAfter,
    };
  });
}
