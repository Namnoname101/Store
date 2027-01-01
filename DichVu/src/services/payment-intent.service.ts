import {
  getLiveProductStock,
  invalidateLiveStockCache,
} from "@/services/live-stock.service";
import {
  prisma,
  OrderStatus,
  ItemStatus,
  FulfillmentType,
  PaymentIntentStatus,
  ReconciliationStatus,
} from "@/lib/prisma";
import { generateVietQrUrl } from "@/lib/vietqr";
import {
  reserveItemsForOrder,
  releaseExpiredReservations,
} from "@/services/inventory.service";
import { validateCoupon, calculateDiscount, MIN_ORDER_PAYMENT_FLOOR } from "@/services/coupon.service";
import { constantTimeEqualStr } from "@/lib/admin-auth";
import { isSmmServiceTitleOrSlug } from "@/lib/product-types";
import type { PaymentIntent } from "@prisma/client";

export const QR_EXPIRY_MINUTES = 10;
export const QR_EXPIRY_MS = QR_EXPIRY_MINUTES * 60 * 1000;

export async function createPaymentIntentForOrder(
  orderId: string,
  customAmount?: number,
  txClient?: any
): Promise<PaymentIntent> {
  const db = txClient || prisma;
  const order = await db.order.findUnique({
    where: { id: orderId },
    include: { paymentIntents: true },
  });

  if (!order) {
    throw new Error(`Order ${orderId} not found`);
  }

  await db.paymentIntent.updateMany({
    where: { orderId: order.id, status: PaymentIntentStatus.ACTIVE },
    data: { status: PaymentIntentStatus.SUPERSEDED },
  });

  const intentIndex = (order.paymentIntents?.length || 0) + 1;
  const intentCode = `PI_${order.orderCode}_${intentIndex}`;
  const amount = customAmount !== undefined ? customAmount : order.totalAmount;
  const expiresAt = new Date(Date.now() + QR_EXPIRY_MS);

  const bankId = process.env.BANK_ID || "MB";
  const bankAccountNo = process.env.BANK_ACCOUNT_NO || "0987654321";
  const qrUrl = generateVietQrUrl(
    bankId,
    bankAccountNo,
    amount,
    order.orderCode,
    "compact2"
  );

  return await db.paymentIntent.create({
    data: {
      orderId: order.id,
      intentCode,
      qrUrl,
      amount,
      expiresAt,
      status: PaymentIntentStatus.ACTIVE,
    },
  });
}

export async function getActivePaymentIntent(
  orderId: string
): Promise<PaymentIntent | null> {
  const intent = await prisma.paymentIntent.findFirst({
    where: {
      orderId,
      status: PaymentIntentStatus.ACTIVE,
    },
    orderBy: { createdAt: "desc" },
  });

  if (!intent) return null;

  if (new Date() > intent.expiresAt) {
    await prisma.paymentIntent.update({
      where: { id: intent.id },
      data: { status: PaymentIntentStatus.EXPIRED },
    });
    return null;
  }

  return intent;
}

export interface RegenerateResult {
  success: boolean;
  paymentIntent: PaymentIntent;
  priceChanged: boolean;
  oldTotal: number;
  newTotal: number;
  message?: string;
}

export interface RegenerateAuthOptions {
  userId?: string;
  isAdmin?: boolean;
}

/**
 * Safely regenerates an active 10-minute QR PaymentIntent for an existing pending/expired order.
 * Enforces strict ownership, prevents reviving already-reconciled orders, and runs stock swap atomically.
 */
