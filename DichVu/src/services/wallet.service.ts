import prisma, {
  OrderStatus,
  ItemStatus,
  UpstreamStatus,
  FulfillmentType,
  PaymentIntentStatus,
  WalletTransactionType,
} from "@/lib/prisma";
import { commitReservedItemsToSold } from "@/services/inventory.service";
import { fulfillOrderViaUpstream } from "@/services/upstream-fulfillment.service";
import { fulfillCodexCreditOrder, isCodexProduct } from "@/services/codex-fulfillment.service";
import { processAffiliateCommission } from "@/services/affiliate.service";
import { notifyOrderPaid } from "@/services/telegram-assistant/notification-dispatcher";

export interface WalletPaymentResult {
  success: boolean;
  status: string;
  orderCode: string;
  totalAmount: number;
  message: string;
}

export async function payOrderWithWallet(
  orderCode: string,
  userId: string
): Promise<WalletPaymentResult> {
  const order = await prisma.order.findUnique({
    where: { orderCode },
    include: {
      orderItems: {
        include: {
          product: {
            select: { id: true, fulfillmentType: true, slug: true, title: true, type: true },
          },
        },
      },
    },
  });

  if (!order) {
    throw new Error(`Không tìm thấy đơn hàng "${orderCode}"`);
  }

  // Prevent cross-user order hijacking
  if (order.userId && order.userId !== userId) {
    throw new Error("Bạn không có quyền thanh toán đơn hàng này");
  }

  if (order.status === OrderStatus.PAID) {
    throw new Error("Đơn hàng này đã được thanh toán");
  }

  if (order.status !== OrderStatus.PENDING) {
    throw new Error(`Đơn hàng ở trạng thái ${order.status}, không thể thanh toán`);
  }

  if (new Date() > order.expiresAt) {
    throw new Error("Đơn hàng đã hết hạn thanh toán");
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, balance: true },
  });

  if (!user || user.balance < order.totalAmount) {
    throw new Error("Số dư ví không đủ để thanh toán đơn hàng này");
  }

  try {
    await prisma.$transaction(async (tx) => {
      // 1. Atomic order-state claim FIRST (prevents double-charge, VietQR+Wallet race, EXPIRED overwrite & hijacking)
      const claimedOrder = await tx.order.updateMany({
        where: {
          id: order.id,
          status: OrderStatus.PENDING,
          expiresAt: { gt: new Date() },
          OR: [{ userId }, { userId: null }],
        },
        data: {
          status: OrderStatus.PAID,
          paidAt: new Date(),
          userId,
          paymentMethod: "WALLET",
        },
      });

      if (claimedOrder.count === 0) {
        throw new Error("ORDER_STATE_CONFLICT");
      }

      // 2. Atomic balance decrement with floor guard
      const updatedUser = await tx.user.update({
        where: {
          id: userId,
          balance: { gte: order.totalAmount },
        },
        data: {
          balance: { decrement: order.totalAmount },
        },
      });

      // 3. Mark active payment intents as PAID
      await tx.paymentIntent.updateMany({
        where: { orderId: order.id, status: PaymentIntentStatus.ACTIVE },
        data: { status: PaymentIntentStatus.PAID },
      });

      // 4. Commit reserved warehouse items atomically inside same transaction
      await commitReservedItemsToSold(order.id, tx);

      // 5. Record ledger entry
      await tx.walletTransaction.create({
        data: {
          userId,
          type: WalletTransactionType.ORDER_PAYMENT,
          amount: -order.totalAmount,
          balanceBefore: updatedUser.balance + order.totalAmount,
          balanceAfter: updatedUser.balance,
          referenceId: order.orderCode,
          description: `Thanh toán đơn hàng ${order.orderCode} bằng số dư ví`,
        },
      });
    });
  } catch (err: any) {
    if (err?.message === "ORDER_STATE_CONFLICT") {
      throw new Error("Đơn hàng đã được thanh toán hoặc đã hết hạn thanh toán");
    }
    if (err?.code === "P2025") {
      throw new Error("Số dư ví không đủ để thanh toán đơn hàng này");
    }
    throw err;
  }

  // Dispatch Telegram notification to Admin
  notifyOrderPaid({
    orderCode: order.orderCode,
    totalAmount: order.totalAmount,
    customerEmail: order.customerEmail,
    items: order.orderItems.map((item) => ({
      title: item.product?.title || "Sản phẩm",
      quantity: item.quantity,
    })),
  }).catch((err) => console.error("[TelegramAssistant] wallet notifyOrderPaid err:", err));

  const hasCodexItems = order.orderItems.some((item) => isCodexProduct(item.product));
  const dropshipItems = order.orderItems.filter(
    (item) =>
      item.product.fulfillmentType === FulfillmentType.API_DROPSHIP &&
      !isCodexProduct(item.product)
  );

  let fulfillmentOk = true;

  if (hasCodexItems) {
    try {
      const codexRes = await fulfillCodexCreditOrder(order.id);
      if (!codexRes.success) fulfillmentOk = false;
    } catch (codexErr) {
      fulfillmentOk = false;
      console.error(`[Wallet Fulfill Codex Error]: ${order.id}:`, codexErr);
    }
  }

  if (dropshipItems.length > 0) {
    let needsUpstream = false;
    for (const item of dropshipItems) {
      const fulfilledCount = await prisma.productItem.count({
        where: {
          orderId: order.id,
          productId: item.productId,
          status: ItemStatus.SOLD,
        },
      });
      if (fulfilledCount < item.quantity) {
        needsUpstream = true;
        break;
      }
    }

    if (needsUpstream) {
      // If mixed cart Codex already set upstreamStatus=COMPLETED, reset to NOT_APPLICABLE so dropship lock succeeds
      if (hasCodexItems) {
        await prisma.order.updateMany({
          where: { id: order.id, upstreamStatus: UpstreamStatus.COMPLETED },
          data: { upstreamStatus: UpstreamStatus.NOT_APPLICABLE },
        });
      }
      try {
        const upRes = await fulfillOrderViaUpstream(order.id);
        if (!upRes.success) fulfillmentOk = false;
      } catch (err) {
        fulfillmentOk = false;
        console.error(`[Wallet Fulfill Upstream Error]: ${order.id}:`, err);
      }
    } else if (!hasCodexItems) {
      await prisma.order.update({
        where: { id: order.id },
        data: { upstreamStatus: UpstreamStatus.COMPLETED },
      });
    }
  }

  // Only credit affiliate commission after fulfillment succeeds
  if (fulfillmentOk) {
    const check = await prisma.order.findUnique({
      where: { id: order.id },
      select: { upstreamStatus: true, deliveredItems: { select: { id: true } } },
    });
    const deliveredOk =
      check?.upstreamStatus === UpstreamStatus.COMPLETED ||
      (dropshipItems.length === 0 &&
        !hasCodexItems &&
        (check?.deliveredItems?.length || 0) > 0);
    if (deliveredOk) {
      try {
        await processAffiliateCommission(order.id);
      } catch (commErr) {
        console.error(`[Wallet Affiliate Commission Error]: Order ${order.id}:`, commErr);
      }
    }
  }

  return {
    success: true,
    status: OrderStatus.PAID,
    orderCode: order.orderCode,
    totalAmount: order.totalAmount,
    message: "Thanh toán đơn hàng thành công",
  };
}
