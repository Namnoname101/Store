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
  transferType?: string;
  rawPayload?: any;
}

export interface PaymentProcessResult {
  success: boolean;
  orderCode?: string;
  depositCode?: string;
  status?: string;
  reconciliationStatus?: string;
  isDuplicate?: boolean;
  ignored?: boolean;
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

  // PayOS webhook structure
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
    const parsedAmount =
      typeof rawAmt === "string" ? parseFloat(rawAmt) : Number(rawAmt);
    const amount = Number.isFinite(parsedAmount) ? Math.round(parsedAmount) : NaN;
    const content = data.description || data.content || raw.content || "";
    const bankCode = data.counterAccountBankId || data.bankCode || raw.bankCode;

    if (txId && Number.isFinite(amount) && amount > 0 && content) {
      return {
        transactionId: String(txId),
        amount,
        content: String(content),
        bankCode: bankCode ? String(bankCode) : undefined,
        transferType: "in",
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

  const rawAmt = raw.amount ?? raw.transferAmount ?? raw.amountIn;
  const parsedAmount =
    typeof rawAmt === "string" ? parseFloat(rawAmt) : Number(rawAmt);
  const amount = Number.isFinite(parsedAmount) ? Math.round(parsedAmount) : NaN;

  const content =
    (raw.content && String(raw.content).trim() !== "" ? String(raw.content).trim() : null) ||
    (raw.description && String(raw.description).trim() !== "" ? String(raw.description).trim() : null) ||
    (raw.transactionContent && String(raw.transactionContent).trim() !== "" ? String(raw.transactionContent).trim() : null) ||
    (raw.orderContent && String(raw.orderContent).trim() !== "" ? String(raw.orderContent).trim() : null) ||
    "";
  const bankCode = raw.bankCode ?? raw.gateway;
  const transferType =
    typeof raw.transferType === "string" ? raw.transferType.trim().toLowerCase() : undefined;

  if (txId && Number.isFinite(amount) && amount > 0) {
    return {
      transactionId: txId,
      amount,
      content: String(content || ""),
      bankCode: bankCode ? String(bankCode) : undefined,
      transferType,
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
    !Number.isFinite(payload.amount) ||
    payload.amount <= 0
  ) {
    return {
      success: false,
      error: "Invalid transaction payload: transactionId and positive amount are required",
    };
  }

  // Strictly ignore outgoing bank transfers (e.g., SePay transferType: "out" when shop refunds customers)
  if (payload.transferType && payload.transferType.toLowerCase() !== "in") {
    return {
      success: true,
      ignored: true,
      message: `Ignored non-incoming bank transfer (transferType=${payload.transferType})`,
    };
  }

  const normalizedAmount = Math.round(payload.amount);

  try {
    return await processIncomingTransactionCore({
      ...payload,
      amount: normalizedAmount,
    });
  } catch (err: any) {
    // Handle concurrent duplicate webhook hitting unique transactionId constraint cleanly
    if (err?.code === "P2002" && String(err?.meta?.target || "").includes("transactionId")) {
      return {
        success: true,
        isDuplicate: true,
        message: "Transaction already processed",
      };
    }
    throw err;
  }
}

async function processIncomingTransactionCore(
  payload: BankTransactionPayload
): Promise<PaymentProcessResult> {
  const receivedAmount = Math.round(payload.amount);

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
      include: { user: { select: { id: true, balance: true } } },
    });

    if (!deposit) {
      await prisma.paymentTransaction.create({
        data: {
          transactionId: payload.transactionId,
          amount: receivedAmount,
          bankCode: payload.bankCode || null,
          content: payload.content || null,
          rawPayload: payload.rawPayload ? JSON.stringify(payload.rawPayload) : null,
          depositOrderId: null,
          reconciliationStatus: ReconciliationStatus.UNMATCHED_ORDER,
          reconciliationNote: `Không tìm thấy lệnh nạp tiền #${depositCode}`,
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

    // Reject expired or cancelled deposits — log for admin reconciliation instead of crediting
    if (
      deposit.status === DepositStatus.EXPIRED ||
      deposit.status === DepositStatus.CANCELLED ||
      new Date() > deposit.expiresAt
    ) {
      const note = `Chuyển tiền nạp ví sau khi lệnh #${depositCode} đã hết hạn/hủy (${receivedAmount.toLocaleString("vi-VN")}đ). Chờ đối soát.`;
      await prisma.paymentTransaction.create({
        data: {
          transactionId: payload.transactionId,
          amount: receivedAmount,
          bankCode: payload.bankCode || null,
          content: payload.content || null,
          rawPayload: payload.rawPayload ? JSON.stringify(payload.rawPayload) : null,
          depositOrderId: deposit.id,
          reconciliationStatus: ReconciliationStatus.EXPIRED_PAYMENT,
          reconciliationNote: note,
        },
      });
      return {
        success: false,
        status: DepositStatus.EXPIRED,
        reconciliationStatus: ReconciliationStatus.EXPIRED_PAYMENT,
        error: note,
        depositCode,
      };
    }

    // Check payment amount meets requirement
    if (receivedAmount < deposit.amount) {
      const note = `Số tiền nạp (${receivedAmount.toLocaleString("vi-VN")}đ) nhỏ hơn lệnh nạp (${deposit.amount.toLocaleString("vi-VN")}đ).`;
      await prisma.paymentTransaction.create({
        data: {
          transactionId: payload.transactionId,
          amount: receivedAmount,
          bankCode: payload.bankCode || null,
          content: payload.content || null,
          rawPayload: payload.rawPayload ? JSON.stringify(payload.rawPayload) : null,
          depositOrderId: deposit.id,
          reconciliationStatus: ReconciliationStatus.UNDERPAID,
          reconciliationNote: note,
        },
      });

      return {
        success: false,
        reconciliationStatus: ReconciliationStatus.UNDERPAID,
        error: note,
        depositCode,
      };
    }

    const isOverpaidDeposit = receivedAmount > deposit.amount;
    const excessAmount = receivedAmount - deposit.amount;

    // Atomic transaction for wallet top-up with strict PENDING precondition
    const claimed = await prisma.$transaction(async (tx) => {
      const claimResult = await tx.depositOrder.updateMany({
        where: { id: deposit.id, status: DepositStatus.PENDING },
        data: {
          status: DepositStatus.COMPLETED,
          paidAt: new Date(),
        },
      });

      if (claimResult.count === 0) {
        await tx.paymentTransaction.create({
          data: {
            transactionId: payload.transactionId,
            amount: receivedAmount,
            bankCode: payload.bankCode || null,
            content: payload.content || null,
            rawPayload: payload.rawPayload ? JSON.stringify(payload.rawPayload) : null,
            depositOrderId: deposit.id,
            reconciliationStatus: ReconciliationStatus.OVERPAID,
            reconciliationNote: `Lệnh nạp #${depositCode} đã hoàn tất trước đó, nhận thêm ${receivedAmount.toLocaleString("vi-VN")}đ.`,
          },
        });
        return false;
      }

      const updatedUser = await tx.user.update({
        where: { id: deposit.userId },
        data: {
          balance: { increment: deposit.amount },
          totalDeposited: { increment: deposit.amount },
        },
      });

      await tx.walletTransaction.create({
        data: {
          userId: deposit.userId,
          type: WalletTransactionType.TOPUP,
          amount: deposit.amount,
          balanceBefore: updatedUser.balance - deposit.amount,
          balanceAfter: updatedUser.balance,
          referenceId: deposit.depositCode,
          description: `Nạp tiền tự động qua VietQR (${deposit.depositCode})`,
        },
      });

      await tx.paymentTransaction.create({
        data: {
          transactionId: payload.transactionId,
          amount: receivedAmount,
          bankCode: payload.bankCode || null,
          content: payload.content || null,
          rawPayload: payload.rawPayload ? JSON.stringify(payload.rawPayload) : null,
          depositOrderId: deposit.id,
          reconciliationStatus: isOverpaidDeposit
            ? ReconciliationStatus.OVERPAID
            : ReconciliationStatus.MATCHED,
          reconciliationNote: isOverpaidDeposit
            ? `Chuyển dư ${excessAmount.toLocaleString("vi-VN")}đ khi nạp #${depositCode} (Đã cộng ${deposit.amount.toLocaleString("vi-VN")}đ, chờ đối soát phần dư ${excessAmount.toLocaleString("vi-VN")}đ)`
            : "Khớp chính xác lệnh nạp ví",
        },
      });

      return true;
    });

    if (!claimed) {
      return {
        success: true,
        isDuplicate: true,
        status: DepositStatus.COMPLETED,
        reconciliationStatus: ReconciliationStatus.OVERPAID,
        message: "Lệnh nạp tiền đã hoàn tất trước đó (giao dịch mới ghi nhận chờ đối soát)",
        depositCode,
      };
    }

    return {
      success: true,
      status: DepositStatus.COMPLETED,
      reconciliationStatus: isOverpaidDeposit
        ? ReconciliationStatus.OVERPAID
        : ReconciliationStatus.MATCHED,
      message: isOverpaidDeposit
        ? `Nạp ${deposit.amount.toLocaleString("vi-VN")}đ thành công; phần dư ${excessAmount.toLocaleString("vi-VN")}đ đã được ghi nhận chờ đối soát`
        : "Nạp tiền vào ví thành công",
      depositCode,
    };
  }

  // 3. Order Code Extraction
  const orderCode = parseOrderCodeFromMemo(payload.content || "");
  if (!orderCode) {
    await prisma.paymentTransaction.create({
      data: {
        transactionId: payload.transactionId,
        amount: receivedAmount,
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
        amount: receivedAmount,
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

  // 4b. Check ALREADY PAID and CANCELLED FIRST so underpaid/overpaid checks NEVER revert status to PENDING!
  if (order.status === OrderStatus.PAID) {
    const reconNote = `Đơn đã thanh toán trước đó. Giao dịch nhận thêm: ${receivedAmount.toLocaleString("vi-VN")}đ.`;
    await prisma.paymentTransaction.create({
      data: {
        transactionId: payload.transactionId,
        amount: receivedAmount,
        bankCode: payload.bankCode || null,
        content: payload.content || null,
        rawPayload: payload.rawPayload ? JSON.stringify(payload.rawPayload) : null,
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

  if (order.status !== OrderStatus.PENDING && order.status !== OrderStatus.EXPIRED) {
    await prisma.paymentTransaction.create({
      data: {
        transactionId: payload.transactionId,
        amount: receivedAmount,
        bankCode: payload.bankCode || null,
        content: payload.content || null,
        rawPayload: payload.rawPayload ? JSON.stringify(payload.rawPayload) : null,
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

  // 5. Expiration Guard (late payment after payment window)
  const isExpired =
    order.status === OrderStatus.EXPIRED ||
    (order.status === OrderStatus.PENDING &&
      order.reconciliationStatus !== ReconciliationStatus.OVERPAID &&
      new Date() > order.expiresAt);

  if (isExpired) {
    const note = `Thanh toán sau khi hết hạn. Đã nhận: ${receivedAmount.toLocaleString("vi-VN")}đ. Chờ Chủ sở hữu đối soát và xử lý.`;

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
          amount: receivedAmount,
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

  // Compute cumulative prior payments so deltaVietQrUrl top-up transfers match cleanly
  const priorPaymentsAgg = await prisma.paymentTransaction.aggregate({
    where: {
      orderId: order.id,
      reconciliationStatus: {
        in: [ReconciliationStatus.UNDERPAID, ReconciliationStatus.MATCHED],
      },
    },
    _sum: { amount: true },
  });
  const priorPaidAmount = priorPaymentsAgg._sum.amount || 0;
  const cumulativeAmount = priorPaidAmount + receivedAmount;

  // 6. Underpaid Guard (cumulative)
  if (cumulativeAmount < order.totalAmount) {
    const diff = order.totalAmount - cumulativeAmount;
    const note =
      priorPaidAmount > 0
        ? `Chuyển thiếu ${diff.toLocaleString("vi-VN")}đ (Tổng đã nhận: ${cumulativeAmount.toLocaleString("vi-VN")}đ, Cần thanh toán: ${order.totalAmount.toLocaleString("vi-VN")}đ)`
        : `Chuyển thiếu ${diff.toLocaleString("vi-VN")}đ (Đã nhận: ${receivedAmount.toLocaleString("vi-VN")}đ, Cần thanh toán: ${order.totalAmount.toLocaleString("vi-VN")}đ)`;

    await prisma.$transaction(async (tx) => {
      await tx.paymentTransaction.create({
        data: {
          transactionId: payload.transactionId,
          amount: receivedAmount,
          bankCode: payload.bankCode || null,
          content: payload.content || null,
          rawPayload: payload.rawPayload ? JSON.stringify(payload.rawPayload) : null,
          orderId: order.id,
          reconciliationStatus: ReconciliationStatus.UNDERPAID,
          reconciliationNote: note,
        },
      });

      await tx.order.updateMany({
        where: { id: order.id, status: OrderStatus.PENDING },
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
      error: `Chuyển thiếu tiền (underpaid): nhận ${cumulativeAmount.toLocaleString("vi-VN")}đ, cần ${order.totalAmount.toLocaleString("vi-VN")}đ`,
    };
  }

  // 7. Overpaid Guard (Hold for Owner manual review, extend expiresAt so sweep doesn't expire it)
  if (cumulativeAmount > order.totalAmount) {
    const diff = cumulativeAmount - order.totalAmount;
    const note = `Chuyển thừa ${diff.toLocaleString("vi-VN")}đ (Đã nhận: ${cumulativeAmount.toLocaleString("vi-VN")}đ, Cần thanh toán: ${order.totalAmount.toLocaleString("vi-VN")}đ). Chờ Chủ sở hữu đối soát thủ công.`;

    await prisma.$transaction(async (tx) => {
      await tx.paymentTransaction.create({
        data: {
          transactionId: payload.transactionId,
          amount: receivedAmount,
          bankCode: payload.bankCode || null,
          content: payload.content || null,
          rawPayload: payload.rawPayload ? JSON.stringify(payload.rawPayload) : null,
          orderId: order.id,
          reconciliationStatus: ReconciliationStatus.OVERPAID,
          reconciliationNote: note,
        },
      });

      await tx.order.updateMany({
        where: { id: order.id, status: OrderStatus.PENDING },
        data: {
          reconciliationStatus: ReconciliationStatus.OVERPAID,
          reconciliationNote: note,
          expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        },
      });
    });

    return {
      success: false,
      orderCode: order.orderCode,
      status: OrderStatus.PENDING,
      reconciliationStatus: ReconciliationStatus.OVERPAID,
      error: `Chuyển thừa tiền (overpaid): nhận ${cumulativeAmount.toLocaleString("vi-VN")}đ, cần ${order.totalAmount.toLocaleString("vi-VN")}đ. Đơn hàng đang được giữ chờ Chủ sở hữu đối soát thủ công.`,
    };
  }

  // 8. Exact MATCHED State Transition for PENDING Orders (cumulativeAmount === order.totalAmount)
  const reconStatus = ReconciliationStatus.MATCHED;
  const reconNote =
    priorPaidAmount > 0
      ? `Khớp đủ tổng tiền qua nhiều lần chuyển (${cumulativeAmount.toLocaleString("vi-VN")}đ)`
      : "Khớp chính xác số tiền";

  const transitioned = await prisma.$transaction(
    async (tx) => {
      const updateResult = await tx.order.updateMany({
        where: { id: order.id, status: OrderStatus.PENDING },
        data: {
          status: OrderStatus.PAID,
          paidAt: new Date(),
          reconciliationStatus: reconStatus,
          reconciliationNote: reconNote,
        },
      });

      if (updateResult.count === 0) {
        // Order expired or paid concurrently right before commit — record for reconciliation
        await tx.paymentTransaction.create({
          data: {
            transactionId: payload.transactionId,
            amount: receivedAmount,
            bankCode: payload.bankCode || null,
            content: payload.content || null,
            rawPayload: payload.rawPayload ? JSON.stringify(payload.rawPayload) : null,
            orderId: order.id,
            reconciliationStatus: ReconciliationStatus.EXPIRED_PAYMENT,
            reconciliationNote: `Trạng thái đơn #${order.orderCode} đã thay đổi trước khi khớp giao dịch. Chờ đối soát.`,
          },
        });
        return false;
      }

      await tx.paymentTransaction.create({
        data: {
          transactionId: payload.transactionId,
          amount: receivedAmount,
          bankCode: payload.bankCode || null,
          content: payload.content || null,
          rawPayload: payload.rawPayload ? JSON.stringify(payload.rawPayload) : null,
          orderId: order.id,
          reconciliationStatus: reconStatus,
          reconciliationNote: reconNote,
        },
      });

      await tx.paymentIntent.updateMany({
        where: { orderId: order.id, status: PaymentIntentStatus.ACTIVE },
        data: { status: PaymentIntentStatus.PAID },
      });

      await commitReservedItemsToSold(order.id, tx);
      return true;
    },
    {
      maxWait: 5000,
      timeout: 10000,
    }
  );

  // NEVER run fulfillment or affiliate commission if this transaction didn't transition PENDING -> PAID
  if (!transitioned) {
    return {
      success: false,
      orderCode: order.orderCode,
      reconciliationStatus: ReconciliationStatus.EXPIRED_PAYMENT,
      error: "Order state changed concurrently; payment logged for manual reconciliation.",
    };
  }

  // Dispatch real-time Telegram notification to Admin
  notifyOrderPaid({
    orderCode: order.orderCode,
    totalAmount: order.totalAmount,
    customerEmail: order.customerEmail,
    items: order.orderItems.map((item) => ({
      title: item.product?.title || "Sản phẩm",
      quantity: item.quantity,
    })),
  }).catch((teleErr) =>
    console.error("[TelegramAssistant] Failed to dispatch order paid notification:", teleErr)
  );

  const hasCodexItems =
    Boolean(order.creditTopupOrder) ||
    order.orderItems.some((item) => isCodexProduct(item.product));

  const dropshipItems = order.orderItems.filter(
    (item) =>
      item.product?.fulfillmentType === FulfillmentType.API_DROPSHIP &&
      !isCodexProduct(item.product) &&
      !order.creditTopupOrder
  );

  let fulfillmentSucceeded = true;

  if (hasCodexItems) {
    try {
      const codexRes = await fulfillCodexCreditOrder(order.id);
      if (!codexRes.success) fulfillmentSucceeded = false;
    } catch (codexErr) {
      fulfillmentSucceeded = false;
      console.error(`Failed to automatically fulfill codex credit order ${order.id}:`, codexErr);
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
      try {
        const upRes = await fulfillOrderViaUpstream(order.id);
        if (!upRes.success) fulfillmentSucceeded = false;
      } catch (upstreamErr) {
        fulfillmentSucceeded = false;
        console.error(
          `Failed to automatically fulfill dropship order ${order.id} via upstream:`,
          upstreamErr
        );
      }
    } else if (!hasCodexItems) {
      await prisma.order.update({
        where: { id: order.id },
        data: { upstreamStatus: UpstreamStatus.COMPLETED },
      });
    }
  }

  // Handle Local Stock order without items (out of stock, awaiting manual key assignment)
  if (dropshipItems.length === 0 && !hasCodexItems) {
    try {
      const refreshedOrder = await prisma.order.findUnique({
        where: { id: order.id },
        include: {
          deliveredItems: true,
          orderItems: { include: { product: true } },
        },
      });

      if (refreshedOrder && refreshedOrder.deliveredItems.length === 0) {
        fulfillmentSucceeded = false;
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

  // Only credit affiliate commission after fulfillment succeeds (blocks commission farming on failed orders!)
  if (fulfillmentSucceeded) {
    try {
      await processAffiliateCommission(order.id);
    } catch (commErr) {
      console.error(`[Affiliate Commission Error]: Order ${order.id}:`, commErr);
    }
  }

  // Proactively push instant auto-delivery to Facebook Messenger if originated in Messenger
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
