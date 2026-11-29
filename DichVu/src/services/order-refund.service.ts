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
 * marks upstream/refund status as REFUNDED, releases any reserved stock, and records AuditLog.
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

    if (order.status !== OrderStatus.PAID) {
      throw new Error(
        `Đơn #${order.orderCode} đang ở trạng thái "${order.status}", chỉ có thể hoàn tiền đơn đã thanh toán (PAID).`
      );
    }

    if (
      order.upstreamStatus === UpstreamStatus.REFUNDED ||
      order.refundStatus === RefundStatus.REFUNDED
    ) {
      throw new Error(`Đơn #${order.orderCode} đã được hoàn tiền trước đó.`);
    }

    if (!order.userId || !order.user) {
      throw new Error(
        `Đơn #${order.orderCode} là đơn khách vãng lai (không có tài khoản ví để hoàn).`
      );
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

    if (order.totalAmount <= 0) {
      throw new Error("Số tiền hoàn phải lớn hơn 0.");
    }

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

    await tx.order.update({
      where: { id: order.id },
      data: {
        upstreamStatus: UpstreamStatus.REFUNDED,
        refundStatus: RefundStatus.REFUNDED,
        refundProof: `WALLET_REFUND_${order.orderCode}`,
        refundedAt: new Date(),
        reconciliationStatus: "REFUNDED",
        reconciliationNote: cleanReason,
      },
    });

    // Release any reserved (undelivered) stock back to AVAILABLE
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
