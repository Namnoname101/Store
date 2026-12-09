import {
  prisma,
  OrderStatus,
  ItemStatus,
  FulfillmentType,
  DepositStatus,
  WalletTransactionType,
  ReconciliationStatus,
  PaymentIntentStatus,
  UpstreamStatus,
} from "@/lib/prisma";
import { notifyAdminOutOfStock } from "@/services/admin-alert.service";
import { notifyOrderPaid } from "@/services/telegram-assistant/notification-dispatcher";
import { commitReservedItemsToSold, releaseExpiredReservations } from "@/services/inventory.service";
import { parseOrderCodeFromMemo, parseDepositCodeFromMemo } from "@/lib/vietqr";
import { fulfillOrderViaUpstream } from "@/services/upstream-fulfillment.service";
import { fulfillCodexCreditOrder, isCodexProduct } from "@/services/codex-fulfillment.service";
import { processAffiliateCommission } from "@/services/affiliate.service";
import { pushMessengerOrderAutoDelivery } from "@/services/facebook-messenger/fb-auto-deliver.service";

export interface BankTransactionPayload {
  transactionId: string;
  amount: number;
  content: string;
  bankCode?: string;
  rawPayload?: any;
}

export interface PaymentProcessResult {
  success: boolean;
  orderCode?: string;
  depositCode?: string;
  status?: string;
  reconciliationStatus?: string;
  isDuplicate?: boolean;
  message?: string;
  error?: string;
}

/**
 * Normalizes incoming webhook payloads from standard bank format, SePay, or PayOS into BankTransactionPayload.
 */
export function normalizeTransactionPayload(
  raw: any
): BankTransactionPayload | null {
  if (!raw || typeof raw !== "object") return null;

  // PayOS webhook structure: { code, desc, data: { orderCode, amount, description, reference, counterAccountBankId, ... } }
  if (raw.data && typeof raw.data === "object") {
    const data = raw.data;
    const txId =
      data.reference ||
      (data.orderCode !== undefined && data.orderCode !== null
        ? String(data.orderCode)
        : "") ||
      data.paymentLinkId ||
      raw.transactionId;

    const rawAmt = data.amount ?? raw.amount;
    const amount =
      typeof rawAmt === "string" ? parseFloat(rawAmt) : Number(rawAmt);
    const content = data.description || data.content || raw.content || "";
    const bankCode =
      data.counterAccountBankId || data.bankCode || raw.bankCode;

    if (
      txId &&
      typeof amount === "number" &&
      !isNaN(amount) &&
      amount > 0 &&
      content
    ) {
      return {
        transactionId: String(txId),
        amount,
        content: String(content),
        bankCode: bankCode ? String(bankCode) : undefined,
        rawPayload: raw,
      };
    }
  }

  // SePay format or standard format
  const rawTxId =
    raw.transactionId ??
    raw.id ??
    raw.referenceCode ??
    raw.referenceNumber ??
    raw.reference;

  const txId =
    rawTxId !== undefined && rawTxId !== null ? String(rawTxId).trim() : "";

  const rawAmt =
    raw.amount ??
    raw.transferAmount ??
    raw.amountIn;

  const amount =
    typeof rawAmt === "string" ? parseFloat(rawAmt) : Number(rawAmt);
  const content =
    (raw.content && String(raw.content).trim() !== "" ? String(raw.content).trim() : null) ||
    (raw.description && String(raw.description).trim() !== "" ? String(raw.description).trim() : null) ||
    (raw.transactionContent && String(raw.transactionContent).trim() !== "" ? String(raw.transactionContent).trim() : null) ||
    (raw.orderContent && String(raw.orderContent).trim() !== "" ? String(raw.orderContent).trim() : null) ||
    "";
  const bankCode = raw.bankCode ?? raw.gateway;

  if (
    txId &&
    typeof amount === "number" &&
    !isNaN(amount) &&
    amount >= 0
  ) {
    return {
      transactionId: txId,
      amount,
      content: String(content || ""),
      bankCode: bankCode ? String(bankCode) : undefined,
      rawPayload: raw,
    };
  }

  return null;
}

/**
 * Processes incoming bank / gateway payment transaction idempotently.
 */
