import {
  getLiveProductStock,
  invalidateLiveStockCache,
} from "@/services/live-stock.service";
import { isValidEmailAddress } from "@/lib/email-validation";
import {
  prisma,
  OrderStatus,
  ItemStatus,
  FulfillmentType,
  PaymentIntentStatus,
  RefundStatus,
  UpstreamStatus,
} from "@/lib/prisma";
import {
  isAllowManualFulfillmentProduct,
  isSmmServiceTitleOrSlug,
  validateSmmTargetLink,
} from "@/lib/product-types";
import {
  reserveItemsForOrder,
  releaseExpiredReservations,
} from "@/services/inventory.service";
import { generateVietQrUrl, generateOrderCode } from "@/lib/vietqr";
import { validateCoupon } from "@/services/coupon.service";
import {
  createPaymentIntentForOrder,
  QR_EXPIRY_MINUTES,
} from "@/services/payment-intent.service";
import { isCodexProduct } from "@/services/codex-fulfillment.service";
import { extractTopupBindingId } from "@/lib/codex.constants";
import { ModelApiService } from "@/services/modelapi/modelapi.service";
import {
  isAccountUpgradeProduct,
  validateUpgradeAccountsInput,
} from "@/lib/account-upgrade";
import {
  buildSlotInviteNote,
  extractInviteEmailFromNote,
  isSlotEmailInviteProduct,
} from "@/lib/slot-invite";
import {
  extractLocketUsernameFromNote,
  isLocketDnsProduct,
  LOCKET_USERNAME_MARKER,
} from "@/lib/locket-username";
import type { OrderItem, Product } from "@prisma/client";

const MAX_ORDER_SUBTOTAL_VND = 500_000_000;

export interface OrderItemInput {
  productId: string;
  quantity: number;
  targetLink?: string;
  customerNote?: string;
}

export interface CreateOrderInput {
  customerEmail?: string | null;
  items: OrderItemInput[];
  userId?: string;
  customerNote?: string;
  couponCode?: string;
  idempotencyKey?: string;
}

export interface OrderDetailsResponse {
  id: string;
  orderCode: string;
  accessToken?: string | null;
  customerEmail?: string | null;
  customerNote?: string | null;
  userId?: string | null;
  totalAmount: number;
  subtotalAmount?: number;
  discountAmount?: number;
  couponId?: string | null;
  status: string;
  paymentMethod: string;
  upstreamStatus?: string;
  upstreamOrderId?: string | null;
  upstreamError?: string | null;
  refundInfo?: string | null;
  refundStatus?: string | null;
  reconciliationStatus?: string | null;
  reconciliationNote?: string | null;
  activePaymentIntent?: any;
  expiresAt: Date;
  paidAt?: Date | null;
  expiresInSeconds?: number;
  vietQrUrl?: string;
  orderItems: Array<
    OrderItem & {
      product: Partial<Product>;
    }
  >;
  deliveredItems: Array<{
    id: string;
    productId: string;
    secretContent?: string;
    status: string;
  }>;
  createdAt?: Date;
  updatedAt?: Date;
}

/**
 * Creates a new order with reserved inventory and VietQR checkout link.
 */