export async function regeneratePaymentIntent(
  orderCode: string,
  accessToken?: string | null,
  auth?: RegenerateAuthOptions
): Promise<RegenerateResult> {
  const order = await prisma.order.findUnique({
    where: { orderCode },
    include: {
      orderItems: {
        include: { product: { include: { category: true } } },
      },
      coupon: true,
    },
  });

  if (!order) {
    throw new Error(`Đơn hàng #${orderCode} không tồn tại`);
  }

  // Strict ownership check (NEVER skip when accessToken is omitted!)
  if (!auth?.isAdmin) {
    if (order.userId) {
      if (!auth?.userId || auth.userId !== order.userId) {
        const tokenMatches =
          accessToken &&
          order.accessToken &&
          (await constantTimeEqualStr(accessToken, order.accessToken));
        if (!tokenMatches) {
          throw new Error("Bạn không có quyền tạo lại mã QR cho đơn hàng này");
        }
      }
    } else {
      const isTokenExpired =
        Date.now() - new Date(order.createdAt).getTime() > 30 * 24 * 60 * 60 * 1000;
      if (
        !accessToken ||
        !order.accessToken ||
        isTokenExpired ||
        !(await constantTimeEqualStr(accessToken, order.accessToken))
      ) {
        throw new Error("Mã xác thực đơn hàng không hợp lệ");
      }
    }
  }

  if (order.status === OrderStatus.PAID) {
    throw new Error("Đơn hàng này đã được thanh toán thành công, không thể tạo lại QR.");
  }

  if (order.status === OrderStatus.CANCELLED) {
    throw new Error("Đơn hàng đã bị hủy, không thể tạo lại QR.");
  }

  // Do not regenerate QR for orders with pending bank reconciliation (overpaid/underpaid/expired_payment)
  if (order.reconciliationStatus) {
    throw new Error(
      `Đơn hàng đang ở trạng thái đối soát (${order.reconciliationStatus}), vui lòng liên hệ CSKH để được hỗ trợ.`
    );
  }

  await releaseExpiredReservations();

  // Check current products, prices, and live stock
  let newSubtotal = 0;
  let priceChanged = false;
  const updatedItemPrices = new Map<string, number>();

  for (const item of order.orderItems) {
    const currentProduct = await prisma.product.findUnique({
      where: { id: item.productId },
      include: { category: true },
    });

    if (!currentProduct || !currentProduct.isActive) {
      throw new Error(`Sản phẩm "${item.product?.title || item.productId}" hiện đã tạm dừng bán.`);
    }

    const isSMM = isSmmServiceTitleOrSlug({
      categorySlug: currentProduct.category?.slug,
      title: currentProduct.title,
      slug: currentProduct.slug,
    });

    if (!isSMM) {
      const ownReserved = await prisma.productItem.count({
        where: { orderId: order.id, productId: item.productId, status: ItemStatus.RESERVED },
      });
      const liveStock = await getLiveProductStock(currentProduct.id, true);
      if (liveStock.stockCount + ownReserved < item.quantity) {
        throw new Error(
          `Kho chỉ còn ${liveStock.stockCount + ownReserved} sản phẩm khả dụng cho "${currentProduct.title}", không đủ đáp ứng số lượng ${item.quantity}. Vui lòng không chuyển khoản.`
        );
      }
    }

    if (currentProduct.price !== item.price) {
      priceChanged = true;
    }
    updatedItemPrices.set(item.id, currentProduct.price);
    newSubtotal += currentProduct.price * item.quantity;
  }

  // Re-validate coupon (respect userId & keep this order's own coupon claim on 1-use coupons!)
  let discountAmount = 0;
  let validCouponId = order.couponId;
  if (order.coupon) {
    const couponVal = await validateCoupon(
      order.coupon.code,
      newSubtotal,
      order.userId || undefined
    );
    if (couponVal.valid && couponVal.coupon) {
      discountAmount = couponVal.discountAmount;
    } else if (
      couponVal.reason === "EXHAUSTED" &&
      order.status === OrderStatus.PENDING
    ) {
      // This PENDING order already holds 1 claimed slot of the coupon — preserve discount
      discountAmount = calculateDiscount(order.coupon, newSubtotal);
    } else {
      validCouponId = null;
      discountAmount = 0;
    }
  }

  const newTotal = Math.max(MIN_ORDER_PAYMENT_FLOOR, newSubtotal - discountAmount);
  const oldTotal = order.totalAmount;
  if (newTotal !== oldTotal) {
    priceChanged = true;
  }

  const newExpiresAt = new Date(Date.now() + QR_EXPIRY_MS);

  const result = await prisma.$transaction(async (tx) => {
    // Release old reservations & re-reserve atomically inside the transaction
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

    await tx.paymentIntent.updateMany({
      where: { orderId: order.id, status: PaymentIntentStatus.ACTIVE },
      data: { status: PaymentIntentStatus.SUPERSEDED },
    });

    // Keep OrderItem.price synchronized when product price changed
    if (priceChanged) {
      for (const item of order.orderItems) {
        const nextPrice = updatedItemPrices.get(item.id);
        if (nextPrice !== undefined && nextPrice !== item.price) {
          await tx.orderItem.update({
            where: { id: item.id },
            data: { price: nextPrice },
          });
        }
      }
    }

    await tx.order.update({
      where: { id: order.id },
      data: {
        status: OrderStatus.PENDING,
        totalAmount: newTotal,
        subtotalAmount: newSubtotal,
        discountAmount,
        couponId: validCouponId,
        expiresAt: newExpiresAt,
      },
    });

    for (const item of order.orderItems) {
      if (item.product.fulfillmentType === FulfillmentType.LOCAL_STOCK) {
        await reserveItemsForOrder(
          item.productId,
          item.quantity,
          order.id,
          QR_EXPIRY_MINUTES,
          tx
        );
      }
    }

    const intentCount = await tx.paymentIntent.count({ where: { orderId: order.id } });
    const intentCode = `PI_${order.orderCode}_${intentCount + 1}`;
    const bankId = process.env.BANK_ID || "MB";
    const bankAccountNo = process.env.BANK_ACCOUNT_NO || "0987654321";
    const qrUrl = generateVietQrUrl(
      bankId,
      bankAccountNo,
      newTotal,
      order.orderCode,
      "compact2"
    );

    return await tx.paymentIntent.create({
      data: {
        orderId: order.id,
        intentCode,
        qrUrl,
        amount: newTotal,
        expiresAt: newExpiresAt,
        status: PaymentIntentStatus.ACTIVE,
      },
    });
  });

  invalidateLiveStockCache();

  return {
    success: true,
    paymentIntent: result,
    priceChanged,
    oldTotal,
    newTotal,
    message: priceChanged
      ? `Giá sản phẩm đã cập nhật từ ${oldTotal.toLocaleString("vi-VN")}đ sang ${newTotal.toLocaleString("vi-VN")}đ.`
      : undefined,
  };
}