export async function handleIncomingTransaction(
  payload: BankTransactionPayload
): Promise<PaymentProcessResult> {
  if (
    !payload ||
    !payload.transactionId ||
    typeof payload.amount !== "number" ||
    isNaN(payload.amount)
  ) {
    return {
      success: false,
      error: "Invalid transaction payload: transactionId and amount are required",
    };
  }

  // 1. Idempotency Guard
  const existingTx = await prisma.paymentTransaction.findUnique({
    where: { transactionId: payload.transactionId },
  });

  if (existingTx) {
    let orderCode: string | undefined;
    let depositCode: string | undefined;
    if (existingTx.orderId) {
      const existingOrder = await prisma.order.findUnique({
        where: { id: existingTx.orderId },
        select: { orderCode: true },
      });
      orderCode = existingOrder?.orderCode;
    } else if (existingTx.depositOrderId) {
      const existingDeposit = await prisma.depositOrder.findUnique({
        where: { id: existingTx.depositOrderId },
        select: { depositCode: true },
      });
      depositCode = existingDeposit?.depositCode;
    }

    return {
      success: true,
      isDuplicate: true,
      message: "Transaction already processed",
      orderCode,
      depositCode,
    };
  }

  // 2. Check for Wallet Top-up (NAPxxxxxx)
  const depositCode = parseDepositCodeFromMemo(payload.content || "");
  if (depositCode) {
    const deposit = await prisma.depositOrder.findUnique({
      where: { depositCode },
      include: { user: true },
    });

    if (!deposit) {
      await prisma.paymentTransaction.create({
        data: {
          transactionId: payload.transactionId,
          amount: Math.round(payload.amount),
          bankCode: payload.bankCode || null,
          content: payload.content || null,
          rawPayload: payload.rawPayload ? JSON.stringify(payload.rawPayload) : null,
          depositOrderId: null,
        },
      });

      return {
        success: false,
        error: `Deposit order "${depositCode}" not found`,
        depositCode,
      };
    }

    if (deposit.status === DepositStatus.COMPLETED) {
      return {
        success: true,
        isDuplicate: true,
        status: DepositStatus.COMPLETED,
        message: "Lệnh nạp tiền đã hoàn tất trước đó",
        depositCode,
      };
    }

    // Check payment amount meets requirement
    if (payload.amount < deposit.amount) {
      await prisma.paymentTransaction.create({
        data: {
          transactionId: payload.transactionId,
          amount: Math.round(payload.amount),
          bankCode: payload.bankCode || null,
          content: payload.content || null,
          rawPayload: payload.rawPayload ? JSON.stringify(payload.rawPayload) : null,
          depositOrderId: deposit.id,
        },
      });

      return {
        success: false,
        error: `Số tiền thanh toán (${payload.amount}đ) không đủ cho lệnh nạp tiền (${deposit.amount}đ)`,
        depositCode,
      };
    }

    // Execute atomic transaction for wallet top-up
    await prisma.$transaction(async (tx) => {
      // 1. Mark deposit as COMPLETED
      await tx.depositOrder.update({
        where: { id: deposit.id },
        data: {
          status: DepositStatus.COMPLETED,
          paidAt: new Date(),
        },
      });

      // 2. Credit user balance & totalDeposited
      const updatedUser = await tx.user.update({
        where: { id: deposit.userId },
        data: {
          balance: { increment: deposit.amount },
          totalDeposited: { increment: deposit.amount },
        },
      });

      // 3. Create WalletTransaction ledger entry
      await tx.walletTransaction.create({
        data: {
          userId: deposit.userId,
          type: WalletTransactionType.TOPUP,
          amount: deposit.amount,
          balanceBefore: deposit.user.balance,
          balanceAfter: updatedUser.balance,
          referenceId: deposit.depositCode,
          description: `Nạp tiền tự động qua VietQR (${deposit.depositCode})`,
        },
      });

      // 4. Create PaymentTransaction
      await tx.paymentTransaction.create({
        data: {
          transactionId: payload.transactionId,
          amount: Math.round(payload.amount),
          bankCode: payload.bankCode || null,
          content: payload.content || null,
          rawPayload: payload.rawPayload ? JSON.stringify(payload.rawPayload) : null,
          depositOrderId: deposit.id,
        },
      });
    });

    return {
      success: true,
      status: DepositStatus.COMPLETED,
      message: "Nạp tiền vào ví thành công",
      depositCode,
    };
  }

  // 3. Order Code Extraction
  const orderCode = parseOrderCodeFromMemo(payload.content || "");
  if (!orderCode) {
    await prisma.paymentTransaction.create({
      data: {
        transactionId: payload.transactionId,
        amount: Math.round(payload.amount),
        bankCode: payload.bankCode || null,
        content: payload.content || null,
        rawPayload: payload.rawPayload ? JSON.stringify(payload.rawPayload) : null,
        orderId: null,
        reconciliationStatus: ReconciliationStatus.UNMATCHED_ORDER,
        reconciliationNote: "Nội dung chuyển khoản không chứa mã đơn hợp lệ (ORDxxxxxx)",
      },
    });

    return {
      success: false,
      reconciliationStatus: ReconciliationStatus.UNMATCHED_ORDER,
      error: "Order code not found in payment content",
    };
  }

  // 4. Order Lookup
  const order = await prisma.order.findUnique({
    where: { orderCode },
    include: {
      orderItems: {
        include: {
          product: {
            select: {
              id: true,
              slug: true,
              title: true,
              type: true,
              fulfillmentType: true,
            },
          },
        },
      },
      creditTopupOrder: true,
    },
  });

  if (!order) {
    await prisma.paymentTransaction.create({
      data: {
        transactionId: payload.transactionId,
        amount: Math.round(payload.amount),
        bankCode: payload.bankCode || null,
        content: payload.content || null,
        rawPayload: payload.rawPayload ? JSON.stringify(payload.rawPayload) : null,
        orderId: null,
        reconciliationStatus: ReconciliationStatus.UNMATCHED_ORDER,
        reconciliationNote: `Không tìm thấy đơn hàng #${orderCode} trong hệ thống`,
      },
    });

    return {
      success: false,
      orderCode,
      reconciliationStatus: ReconciliationStatus.UNMATCHED_ORDER,
      error: `Order ${orderCode} not found`,
    };
  }

  // 5. Expiration Guard (late payment after 10m window)
  const isExpired =
    order.status === OrderStatus.EXPIRED ||
    (order.status === OrderStatus.PENDING && new Date() > order.expiresAt);

  if (isExpired) {
    const note = `Thanh toán sau khi hết hạn 10 phút. Đã nhận: ${Math.round(payload.amount).toLocaleString("vi-VN")}đ. Chờ Chủ sở hữu đối soát và xử lý.`;

    await prisma.$transaction(async (tx) => {
      await tx.order.update({
        where: { id: order.id },
        data: {
          status: OrderStatus.EXPIRED,
          reconciliationStatus: ReconciliationStatus.EXPIRED_PAYMENT,
          reconciliationNote: note,
        },
      });

      await tx.paymentIntent.updateMany({
        where: { orderId: order.id, status: PaymentIntentStatus.ACTIVE },
        data: { status: PaymentIntentStatus.EXPIRED },
      });

      await tx.paymentTransaction.create({
        data: {
          transactionId: payload.transactionId,
          amount: Math.round(payload.amount),
          bankCode: payload.bankCode || null,
          content: payload.content || null,
          rawPayload: payload.rawPayload ? JSON.stringify(payload.rawPayload) : null,
          orderId: order.id,
          reconciliationStatus: ReconciliationStatus.EXPIRED_PAYMENT,
          reconciliationNote: note,
        },
      });
    });

    await releaseExpiredReservations();

    return {
      success: false,
      orderCode: order.orderCode,
      status: OrderStatus.EXPIRED,
      reconciliationStatus: ReconciliationStatus.EXPIRED_PAYMENT,
      error: "Order is expired. Manual resolution required.",
    };
  }

  // 6. Underpaid Guard
  if (payload.amount < order.totalAmount) {
    const diff = order.totalAmount - Math.round(payload.amount);
    const note = `Chuyển thiếu ${diff.toLocaleString("vi-VN")}đ (Đã nhận: ${Math.round(payload.amount).toLocaleString("vi-VN")}đ, Cần thanh toán: ${order.totalAmount.toLocaleString("vi-VN")}đ)`;

    await prisma.$transaction(async (tx) => {
      await tx.paymentTransaction.create({
        data: {
          transactionId: payload.transactionId,
          amount: Math.round(payload.amount),
          bankCode: payload.bankCode || null,
          content: payload.content || null,
          rawPayload: payload.rawPayload ? JSON.stringify(payload.rawPayload) : null,
          orderId: order.id,
          reconciliationStatus: ReconciliationStatus.UNDERPAID,
          reconciliationNote: note,
        },
      });

      await tx.order.update({
        where: { id: order.id },
        data: {
          reconciliationStatus: ReconciliationStatus.UNDERPAID,
          reconciliationNote: note,
        },
      });
    });

    return {
      success: false,
      orderCode: order.orderCode,
      status: order.status,
      reconciliationStatus: ReconciliationStatus.UNDERPAID,
      error: `Chuyển thiếu tiền (underpaid): nhận ${Math.round(payload.amount).toLocaleString("vi-VN")}đ, cần ${order.totalAmount.toLocaleString("vi-VN")}đ`,
    };
  }

  // 7. Overpaid Guard (Hold for Owner manual review, DO NOT auto-fulfill)
  if (payload.amount > order.totalAmount) {
    const diff = Math.round(payload.amount) - order.totalAmount;
    const note = `Chuyển thừa ${diff.toLocaleString("vi-VN")}đ (Đã nhận: ${Math.round(payload.amount).toLocaleString("vi-VN")}đ, Cần thanh toán: ${order.totalAmount.toLocaleString("vi-VN")}đ). Chờ Chủ sở hữu đối soát thủ công.`;

    await prisma.$transaction(async (tx) => {
      await tx.paymentTransaction.create({
        data: {
          transactionId: payload.transactionId,
          amount: Math.round(payload.amount),
          bankCode: payload.bankCode || null,
          content: payload.content || null,
          rawPayload: payload.rawPayload ? JSON.stringify(payload.rawPayload) : null,
          orderId: order.id,
          reconciliationStatus: ReconciliationStatus.OVERPAID,
          reconciliationNote: note,
        },
      });

      await tx.order.update({
        where: { id: order.id },
        data: {
          status: OrderStatus.PENDING,
          reconciliationStatus: ReconciliationStatus.OVERPAID,
          reconciliationNote: note,
        },
      });
    });

    return {
      success: false,
      orderCode: order.orderCode,
      status: OrderStatus.PENDING,
      reconciliationStatus: ReconciliationStatus.OVERPAID,
      error: `Chuyển thừa tiền (overpaid): nhận ${Math.round(payload.amount).toLocaleString("vi-VN")}đ, cần ${order.totalAmount.toLocaleString("vi-VN")}đ. Đơn hàng đang được giữ chờ Chủ sở hữu đối soát thủ công.`,
    };
  }

  // 8. Exact MATCHED State Transition for PENDING Orders
  if (order.status === OrderStatus.PENDING) {
    const reconStatus = ReconciliationStatus.MATCHED;
    const reconNote = "Khớp chính xác số tiền";

    await prisma.$transaction(
      async (tx) => {
        await tx.paymentTransaction.create({
          data: {
            transactionId: payload.transactionId,
            amount: Math.round(payload.amount),
            bankCode: payload.bankCode || null,
            content: payload.content || null,
            rawPayload: payload.rawPayload
              ? JSON.stringify(payload.rawPayload)
              : null,
            orderId: order.id,
            reconciliationStatus: reconStatus,
            reconciliationNote: reconNote,
          },
        });

        const updateResult = await tx.order.updateMany({
          where: { id: order.id, status: OrderStatus.PENDING },
          data: {
            status: OrderStatus.PAID,
            paidAt: new Date(),
            reconciliationStatus: reconStatus,
            reconciliationNote: reconNote,
          },
        });

        // Mark active PaymentIntent as PAID
        await tx.paymentIntent.updateMany({
          where: { orderId: order.id, status: PaymentIntentStatus.ACTIVE },
          data: { status: PaymentIntentStatus.PAID },
        });

        // Only commit stock if THIS transaction transitioned the order from PENDING to PAID
        if (updateResult.count > 0) {
          await commitReservedItemsToSold(order.id, tx);
        }
      },
      {
        maxWait: 5000,
        timeout: 10000,
      }
    );

    // Dispatch real-time Telegram notification to Admin
    notifyOrderPaid({
      orderCode: order.orderCode,
      totalAmount: order.totalAmount,
      customerEmail: order.customerEmail || (order as any).user?.email,
      items: order.orderItems.map((item) => ({
        title: item.product?.title || "Sản phẩm",
        quantity: item.quantity,
      })),
    }).catch((teleErr) =>
      console.error("[TelegramAssistant] Failed to dispatch order paid notification:", teleErr)
    );

    // Fulfill dropship items via upstream if any (exclude codex credit orders)
    const hasCodexItems =
      Boolean(order.creditTopupOrder) ||
      order.orderItems.some((item) => isCodexProduct(item.product));

    const dropshipItems = order.orderItems.filter(
      (item) =>
        item.product?.fulfillmentType === FulfillmentType.API_DROPSHIP &&
        !isCodexProduct(item.product) &&
        !order.creditTopupOrder
    );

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
        try {
          await fulfillOrderViaUpstream(order.id);
        } catch (upstreamErr) {
          console.error(
            `Failed to automatically fulfill dropship order ${order.id} via upstream:`,
            upstreamErr
          );
        }
      } else {
        await prisma.order.update({
          where: { id: order.id },
          data: {
            upstreamStatus: UpstreamStatus.COMPLETED,
          },
        });
      }
    }

    // Fulfill Codex Credit / API Key order if present
    if (hasCodexItems) {
      try {
        await fulfillCodexCreditOrder(order.id);
      } catch (codexErr) {
        console.error(
          `Failed to automatically fulfill codex credit order ${order.id}:`,
          codexErr
        );
      }
    }

    // Handle Local Stock order without items (out of stock, awaiting manual key assignment)
    if (dropshipItems.length === 0 && !hasCodexItems) {
      try {
        const refreshedOrder = await prisma.order.findUnique({
          where: { id: order.id },
          include: {
            deliveredItems: true,
            orderItems: {
              include: { product: true },
            },
          },
        });

        if (refreshedOrder && refreshedOrder.deliveredItems.length === 0) {
          await prisma.order.update({
            where: { id: refreshedOrder.id },
            data: {
              upstreamStatus: UpstreamStatus.PENDING_MANUAL,
              reconciliationNote: refreshedOrder.reconciliationNote
                ? `${refreshedOrder.reconciliationNote} - [Hết kho: Chờ cấp mã]`
                : "[Hết kho sẵn]: Chờ Admin cấp key thủ công",
            },
          });

          const primaryItem = refreshedOrder.orderItems[0];
          await notifyAdminOutOfStock({
            orderCode: refreshedOrder.orderCode,
            orderId: refreshedOrder.id,
            productTitle: primaryItem?.product?.title || "Sản phẩm",
            productSlug: primaryItem?.product?.slug,
            quantity: primaryItem?.quantity || 1,
            totalAmount: refreshedOrder.totalAmount,
            customerEmail: refreshedOrder.customerEmail,
          });
        }
      } catch (stockAlertErr) {
        console.error("Failed to check or alert out-of-stock local order:", stockAlertErr);
      }
    }

    // Process affiliate commission if affiliate coupon applied
    try {
      await processAffiliateCommission(order.id);
    } catch (commErr) {
      console.error(`[Affiliate Commission Error]: Order ${order.id}:`, commErr);
    }

    // Proactively push instant auto-delivery to Facebook Messenger if this order originated in Messenger
    try {
      await pushMessengerOrderAutoDelivery(order.orderCode);
    } catch (fbDeliverErr) {
      console.error(`[FbAutoDeliver Error]: Order ${order.orderCode}:`, fbDeliverErr);
    }

    return {
      success: true,
      orderCode: order.orderCode,
      status: OrderStatus.PAID,
      reconciliationStatus: reconStatus,
      message: reconNote,
    };
  }

  // 8. Order Already Paid
  if (order.status === OrderStatus.PAID) {
    const diff = Math.round(payload.amount);
    const reconNote = `Đơn đã thanh toán trước đó. Giao dịch nhận thêm: ${diff.toLocaleString("vi-VN")}đ.`;

    await prisma.paymentTransaction.create({
      data: {
        transactionId: payload.transactionId,
        amount: Math.round(payload.amount),
        bankCode: payload.bankCode || null,
        content: payload.content || null,
        rawPayload: payload.rawPayload
          ? JSON.stringify(payload.rawPayload)
          : null,
        orderId: order.id,
        reconciliationStatus: ReconciliationStatus.OVERPAID,
        reconciliationNote: reconNote,
      },
    });

    return {
      success: true,
      orderCode: order.orderCode,
      status: OrderStatus.PAID,
      reconciliationStatus: ReconciliationStatus.OVERPAID,
      message: "Order is already paid",
    };
  }

  // 9. Other statuses (e.g. CANCELLED)
  await prisma.paymentTransaction.create({
    data: {
      transactionId: payload.transactionId,
      amount: Math.round(payload.amount),
      bankCode: payload.bankCode || null,
      content: payload.content || null,
      rawPayload: payload.rawPayload
        ? JSON.stringify(payload.rawPayload)
        : null,
      orderId: order.id,
      reconciliationStatus: ReconciliationStatus.UNMATCHED_ORDER,
      reconciliationNote: `Đơn có trạng thái ${order.status}. Chờ Chủ sở hữu xử lý.`,
    },
  });

  return {
    success: false,
    orderCode: order.orderCode,
    status: order.status,
    reconciliationStatus: ReconciliationStatus.UNMATCHED_ORDER,
    error: `Order has status ${order.status}. Payment logged for manual review.`,
  };
}