export async function createOrder(data: CreateOrderInput) {
  if (data.customerEmail !== undefined && data.customerEmail !== null) {
    if (!isValidEmailAddress(data.customerEmail)) {
      throw new Error("Invalid customer email address");
    }
  }

  if (!data.items || !Array.isArray(data.items) || data.items.length === 0) {
    throw new Error("Order must contain at least one item");
  }

  for (const item of data.items) {
    if (
      !item.productId ||
      typeof item.quantity !== "number" ||
      !Number.isInteger(item.quantity) ||
      !Number.isFinite(item.quantity) ||
      item.quantity <= 0
    ) {
      throw new Error(`Invalid item quantity for product ${item.productId}`);
    }
  }

  // Fetch products from DB
  const productIds = Array.from(new Set(data.items.map((i) => i.productId)));
  const products = await prisma.product.findMany({
    where: { id: { in: productIds } },
    include: { category: true, supplierMapping: true },
  });

  const productMap = new Map(products.map((p) => [p.id, p]));

  // Aggregate total requested quantity per productId to block duplicate-line bypasses
  const aggregatedQtyByProduct = new Map<string, number>();
  for (const item of data.items) {
    aggregatedQtyByProduct.set(
      item.productId,
      (aggregatedQtyByProduct.get(item.productId) || 0) + item.quantity
    );
  }

  for (const item of data.items) {
    const product = productMap.get(item.productId);
    if (!product) {
      throw new Error(`Product not found: ${item.productId}`);
    }
    if (!product.isActive) {
      throw new Error(`Product is not active: ${product.title}`);
    }
    const isSMM = isSmmServiceTitleOrSlug({
      categorySlug: product.category?.slug,
      title: product.title,
      slug: product.slug,
    });
    const totalQty = aggregatedQtyByProduct.get(product.id) || item.quantity;
    if (product.minQuantity && item.quantity < product.minQuantity) {
      throw new Error(`Số lượng đặt tối thiểu cho "${product.title}" là ${product.minQuantity}`);
    }
    const maxCap =
      product.maxQuantity ??
      (isSMM ? 1_000_000 : product.fulfillmentType === "LOCAL_STOCK" ? 10_000 : 100);
    if (totalQty > maxCap) {
      throw new Error(`Số lượng đặt tối đa cho "${product.title}" là ${maxCap}`);
    }
    if (isSMM) {
      const linkToCheck = (
        item.targetLink ||
        item.customerNote ||
        data.customerNote ||
        ""
      ).trim();
      const linkError = validateSmmTargetLink(
        linkToCheck,
        product.title,
        product.category?.slug
      );
      if (linkError) {
        throw new Error(linkError);
      }
    }
  }

  // Enforce mandatory real 2FA & credentials for Account Upgrade products
  for (const item of data.items) {
    const product = productMap.get(item.productId);
    if (product && isAccountUpgradeProduct(product)) {
      const upgradeSource =
        (item.customerNote && item.customerNote.trim()) ||
        (item.targetLink && item.targetLink.trim()) ||
        (data.customerNote && data.customerNote.trim()) ||
        "";

      const check = validateUpgradeAccountsInput(upgradeSource, item.quantity);
      if (!check.valid) {
        throw new Error(
          check.errorMessage ||
            `Sản phẩm "${product.title}" bắt buộc phải cung cấp đầy đủ Gmail|MậtKhẩu|Mã 2FA hợp lệ.`
        );
      }

      if (check.formattedNote) {
        item.customerNote = check.formattedNote;
        if (data.items.length === 1) {
          data.customerNote = check.formattedNote;
        }
      }
    }

    if (product && isSlotEmailInviteProduct(product)) {
      const inviteSource =
        (item.customerNote && item.customerNote.trim()) ||
        (data.customerNote && data.customerNote.trim()) ||
        "";
      const resolvedInviteEmail = extractInviteEmailFromNote(
        inviteSource,
        data.customerEmail
      );
      if (!resolvedInviteEmail || !isValidEmailAddress(resolvedInviteEmail)) {
        throw new Error(
          `Sản phẩm "${product.title}" bắt buộc phải nhập địa chỉ Email / Gmail nhận nâng cấp Slot hợp lệ.`
        );
      }

      if (!item.customerNote || !item.customerNote.trim()) {
        item.customerNote = buildSlotInviteNote(resolvedInviteEmail);
      }
      if (!data.customerNote && data.items.length === 1 && item.customerNote) {
        data.customerNote = item.customerNote;
      }
      if (!data.customerEmail && data.items.length === 1) {
        data.customerEmail = resolvedInviteEmail;
      }
    }

    if (product && isLocketDnsProduct(product)) {
      const locketSource =
        (item.customerNote && item.customerNote.trim()) ||
        (data.customerNote && data.customerNote.trim()) ||
        "";
      const resolvedLocketUser = extractLocketUsernameFromNote(
        locketSource,
        item.targetLink
      );
      if (!resolvedLocketUser) {
        throw new Error(
          `Sản phẩm "${product.title}" bắt buộc phải nhập Username Locket hợp lệ để kích hoạt.`
        );
      }

      const normalizedNote = `${LOCKET_USERNAME_MARKER}\n${resolvedLocketUser}`;
      item.customerNote = normalizedNote;
      if (data.items.length === 1) {
        data.customerNote = normalizedNote;
      }
    }
  }

  // Validate existing Codex API key / saved key binding if provided
  const hasCodexProductItem = products.some((p) => isCodexProduct(p));
  if (hasCodexProductItem) {
    const codexItems = data.items.filter((i) => isCodexProduct(productMap.get(i.productId)));
    const combinedNotes = [
      data.items.length === 1 ? data.customerNote || "" : "",
      ...codexItems.map((i) => i.customerNote || ""),
      ...codexItems.map((i) => i.targetLink || ""),
    ].join(" ");

    const bindingId = extractTopupBindingId(combinedNotes);
    if (bindingId) {
      const binding = data.userId
        ? await prisma.customerApiKeyBinding.findFirst({
            where: { id: bindingId, userId: data.userId },
            select: { id: true },
          })
        : null;
      if (!binding) {
        throw new Error(
          "API Key đã lưu không hợp lệ hoặc không thuộc tài khoản hiện tại. Vui lòng chọn lại hoặc dán mã sk- trực tiếp."
        );
      }
      if (!data.customerNote && data.items.length === 1) {
        data.customerNote = `TOPUP_BINDING:${bindingId}`;
      }
    } else {
      const keyMatch = combinedNotes.match(/sk-[a-zA-Z0-9_\-]{10,}/);
      if (keyMatch) {
        const candidateKey = keyMatch[0].trim();
        const verifyRes = await ModelApiService.verifyCustomerKey(candidateKey);
        if (!verifyRes.valid) {
          throw new Error(
            `API Key nạp tiền không hợp lệ trên hệ thống (${verifyRes.error || "Key không tồn tại hoặc đã bị vô hiệu hóa"}). Vui lòng kiểm tra lại chính xác API Key hoặc để trống để tạo key mới.`
          );
        }
        if (!data.customerNote && data.items.length === 1) {
          data.customerNote = candidateKey;
        }
      }
    }
  }

  // Idempotency check scoped to caller userId
  if (data.idempotencyKey && data.idempotencyKey.trim()) {
    const cleanIdem = data.idempotencyKey.trim();
    const existingOrder = await prisma.order.findUnique({
      where: { idempotencyKey: cleanIdem },
      include: {
        orderItems: { include: { product: true } },
      },
    });

    if (existingOrder) {
      if (existingOrder.userId !== (data.userId || null)) {
        throw new Error("Idempotency key conflict");
      }
      const bankId = process.env.BANK_ID || "MB";
      const bankAccountNo = process.env.BANK_ACCOUNT_NO || "0987654321";
      const vietQrUrl = generateVietQrUrl(
        bankId,
        bankAccountNo,
        existingOrder.totalAmount,
        existingOrder.orderCode
      );
      return { ...existingOrder, vietQrUrl };
    }
  }

  // Calculate gross subtotalAmount with overflow guard
  const subtotalAmount = data.items.reduce((sum, item) => {
    const product = productMap.get(item.productId)!;
    return sum + product.price * item.quantity;
  }, 0);

  if (!Number.isSafeInteger(subtotalAmount) || subtotalAmount <= 0 || subtotalAmount > MAX_ORDER_SUBTOTAL_VND) {
    throw new Error("Tổng giá trị đơn hàng không hợp lệ hoặc vượt quá giới hạn cho phép.");
  }

  // Validate coupon if provided
  let discountAmount = 0;
  let couponId: string | null = null;
  let couponUsageLimit: number | null = null;
  if (data.couponCode && data.couponCode.trim()) {
    const hasNonDiscountable = products.some(
      (p) => p.slug === "up-gemini-pro-5tb-12-thang-chinh-chu-kbh"
    );
    if (hasNonDiscountable) {
      throw new Error(
        "Gói Up Pro 5TB Chính Chủ (19.000đ) là gói siêu ưu đãi không hỗ trợ áp thêm mã giảm giá."
      );
    }
    const validation = await validateCoupon(data.couponCode, subtotalAmount, data.userId);
    if (!validation.valid || !validation.coupon) {
      throw new Error(validation.message || "Mã giảm giá không hợp lệ");
    }
    discountAmount = validation.discountAmount;
    couponId = validation.coupon.id;
    couponUsageLimit = validation.coupon.usageLimit;
  }

  const totalAmount = Math.max(1000, subtotalAmount - discountAmount);

  // Generate unique orderCode
  let orderCode = "";
  let isUnique = false;
  while (!isUnique) {
    orderCode = generateOrderCode();
    const existing = await prisma.order.findUnique({
      where: { orderCode },
      select: { id: true },
    });
    if (!existing) isUnique = true;
  }

  const expiresAt = new Date(Date.now() + QR_EXPIRY_MINUTES * 60 * 1000);

  // Pre-flight JIT Stock Verification using aggregated quantities (NEVER bypassed by item.targetLink!)
  for (const [prodId, aggQty] of aggregatedQtyByProduct.entries()) {
    const product = productMap.get(prodId)!;
    const isSMM = isSmmServiceTitleOrSlug({
      categorySlug: product.category?.slug,
      title: product.title,
      slug: product.slug,
    });

    if (
      product.fulfillmentType === FulfillmentType.API_DROPSHIP &&
      product.supplierMapping &&
      !isSMM
    ) {
      const live = await getLiveProductStock(product.id, true);
      if (live.stockCount < aggQty) {
        throw new Error(
          `Sản phẩm "${product.title}" hiện chỉ còn ${live.stockCount} slot khả dụng trong kho (Insufficient stock), không đủ đáp ứng số lượng ${aggQty}.`
        );
      }
    }
  }

  // Database transaction: atomic coupon claim, order creation, and stock reservation
  let order: any;
  try {
    order = await prisma.$transaction(
      async (tx) => {
        // Atomic coupon usageLimit check-and-increment INSIDE transaction
        if (couponId) {
          const updatedCoupon = await tx.coupon.updateMany({
            where:
              couponUsageLimit !== null
                ? {
                    id: couponId,
                    isActive: true,
                    usedCount: { lt: couponUsageLimit },
                  }
                : { id: couponId, isActive: true },
            data: { usedCount: { increment: 1 } },
          });
          if (updatedCoupon.count !== 1) {
            throw new Error("Mã giảm giá đã hết lượt sử dụng hoặc tạm ngưng.");
          }
        }

        const createdOrder = await tx.order.create({
          data: {
            orderCode,
            idempotencyKey: data.idempotencyKey?.trim() || null,
            customerEmail: data.customerEmail?.trim() || null,
            customerNote: data.customerNote ? data.customerNote.trim() : null,
            userId: data.userId || null,
            totalAmount,
            subtotalAmount,
            discountAmount,
            couponId,
            status: OrderStatus.PENDING,
            paymentMethod: "VIETQR",
            expiresAt,
            orderItems: {
              create: data.items.map((item) => ({
                productId: item.productId,
                price: productMap.get(item.productId)!.price,
                quantity: item.quantity,
                targetLink: item.targetLink ? item.targetLink.trim() : null,
                customerNote: item.customerNote ? item.customerNote.trim() : null,
              })),
            },
          },
          include: {
            orderItems: { include: { product: true } },
          },
        });

        // 1. Release expired reservations first
        await tx.productItem.updateMany({
          where: {
            status: ItemStatus.RESERVED,
            reservedUntil: { lt: new Date() },
          },
          data: {
            status: ItemStatus.AVAILABLE,
            orderId: null,
            reservedUntil: null,
          },
        });

        // 2. If logged-in user has prior PENDING orders holding reservations for these products,
        // expire those abandoned orders cleanly BEFORE releasing their reservations
        if (data.userId) {
          const userPendingItems = await tx.productItem.findMany({
            where: {
              status: ItemStatus.RESERVED,
              productId: { in: productIds },
              order: {
                userId: data.userId,
                status: OrderStatus.PENDING,
                id: { not: createdOrder.id },
              },
            },
            select: { id: true, orderId: true },
          });

          if (userPendingItems.length > 0) {
            const abandonedOrderIds = Array.from(
              new Set(userPendingItems.map((upi) => upi.orderId).filter(Boolean) as string[])
            );
            await tx.productItem.updateMany({
              where: {
                id: { in: userPendingItems.map((upi) => upi.id) },
                status: ItemStatus.RESERVED,
              },
              data: {
                status: ItemStatus.AVAILABLE,
                orderId: null,
                reservedUntil: null,
              },
            });
            if (abandonedOrderIds.length > 0) {
              await tx.order.updateMany({
                where: {
                  id: { in: abandonedOrderIds },
                  status: OrderStatus.PENDING,
                },
                data: { status: OrderStatus.EXPIRED },
              });
              await tx.paymentIntent.updateMany({
                where: {
                  orderId: { in: abandonedOrderIds },
                  status: PaymentIntentStatus.ACTIVE,
                },
                data: { status: PaymentIntentStatus.EXPIRED },
              });
            }
          }
        }

        // 3. Reserve stock using aggregated quantities
        for (const [prodId, aggQty] of aggregatedQtyByProduct.entries()) {
          const product = productMap.get(prodId)!;
          const availCount = await tx.productItem.count({
            where: {
              productId: prodId,
              status: ItemStatus.AVAILABLE,
            },
          });

          if (product.fulfillmentType === FulfillmentType.LOCAL_STOCK) {
            if (availCount >= aggQty) {
              await reserveItemsForOrder(
                prodId,
                aggQty,
                createdOrder.id,
                QR_EXPIRY_MINUTES,
                tx
              );
            } else {
              if (isAllowManualFulfillmentProduct(product)) {
                if (availCount > 0) {
                  await reserveItemsForOrder(
                    prodId,
                    availCount,
                    createdOrder.id,
                    QR_EXPIRY_MINUTES,
                    tx
                  );
                }
                createdOrder.upstreamStatus = UpstreamStatus.PENDING_MANUAL;
                await tx.order.update({
                  where: { id: createdOrder.id },
                  data: {
                    upstreamStatus: UpstreamStatus.PENDING_MANUAL,
                    reconciliationNote:
                      availCount > 0
                        ? `[Thiếu kho sẵn]: Đã giữ ${availCount}/${aggQty}, chờ Admin cấp phần còn lại`
                        : "[Hết kho sẵn]: Chờ Admin cấp mã thủ công",
                  },
                });
              } else {
                throw new Error("Insufficient stock available");
              }
            }
          } else if (availCount > 0) {
            const reserveQty = Math.min(aggQty, availCount);
            try {
              await reserveItemsForOrder(
                prodId,
                reserveQty,
                createdOrder.id,
                QR_EXPIRY_MINUTES,
                tx
              );
            } catch {
              // Proceed with full upstream dropship
            }
          }
        }

        await createPaymentIntentForOrder(createdOrder.id, createdOrder.totalAmount, tx);

        return createdOrder;
      },
      {
        maxWait: 5000,
        timeout: 10000,
      }
    );
  } catch (err: any) {
    if (
      err?.code === "P2002" &&
      data.idempotencyKey &&
      String(err?.meta?.target || "").includes("idempotencyKey")
    ) {
      const existingOrder = await prisma.order.findUnique({
        where: { idempotencyKey: data.idempotencyKey.trim() },
        include: { orderItems: { include: { product: true } } },
      });
      if (existingOrder && existingOrder.userId === (data.userId || null)) {
        const bankId = process.env.BANK_ID || "MB";
        const bankAccountNo = process.env.BANK_ACCOUNT_NO || "0987654321";
        return {
          ...existingOrder,
          vietQrUrl: generateVietQrUrl(
            bankId,
            bankAccountNo,
            existingOrder.totalAmount,
            existingOrder.orderCode
          ),
        };
      }
    }
    throw err;
  }

  for (const prodId of productIds) {
    invalidateLiveStockCache(prodId);
  }

  const bankId = process.env.BANK_ID || "MB";
  const bankAccountNo = process.env.BANK_ACCOUNT_NO || "0987654321";
  const vietQrUrl = generateVietQrUrl(
    bankId,
    bankAccountNo,
    order.totalAmount,
    order.orderCode
  );

  return {
    ...order,
    vietQrUrl,
  };
}