/**
 * Sweeps all expired PaymentIntents and PENDING orders (excluding OVERPAID held orders),
 * releasing unconfirmed reservations and returning coupon usage slots.
 */
export async function sweepExpiredPaymentIntents(): Promise<number> {
  const now = new Date();

  const expiredIntents = await prisma.paymentIntent.updateMany({
    where: {
      status: PaymentIntentStatus.ACTIVE,
      expiresAt: { lt: now },
    },
    data: {
      status: PaymentIntentStatus.EXPIRED,
    },
  });

  const expirableOrders = await prisma.order.findMany({
    where: {
      status: OrderStatus.PENDING,
      expiresAt: { lt: now },
      OR: [
        { reconciliationStatus: null },
        { reconciliationStatus: { not: ReconciliationStatus.OVERPAID } },
      ],
    },
    select: { id: true, couponId: true },
    take: 200,
  });

  for (const ord of expirableOrders) {
    await prisma.$transaction(async (tx) => {
      const updated = await tx.order.updateMany({
        where: { id: ord.id, status: OrderStatus.PENDING },
        data: { status: OrderStatus.EXPIRED },
      });
      if (updated.count === 1 && ord.couponId) {
        await tx.coupon.updateMany({
          where: { id: ord.couponId, usedCount: { gt: 0 } },
          data: { usedCount: { decrement: 1 } },
        });
      }
    });
  }

  await releaseExpiredReservations();
  if (expirableOrders.length > 0) {
    invalidateLiveStockCache();
  }

  return expiredIntents.count;
}