/**
 * Checks if an order is expired, releases reservations, and refunds coupon usedCount atomically.
 */
export async function checkAndExpireOrder(orderCode: string) {
  const order = await prisma.order.findUnique({
    where: { orderCode },
  });

  if (!order) return null;
  if (order.status !== OrderStatus.PENDING) return order;
  if (new Date() <= order.expiresAt) return order;

  await prisma.$transaction(async (tx) => {
    const expired = await tx.order.updateMany({
      where: {
        id: order.id,
        status: OrderStatus.PENDING,
        expiresAt: { lt: new Date() },
      },
      data: { status: OrderStatus.EXPIRED },
    });

    if (expired.count === 1) {
      await tx.paymentIntent.updateMany({
        where: { orderId: order.id, status: PaymentIntentStatus.ACTIVE },
        data: { status: PaymentIntentStatus.EXPIRED },
      });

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

      // Return coupon usage slot when unpaid order expires
      if (order.couponId) {
        await tx.coupon.updateMany({
          where: { id: order.couponId, usedCount: { gt: 0 } },
          data: { usedCount: { decrement: 1 } },
        });
      }
    }
  });

  await releaseExpiredReservations();
  invalidateLiveStockCache();

  return await prisma.order.findUnique({
    where: { id: order.id },
  });
}

/**
 * Gets order details and securely filters sensitive content based on payment/refund status.
 */
export async function getOrderDetails(
  orderCode: string
): Promise<OrderDetailsResponse | null> {
  const order = await prisma.order.findUnique({
    where: { orderCode },
    include: {
      orderItems: {
        include: {
          product: {
            select: {
              id: true,
              title: true,
              slug: true,
              type: true,
              thumbnailUrl: true,
            },
          },
        },
      },
    },
  });

  if (!order) return null;

  let currentStatus = order.status;
  const now = new Date();

  if (currentStatus === OrderStatus.PENDING && now > order.expiresAt) {
    await checkAndExpireOrder(orderCode);
    currentStatus = OrderStatus.EXPIRED;
    order.status = OrderStatus.EXPIRED;
  }

  const bankId = process.env.BANK_ID || "MB";
  const bankAccountNo = process.env.BANK_ACCOUNT_NO || "0987654321";
  const defaultQrUrl = generateVietQrUrl(
    bankId,
    bankAccountNo,
    order.totalAmount,
    order.orderCode
  );

  const activeIntent = await prisma.paymentIntent.findFirst({
    where: { orderId: order.id, status: PaymentIntentStatus.ACTIVE },
    orderBy: { createdAt: "desc" },
  });

  const expiresInSeconds = Math.max(
    0,
    Math.floor((order.expiresAt.getTime() - Date.now()) / 1000)
  );

  let deliveredItems: Array<{
    id: string;
    productId: string;
    secretContent?: string;
    status: string;
  }> = [];

  // Expose secretContent ONLY when PAID and NOT refunded
  if (
    currentStatus === OrderStatus.PAID &&
    order.refundStatus !== RefundStatus.REFUNDED &&
    order.upstreamStatus !== UpstreamStatus.REFUNDED
  ) {
    deliveredItems = await prisma.productItem.findMany({
      where: { orderId: order.id },
      select: {
        id: true,
        productId: true,
        secretContent: true,
        status: true,
      },
    });
  }

  return {
    id: order.id,
    orderCode: order.orderCode,
    accessToken: order.accessToken,
    customerEmail: order.customerEmail,
    customerNote: order.customerNote,
    userId: order.userId,
    totalAmount: order.totalAmount,
    subtotalAmount: order.subtotalAmount,
    discountAmount: order.discountAmount,
    couponId: order.couponId,
    status: currentStatus,
    paymentMethod: order.paymentMethod,
    upstreamStatus: order.upstreamStatus,
    upstreamOrderId: order.upstreamOrderId,
    upstreamError: order.upstreamError,
    refundInfo: order.refundInfo,
    refundStatus: order.refundStatus,
    reconciliationStatus: order.reconciliationStatus,
    reconciliationNote: order.reconciliationNote,
    activePaymentIntent: activeIntent,
    expiresAt: order.expiresAt,
    paidAt: order.paidAt,
    expiresInSeconds: currentStatus === OrderStatus.PENDING ? expiresInSeconds : 0,
    vietQrUrl: activeIntent?.qrUrl || defaultQrUrl,
    orderItems: order.orderItems as any,
    deliveredItems,
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
  };
}

export interface LookupOrderSummary {
  orderCode: string;
  userId?: string | null;
  customerEmail?: string | null;
  totalAmount: number;
  status: string;
  createdAt: Date;
  expiresAt: Date;
  upstreamStatus?: string | null;
  items: Array<{
    productTitle: string;
    quantity: number;
    price: number;
  }>;
}

export async function lookupOrders(query: string): Promise<LookupOrderSummary[]> {
  const cleanQuery = query?.trim();
  if (!cleanQuery) return [];

  const isEmail = cleanQuery.includes("@");
  const orders = isEmail
    ? await prisma.order.findMany({
        where: { customerEmail: { equals: cleanQuery.toLowerCase() } },
        include: {
          orderItems: {
            include: { product: { select: { title: true } } },
          },
        },
        orderBy: { createdAt: "desc" },
        take: 20,
      })
    : await prisma.order.findMany({
        where: { orderCode: { equals: cleanQuery.toUpperCase() } },
        include: {
          orderItems: {
            include: { product: { select: { title: true } } },
          },
        },
        take: 5,
      });

  return orders.map((order) => ({
    orderCode: order.orderCode,
    userId: order.userId,
    customerEmail: order.customerEmail,
    totalAmount: order.totalAmount,
    status: order.status,
    createdAt: order.createdAt,
    expiresAt: order.expiresAt,
    upstreamStatus: order.upstreamStatus,
    items: order.orderItems.map((item) => ({
      productTitle: item.product?.title || "Sản phẩm",
      quantity: item.quantity,
      price: item.price,
    })),
  }));
}
