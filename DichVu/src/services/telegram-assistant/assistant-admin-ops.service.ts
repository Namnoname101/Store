import {
  prisma,
  AuditAction,
  CouponType,
  FulfillmentType,
  ItemStatus,
  OrderStatus,
  PaymentIntentStatus,
  ReconciliationStatus,
  SyncSnapshotStatus,
  UpstreamStatus,
  WalletTransactionType,
  WithdrawalStatus,
} from "@/lib/prisma";
import { adjustUserBalance, listAdminUsers } from "@/services/admin-users.service";
import {
  getPendingReconciliations,
  resolveReconciliation,
} from "@/services/admin-reconciliation.service";
import { refundOrderToWallet } from "@/services/order-refund.service";
import { commitReservedItemsToSold, reserveItemsForOrder } from "@/services/inventory.service";
import { fulfillOrderViaUpstream } from "@/services/upstream-fulfillment.service";
import { processAffiliateCommission } from "@/services/affiliate.service";
import { isCodexProduct, retryCodexCreditOrder } from "@/services/codex-fulfillment.service";
import { pushMessengerOrderAutoDelivery } from "@/services/facebook-messenger/fb-auto-deliver.service";
import { ModelApiService } from "@/services/modelapi/modelapi.service";
import { LocketAutoService, SaveConfigData } from "@/services/locket-auto/locket-auto.service";
import { LocketAutoWorker } from "@/services/locket-auto/locket-auto.worker";
import { LocketPartnerClient } from "@/services/locket-auto/locket-partner.client";
import { stripVietnameseAccents } from "./multi-supplier-catalog.service";

function escapeHtml(str: unknown): string {
  if (str === null || str === undefined) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatVnd(n: number): string {
  return `${Math.round(Number(n) || 0).toLocaleString("vi-VN")}đ`;
}

const BACK_MENU_KB = {
  inline_keyboard: [[{ text: "🔙 Về Menu", callback_data: "cmd:main_menu" }]],
};

export async function findProductFlexibleShared(slugOrTitleOrId: string) {
  const q = (slugOrTitleOrId || "").trim();
  if (!q) return null;

  const direct = await prisma.product.findFirst({
    where: { OR: [{ id: q }, { slug: q.toLowerCase() }] },
    include: {
      category: true,
      supplierMapping: { include: { supplier: true } },
      _count: { select: { orderItems: true } },
    },
  });
  if (direct) return direct;

  const contains = await prisma.product.findFirst({
    where: { title: { contains: q } },
    include: {
      category: true,
      supplierMapping: { include: { supplier: true } },
      _count: { select: { orderItems: true } },
    },
    orderBy: [{ isActive: "desc" }, { createdAt: "desc" }],
  });
  if (contains) return contains;

  const all = await prisma.product.findMany({
    include: {
      category: true,
      supplierMapping: { include: { supplier: true } },
      _count: { select: { orderItems: true } },
    },
    orderBy: [{ isActive: "desc" }, { createdAt: "desc" }],
    take: 250,
  });
  const tokens = stripVietnameseAccents(q).toLowerCase().split(/\s+/).filter(Boolean);
  return (
    all.find((p) => {
      const hay = stripVietnameseAccents(`${p.title} ${p.slug}`).toLowerCase();
      return tokens.every((t) => hay.includes(t));
    }) || null
  );
}

// ============================================================================
// 1. CTV & WITHDRAWALS
// ============================================================================

export async function listWithdrawalsAction(params: {
  status?: "PENDING" | "APPROVED" | "REJECTED" | "ALL";
  limit?: number;
}) {
  const statusFilter = (params.status || "PENDING").toUpperCase();
  const limit = Math.min(Math.max(1, params.limit || 10), 20);

  const where: any = {};
  if (statusFilter !== "ALL") {
    where.status = statusFilter;
  }

  const withdrawals = await prisma.withdrawalRequest.findMany({
    where,
    include: {
      user: {
        select: {
          id: true,
          username: true,
          email: true,
          affiliateCode: true,
          balance: true,
        },
      },
    },
    orderBy: { createdAt: "desc" },
    take: limit,
  });

  if (withdrawals.length === 0) {
    return {
      success: true,
      withdrawals: [],
      text: `💸 Không có yêu cầu rút tiền CTV nào ở trạng thái <b>${escapeHtml(statusFilter)}</b>.`,
      keyboard: {
        inline_keyboard: [
          [
            { text: "📜 Xem tất cả lịch sử rút", callback_data: "cmd:withdrawals_all" },
            { text: "👥 Danh sách CTV", callback_data: "cmd:affiliates" },
          ],
          [{ text: "🔙 Về Menu", callback_data: "cmd:main_menu" }],
        ],
      },
    };
  }

  const lines = withdrawals.map((w) => {
    const ctvLabel =
      w.user?.affiliateCode || w.user?.username || w.user?.email || w.userId;
    const badge =
      w.status === "PENDING" ? "⏳" : w.status === "APPROVED" ? "✅" : "❌";
    return (
      `${badge} <code>${escapeHtml(w.withdrawalCode)}</code> — <b>${formatVnd(w.amount)}</b> (${escapeHtml(w.status)})\n` +
      `   👤 CTV: <b>${escapeHtml(ctvLabel)}</b>\n` +
      `   🏦 <b>${escapeHtml(w.bankName)}</b> · <code>${escapeHtml(w.accountNumber)}</code> · <b>${escapeHtml(w.accountName)}</b>`
    );
  });

  const pendingItems = withdrawals.filter((w) => w.status === "PENDING").slice(0, 5);
  const buttons: Array<Array<{ text: string; callback_data: string }>> = [];
  for (const w of pendingItems) {
    buttons.push([
      { text: `💳 QR ${w.withdrawalCode}`, callback_data: `wth_qr:${w.withdrawalCode}` },
      { text: `✅ Duyệt ${w.withdrawalCode}`, callback_data: `wth_ok:${w.withdrawalCode}` },
      { text: `❌ Từ chối`, callback_data: `wth_no:${w.withdrawalCode}` },
    ]);
  }
  buttons.push([
    { text: "👥 Top CTV", callback_data: "cmd:affiliates" },
    { text: "🔙 Về Menu", callback_data: "cmd:main_menu" },
  ]);

  return {
    success: true,
    withdrawals,
    text:
      `💸 <b>YÊU CẦU RÚT TIỀN CTV (${escapeHtml(statusFilter)} · ${withdrawals.length}):</b>\n\n` +
      lines.join("\n\n"),
    keyboard: { inline_keyboard: buttons },
  };
}

export async function resolveWithdrawalAction(params: {
  withdrawal_code: string;
  decision: "APPROVE" | "REJECT";
  note?: string;
}) {
  const code = String(params.withdrawal_code || "").trim();
  if (!code) {
    throw new Error("Thiếu mã yêu cầu rút tiền (vd: WTH123456).");
  }
  const decision = String(params.decision || "").toUpperCase();
  if (decision !== "APPROVE" && decision !== "REJECT") {
    throw new Error("decision chỉ nhận APPROVE hoặc REJECT.");
  }

  const withdrawal = await prisma.withdrawalRequest.findFirst({
    where: {
      OR: [{ withdrawalCode: code.toUpperCase() }, { id: code }],
    },
    include: { user: true },
  });

  if (!withdrawal) {
    throw new Error(`Không tìm thấy yêu cầu rút tiền "${code}".`);
  }

  if (withdrawal.status !== WithdrawalStatus.PENDING) {
    throw new Error(
      `Yêu cầu ${withdrawal.withdrawalCode} đã được xử lý trước đó (${withdrawal.status}).`
    );
  }

  const adminNote = params.note?.trim() || null;

  if (decision === "APPROVE") {
    const updated = await prisma.withdrawalRequest.update({
      where: { id: withdrawal.id },
      data: {
        status: WithdrawalStatus.APPROVED,
        adminNote: adminNote || "Đã chuyển khoản thành công (duyệt qua Telegram)",
        paidAt: new Date(),
      },
    });

    return {
      success: true,
      withdrawal: updated,
      text:
        `✅ <b>ĐÃ DUYỆT RÚT TIỀN CTV!</b>\n\n` +
        `• Mã rút: <code>${escapeHtml(withdrawal.withdrawalCode)}</code>\n` +
        `• Số tiền: <b>${formatVnd(withdrawal.amount)}</b>\n` +
        `• Nhận: <b>${escapeHtml(withdrawal.bankName)}</b> · <code>${escapeHtml(withdrawal.accountNumber)}</code> (${escapeHtml(withdrawal.accountName)})`,
      keyboard: BACK_MENU_KB,
    };
  }

  const updated = await prisma.$transaction(async (tx) => {
    const user = await tx.user.update({
      where: { id: withdrawal.userId },
      data: { balance: { increment: withdrawal.amount } },
    });

    await tx.walletTransaction.create({
      data: {
        userId: withdrawal.userId,
        type: WalletTransactionType.REFUND,
        amount: withdrawal.amount,
        balanceBefore: user.balance - withdrawal.amount,
        balanceAfter: user.balance,
        referenceId: withdrawal.withdrawalCode,
        description: `Hoàn tiền yêu cầu rút bị từ chối (${withdrawal.withdrawalCode}): ${adminNote || "Từ chối bởi Admin"}`,
      },
    });

    return tx.withdrawalRequest.update({
      where: { id: withdrawal.id },
      data: {
        status: WithdrawalStatus.REJECTED,
        adminNote: adminNote || "Từ chối bởi Admin qua Telegram",
      },
    });
  });

  return {
    success: true,
    withdrawal: updated,
    text:
      `❌ <b>ĐÃ TỪ CHỐI &amp; HOÀN VÍ CTV!</b>\n\n` +
      `• Mã rút: <code>${escapeHtml(withdrawal.withdrawalCode)}</code>\n` +
      `• Đã hoàn lại ví CTV: <b>+${formatVnd(withdrawal.amount)}</b>\n` +
      `• Ghi chú: <i>${escapeHtml(adminNote || "Từ chối bởi Admin")}</i>`,
    keyboard: BACK_MENU_KB,
  };
}

export async function listAffiliatesAction(params: { search?: string; limit?: number }) {
  const q = (params.search || "").trim();
  const limit = Math.min(Math.max(1, params.limit || 10), 20);

  const where: any = { isAffiliate: true };
  if (q) {
    where.OR = [
      { affiliateCode: { contains: q.toUpperCase() } },
      { username: { contains: q } },
      { email: { contains: q } },
    ];
  }

  const [affiliates, pendingWthCount] = await Promise.all([
    prisma.user.findMany({
      where,
      orderBy: { totalCommission: "desc" },
      take: limit,
    }),
    prisma.withdrawalRequest.count({ where: { status: WithdrawalStatus.PENDING } }),
  ]);

  if (affiliates.length === 0) {
    return {
      success: true,
      affiliates: [],
      text: `👥 Chưa có CTV nào${q ? ` khớp "${escapeHtml(q)}"` : ""}.`,
      keyboard: BACK_MENU_KB,
    };
  }

  const lines = affiliates.map(
    (a, idx) =>
      `<b>${idx + 1}. ${escapeHtml(a.affiliateCode || a.username || a.email || "CTV")}</b> (${escapeHtml(a.affiliateTier)})\n` +
      `   Đơn GT: <b>${a.totalAffOrders}</b> | Tổng HH: <b>${formatVnd(a.totalCommission)}</b> | Ví hiện tại: <b>${formatVnd(a.balance)}</b>`
  );

  return {
    success: true,
    affiliates,
    text:
      `👥 <b>DANH SÁCH CỘNG TÁC VIÊN (${affiliates.length}):</b>\n` +
      `<i>(Yêu cầu rút tiền đang chờ duyệt: <b>${pendingWthCount}</b>)</i>\n\n` +
      lines.join("\n\n"),
    keyboard: {
      inline_keyboard: [
        [{ text: `💸 Lệnh rút chờ duyệt (${pendingWthCount})`, callback_data: "cmd:withdrawals_pending" }],
        [{ text: "🔙 Về Menu", callback_data: "cmd:main_menu" }],
      ],
    },
  };
}

// ============================================================================
// 2. USERS & CUSTOMER WALLETS
// ============================================================================

export async function searchUsersAction(params: { search?: string; limit?: number }) {
  const res = await listAdminUsers({ search: params.search });
  const limit = Math.min(Math.max(1, params.limit || 10), 15);
  const shown = res.users.slice(0, limit);

  if (shown.length === 0) {
    return {
      success: true,
      users: [],
      stats: res.stats,
      text: `👤 Không tìm thấy thành viên nào khớp "${escapeHtml(params.search || "")}".`,
      keyboard: BACK_MENU_KB,
    };
  }

  const lines = shown.map(
    (u) =>
      `• <b>${escapeHtml(u.username || u.email || u.id.slice(0, 8))}</b>` +
      (u.email && u.username ? ` (<code>${escapeHtml(u.email)}</code>)` : "") +
      `\n  Ví: <b>${formatVnd(u.balance)}</b> | Đã nạp: <b>${formatVnd(u.totalDeposited)}</b> | Đơn: <b>${u.orderCount}</b>`
  );

  return {
    success: true,
    users: shown,
    stats: res.stats,
    text:
      `👤 <b>THÀNH VIÊN HỆ THỐNG</b> (Tổng: <b>${res.stats.totalUsers}</b> user · Tổng số dư ví: <b>${formatVnd(res.stats.totalBalance)}</b>)\n\n` +
      lines.join("\n\n") +
      `\n\n<i>💡 Nhắn: "cộng ví [username/email] 50k lý do khuyến mãi" để cộng/trừ ví.</i>`,
    keyboard: BACK_MENU_KB,
  };
}

export async function adjustUserBalanceAction(params: {
  user_query: string;
  amount: number;
  reason?: string;
  note?: string;
}) {
  const q = String(params.user_query || "").trim();
  if (!q) {
    throw new Error("Vui lòng cung cấp username, email hoặc ID người dùng.");
  }
  const amount = Number(params.amount);
  if (!Number.isFinite(amount) || Math.floor(amount) === 0) {
    throw new Error("Số tiền cộng/trừ ví phải khác 0 (dương để cộng, âm để trừ).");
  }

  let targetUser = await prisma.user.findFirst({
    where: {
      OR: [{ id: q }, { username: q }, { email: q }, { affiliateCode: q.toUpperCase() }],
    },
  });

  if (!targetUser) {
    const candidates = await prisma.user.findMany({
      where: {
        OR: [{ username: { contains: q } }, { email: { contains: q } }],
      },
      take: 3,
    });
    if (candidates.length === 1) {
      targetUser = candidates[0];
    } else if (candidates.length > 1) {
      throw new Error(
        `Có nhiều tài khoản khớp "${q}" (${candidates.map((c) => c.username || c.email).join(", ")}). Vui lòng nhập chính xác username hoặc email.`
      );
    }
  }

  if (!targetUser) {
    throw new Error(`Không tìm thấy thành viên "${q}".`);
  }

  const reason = params.reason?.trim() || "Điều chỉnh số dư ví từ Telegram Admin";
  const result = await adjustUserBalance({
    userId: targetUser.id,
    amount: Math.floor(amount),
    reason,
    adminNote: params.note,
  });

  const sign = amount > 0 ? "+" : "";
  return {
    success: true,
    user: result.user,
    text:
      `💳 <b>ĐÃ ĐIỀU CHỈNH SỐ DƯ VÍ THÀNH VIÊN!</b>\n\n` +
      `• Tài khoản: <b>${escapeHtml(result.user.username || result.user.email || result.user.id)}</b>\n` +
      `• Biến động: <b>${sign}${formatVnd(amount)}</b>\n` +
      `• Số dư mới: <b>${formatVnd(result.user.balance)}</b>\n` +
      `• Lý do: <i>${escapeHtml(reason)}</i>`,
    keyboard: BACK_MENU_KB,
  };
}

// ============================================================================
// 3. ADVANCED ORDER & RECONCILIATION ACTIONS
// ============================================================================

export async function manualConfirmOrderAction(params: {
  order_code: string;
  note?: string;
}) {
  const cleanCode = String(params.order_code || "").trim().toUpperCase();
  if (!cleanCode) {
    throw new Error("Thiếu mã đơn hàng ORD... cần duyệt thanh toán.");
  }

  const order = await prisma.order.findFirst({
    where: { OR: [{ orderCode: cleanCode }, { id: String(params.order_code).trim() }] },
    include: { orderItems: { include: { product: true } } },
  });

  if (!order) {
    throw new Error(`Không tìm thấy đơn hàng "${params.order_code}".`);
  }
  if (order.status === OrderStatus.PAID) {
    throw new Error(`Đơn ${order.orderCode} đã ở trạng thái PAID trước đó.`);
  }

  const note = params.note?.trim() || "Duyệt thanh toán thủ công qua Telegram Admin";

  const claimed = await prisma.$transaction(async (db) => {
    const claim = await db.order.updateMany({
      where: { id: order.id, status: { not: OrderStatus.PAID } },
      data: {
        status: OrderStatus.PAID,
        paidAt: new Date(),
        reconciliationStatus: ReconciliationStatus.MANUAL_RESOLVED,
        reconciliationNote: note,
        reconciledAt: new Date(),
        reconciledBy: "TELEGRAM_ADMIN",
      },
    });

    await db.paymentIntent.updateMany({
      where: { orderId: order.id, status: PaymentIntentStatus.ACTIVE },
      data: { status: PaymentIntentStatus.PAID },
    });

    await db.paymentTransaction.create({
      data: {
        orderId: order.id,
        transactionId: `MANUAL_${order.orderCode}_${Date.now().toString().slice(-6)}`,
        amount: order.totalAmount,
        bankCode: "MANUAL_CONFIRM",
        content: `Duyệt đơn thủ công Telegram: ${order.orderCode}`,
        reconciliationStatus: ReconciliationStatus.MANUAL_RESOLVED,
        reconciliationNote: note,
        resolvedAt: new Date(),
        resolvedBy: "TELEGRAM_ADMIN",
      },
    });

    for (const item of order.orderItems) {
      if (item.product.fulfillmentType === FulfillmentType.LOCAL_STOCK) {
        const reservedCount = await db.productItem.count({
          where: { orderId: order.id, status: ItemStatus.RESERVED },
        });
        if (reservedCount < item.quantity) {
          const need = item.quantity - reservedCount;
          try {
            await reserveItemsForOrder(item.productId, need, order.id, 60, db);
          } catch {
            // Continue committing whatever is available
          }
        }
      }
    }

    await commitReservedItemsToSold(order.id, db);

    if (claim.count === 0) return false;
    await db.auditLog.create({
      data: {
        action: AuditAction.RECONCILE_MATCH,
        entityType: "ORDER",
        entityId: order.id,
        performedBy: "TELEGRAM_ADMIN",
        details: JSON.stringify({ orderCode: order.orderCode, amount: order.totalAmount, note }),
      },
    });
    return true;
  });
  if (!claimed) {
    throw new Error(`Đơn ${order.orderCode} đã được xác nhận bởi tiến trình khác.`);
  }

  await processAffiliateCommission(order.id).catch(() => {});

  let fulfillNote = "Đã xuất kho nội bộ.";
  const hasCodex = order.orderItems.some((i) => isCodexProduct(i.product));
  const needsUpstream = order.orderItems.some(
    (i) => i.product?.fulfillmentType === FulfillmentType.API_DROPSHIP && !isCodexProduct(i.product)
  );
  if (hasCodex) {
    await retryCodexCreditOrder(order.id, "OWNER").catch(() => {});
  }
  if (needsUpstream) {
    const fRes = await fulfillOrderViaUpstream(order.id);
    fulfillNote = fRes.success
      ? `Đã cấp phát tự động (${fRes.status}${fRes.upstreamOrderId ? ` · #${fRes.upstreamOrderId}` : ""}).`
      : `Cấp phát upstream: ${fRes.status} — ${fRes.error || "cần kiểm tra"}.`;
  }
  await pushMessengerOrderAutoDelivery(order.orderCode).catch(() => {});

  return {
    success: true,
    orderCode: order.orderCode,
    text:
      `✅ <b>ĐÃ XÁC NHẬN THANH TOÁN &amp; CẤP PHÁT!</b>\n\n` +
      `• Mã đơn: <code>${escapeHtml(order.orderCode)}</code> (${formatVnd(order.totalAmount)})\n` +
      `• Kết quả giao hàng: <i>${escapeHtml(fulfillNote)}</i>`,
    keyboard: BACK_MENU_KB,
  };
}

export async function refundOrderToWalletAction(params: {
  order_code: string;
  reason?: string;
}) {
  const code = String(params.order_code || "").trim();
  if (!code) {
    throw new Error("Thiếu mã đơn hàng ORD... cần hoàn tiền về ví.");
  }

  const res = await refundOrderToWallet({
    orderIdOrCode: code.toUpperCase().startsWith("ORD") ? code.toUpperCase() : code,
    reason: params.reason?.trim() || "Hoàn tiền đơn hàng về ví từ Telegram Admin",
    performedBy: "TELEGRAM_ADMIN",
  });

  return {
    success: true,
    refund: res,
    text:
      `💸 <b>ĐÃ HOÀN TIỀN ĐƠN HÀNG VỀ VÍ KHÁCH!</b>\n\n` +
      `• Mã đơn: <code>${escapeHtml(res.orderCode)}</code>\n` +
      `• Số tiền hoàn: <b>+${formatVnd(res.refundedAmount)}</b>\n` +
      `• Ví khách sau hoàn: <b>${formatVnd(res.balanceAfter)}</b>`,
    keyboard: BACK_MENU_KB,
  };
}

export async function listReconciliationsAction(params: { limit?: number }) {
  const { transactions, stats } = await getPendingReconciliations();
  const limit = Math.min(Math.max(1, params.limit || 8), 15);
  const shown = transactions.slice(0, limit);

  if (shown.length === 0) {
    return {
      success: true,
      transactions: [],
      stats,
      text: `🧾 <b>ĐỐI SOÁT NGÂN HÀNG:</b> Tuyệt vời, hiện có <b>0</b> giao dịch lệch/treo cần xử lý!`,
      keyboard: BACK_MENU_KB,
    };
  }

  const lines = shown.map((t) => {
    const ordTag = t.order ? `Đơn <code>${t.order.orderCode}</code> (${formatVnd(t.order.totalAmount)})` : "Chưa khớp đơn";
    return (
      `• <b>${escapeHtml(t.reconciliationStatus)}</b> | GD <code>${escapeHtml(t.transactionId)}</code>\n` +
      `  Số tiền nhận: <b>${formatVnd(t.amount)}</b> | ${ordTag}\n` +
      `  ND: <i>${escapeHtml((t.content || "").slice(0, 70))}</i>`
    );
  });

  const buttons: Array<Array<{ text: string; callback_data: string }>> = [];
  for (const t of shown.slice(0, 4)) {
    const row: Array<{ text: string; callback_data: string }> = [];
    if (t.order) {
      row.push({
        text: `✅ Khớp & Giao ${t.order.orderCode}`,
        callback_data: `rec_ok:${t.id}`,
      });
    }
    row.push({
      text: `🗑️ Bỏ qua ${t.transactionId.slice(-6)}`,
      callback_data: `rec_skip:${t.id}`,
    });
    buttons.push(row);
  }
  buttons.push([{ text: "🔙 Về Menu", callback_data: "cmd:main_menu" }]);

  return {
    success: true,
    transactions: shown,
    stats,
    text:
      `🧾 <b>GIAO DỊCH CẦN ĐỐI SOÁT (${stats.totalPending}):</b>\n` +
      `<i>(Thiếu: ${stats.underpaidCount} · Dư: ${stats.overpaidCount} · Quá hạn: ${stats.expiredPaymentCount} · Chưa khớp: ${stats.unmatchedCount})</i>\n\n` +
      lines.join("\n\n"),
    keyboard: { inline_keyboard: buttons },
  };
}

export async function resolveReconciliationAction(params: {
  transaction_id: string;
  resolution: "MATCH_AND_FULFILL" | "MARK_REFUNDED" | "DISMISS";
  order_code?: string;
  note?: string;
}) {
  const rawId = String(params.transaction_id || "").trim();
  if (!rawId) {
    throw new Error("Thiếu mã giao dịch cần đối soát.");
  }

  const tx = await prisma.paymentTransaction.findFirst({
    where: { OR: [{ id: rawId }, { transactionId: rawId }] },
  });
  if (!tx) {
    throw new Error(`Không tìm thấy giao dịch "${rawId}".`);
  }

  const res = await resolveReconciliation(tx.id, params.resolution, {
    orderCode: params.order_code,
    note: params.note || "Xử lý đối soát từ Telegram Admin",
    performedBy: "TELEGRAM_ADMIN",
  });

  return {
    success: true,
    result: res,
    text:
      `✅ <b>ĐÃ XỬ LÝ ĐỐI SOÁT GIAO DỊCH!</b>\n` +
      `• Giao dịch: <code>${escapeHtml(tx.transactionId)}</code> (${formatVnd(tx.amount)})\n` +
      `• Thao tác: <b>${escapeHtml(params.resolution)}</b>`,
    keyboard: BACK_MENU_KB,
  };
}

// ============================================================================
// 4. COUPONS / DISCOUNT CODES
// ============================================================================

export async function listCouponsAction(params: {
  include_affiliate?: boolean;
  only_active?: boolean;
  limit?: number;
}) {
  const limit = Math.min(Math.max(1, params.limit || 12), 25);
  const where: any = {};
  if (!params.include_affiliate) {
    where.affiliateUserId = null;
  }
  if (params.only_active) {
    where.isActive = true;
  }

  const coupons = await prisma.coupon.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: limit,
  });

  if (coupons.length === 0) {
    return {
      success: true,
      coupons: [],
      text: `🎟️ Chưa có mã giảm giá khuyến mãi nào.\n<i>💡 Nhắn: "tạo mã SALE10 giảm 10% tối đa 50k giới hạn 100 lượt" để tạo ngay!</i>`,
      keyboard: BACK_MENU_KB,
    };
  }

  const lines = coupons.map((c) => {
    const valStr = c.type === CouponType.PERCENT ? `${c.value}%` : formatVnd(c.value);
    const limitStr = c.usageLimit ? `${c.usedCount}/${c.usageLimit}` : `${c.usedCount}/∞`;
    return (
      `${c.isActive ? "🟢" : "🔴"} <code>${escapeHtml(c.code)}</code> — Giảm <b>${valStr}</b>` +
      (c.maxDiscount ? ` (tối đa ${formatVnd(c.maxDiscount)})` : "") +
      ` | Lượt dùng: <b>${limitStr}</b>` +
      (c.minOrderValue > 0 ? ` | Đơn tối thiểu ${formatVnd(c.minOrderValue)}` : "")
    );
  });

  const buttons = coupons.slice(0, 5).map((c) => [
    {
      text: `${c.isActive ? "🔴 Tắt" : "🟢 Bật"} ${c.code}`,
      callback_data: `cpn_tog:${c.code}:${c.isActive ? "off" : "on"}`,
    },
  ]);
  buttons.push([{ text: "🔙 Về Menu", callback_data: "cmd:main_menu" }]);

  return {
    success: true,
    coupons,
    text: `🎟️ <b>DANH SÁCH MÃ GIẢM GIÁ (${coupons.length}):</b>\n\n` + lines.join("\n\n"),
    keyboard: { inline_keyboard: buttons },
  };
}

export async function createCouponAction(params: {
  code: string;
  type?: "PERCENT" | "FIXED";
  value: number;
  min_order_value?: number;
  max_discount?: number;
  usage_limit?: number;
  expires_days?: number;
}) {
  const normalizedCode = String(params.code || "").trim().toUpperCase().replace(/\s+/g, "");
  if (!normalizedCode) {
    throw new Error("Vui lòng nhập mã code giảm giá (vd: SALE10).");
  }
  const val = Math.floor(Number(params.value) || 0);
  if (val <= 0) {
    throw new Error("Giá trị giảm phải lớn hơn 0.");
  }

  const couponType =
    String(params.type || (val <= 100 ? "PERCENT" : "FIXED")).toUpperCase() === "PERCENT"
      ? CouponType.PERCENT
      : CouponType.FIXED;

  if (couponType === CouponType.PERCENT && val > 100) {
    throw new Error("Mức giảm phần trăm không được vượt quá 100%.");
  }

  const existing = await prisma.coupon.findUnique({ where: { code: normalizedCode } });
  if (existing) {
    throw new Error(`Mã giảm giá "${normalizedCode}" đã tồn tại.`);
  }

  const expiresAt =
    params.expires_days && Number(params.expires_days) > 0
      ? new Date(Date.now() + Number(params.expires_days) * 86400 * 1000)
      : null;

  const created = await prisma.coupon.create({
    data: {
      code: normalizedCode,
      type: couponType,
      value: val,
      minOrderValue:
        params.min_order_value && Number(params.min_order_value) > 0
          ? Math.floor(Number(params.min_order_value))
          : 0,
      maxDiscount:
        params.max_discount && Number(params.max_discount) > 0
          ? Math.floor(Number(params.max_discount))
          : null,
      usageLimit:
        params.usage_limit && Number(params.usage_limit) > 0
          ? Math.floor(Number(params.usage_limit))
          : null,
      expiresAt,
      isActive: true,
    },
  });

  return {
    success: true,
    coupon: created,
    text:
      `🎟️ <b>ĐÃ TẠO MÃ GIẢM GIÁ MỚI!</b>\n\n` +
      `• Mã: <code>${escapeHtml(created.code)}</code>\n` +
      `• Mức giảm: <b>${created.type === CouponType.PERCENT ? `${created.value}%` : formatVnd(created.value)}</b>` +
      (created.maxDiscount ? ` (tối đa ${formatVnd(created.maxDiscount)})` : "") +
      `\n• Đơn tối thiểu: <b>${formatVnd(created.minOrderValue)}</b> | Giới hạn: <b>${created.usageLimit ?? "Không giới hạn"}</b>`,
    keyboard: BACK_MENU_KB,
  };
}

export async function manageCouponAction(params: {
  code: string;
  operation: "ENABLE" | "DISABLE" | "DELETE";
  usage_limit?: number;
}) {
  const raw = String(params.code || "").trim();
  const coupon = await prisma.coupon.findFirst({
    where: { OR: [{ code: raw.toUpperCase() }, { id: raw }] },
    include: { _count: { select: { orders: true } } },
  });
  if (!coupon) {
    throw new Error(`Không tìm thấy mã giảm giá "${raw}".`);
  }

  const op = String(params.operation || "").toUpperCase();
  if (op === "DELETE") {
    if (coupon._count.orders > 0) {
      const deactivated = await prisma.coupon.update({
        where: { id: coupon.id },
        data: { isActive: false },
      });
      return {
        success: true,
        coupon: deactivated,
        text: `🔴 Mã <code>${escapeHtml(coupon.code)}</code> đã có ${coupon._count.orders} đơn sử dụng nên được chuyển sang <b>Tạm tắt</b> để bảo toàn lịch sử.`,
        keyboard: BACK_MENU_KB,
      };
    }
    await prisma.coupon.delete({ where: { id: coupon.id } });
    return {
      success: true,
      text: `🗑️ Đã xóa mã giảm giá <code>${escapeHtml(coupon.code)}</code>.`,
      keyboard: BACK_MENU_KB,
    };
  }

  const isActive = op === "ENABLE";
  const updated = await prisma.coupon.update({
    where: { id: coupon.id },
    data: {
      isActive,
      ...(params.usage_limit !== undefined ? { usageLimit: params.usage_limit } : {}),
    },
  });

  return {
    success: true,
    coupon: updated,
    text: `✅ Đã ${updated.isActive ? "🟢 BẬT" : "🔴 TẮT"} mã giảm giá <code>${escapeHtml(updated.code)}</code>.`,
    keyboard: BACK_MENU_KB,
  };
}

// ============================================================================
// 5. ADVANCED PRODUCT (DELETE / SPLIT-ORDER / FAILOVER) & SUPPLIER CRUD
// ============================================================================

export async function deleteProductAction(params: { product_query: string }) {
  const prod = await findProductFlexibleShared(params.product_query);
  if (!prod) {
    throw new Error(`Không tìm thấy sản phẩm "${params.product_query}".`);
  }

  if (prod._count.orderItems > 0) {
    const soft = await prisma.product.update({
      where: { id: prod.id },
      data: { isActive: false },
    });
    return {
      success: true,
      softDeleted: true,
      product: soft,
      text: `🔴 Sản phẩm <b>${escapeHtml(prod.title)}</b> đã có ${prod._count.orderItems} đơn lịch sử nên được chuyển sang <b>Tạm ẩn (Inactive)</b> để giữ toàn vẹn dữ liệu đơn.`,
      keyboard: BACK_MENU_KB,
    };
  }

  await prisma.$transaction([
    prisma.supplierProductMapping.deleteMany({ where: { productId: prod.id } }),
    prisma.productItem.deleteMany({ where: { productId: prod.id } }),
    prisma.product.delete({ where: { id: prod.id } }),
  ]);

  return {
    success: true,
    softDeleted: false,
    text: `🗑️ Đã xóa hoàn toàn sản phẩm <b>${escapeHtml(prod.title)}</b> (<code>${escapeHtml(prod.slug)}</code>) khỏi hệ thống.`,
    keyboard: BACK_MENU_KB,
  };
}

export async function configureProductAdvancedAction(params: {
  product_query: string;
  split_enabled?: boolean;
  split_chunk_size?: number;
  split_min_chunk?: number;
  split_max_chunk?: number;
  split_max_chunks?: number;
  price_lock?: boolean;
  auto_sync?: boolean;
  add_alt_supplier_code?: string;
  add_alt_product_code?: string;
  add_alt_price?: number;
  clear_alt_suppliers?: boolean;
}) {
  const prod = await findProductFlexibleShared(params.product_query);
  if (!prod) {
    throw new Error(`Không tìm thấy sản phẩm "${params.product_query}".`);
  }
  if (!prod.supplierMapping) {
    throw new Error(`Sản phẩm "${prod.title}" đang là kho Local chưa gắn mapping NCC.`);
  }

  let conf: Record<string, any> = {};
  try {
    conf = prod.supplierMapping.customConfig
      ? JSON.parse(prod.supplierMapping.customConfig)
      : {};
  } catch {}

  const summaryNotes: string[] = [];

  if (params.split_enabled !== undefined || params.split_chunk_size !== undefined) {
    const enabled = params.split_enabled !== undefined ? Boolean(params.split_enabled) : true;
    if (!enabled) {
      conf.splitOrder = { enabled: false, chunkSize: conf.splitOrder?.chunkSize || 10 };
      summaryNotes.push("Tắt chia nhỏ đơn (đặt 1 đơn gộp)");
    } else {
      const chunkSize = Math.max(
        1,
        Math.floor(Number(params.split_chunk_size || conf.splitOrder?.chunkSize || 10))
      );
      conf.splitOrder = {
        enabled: true,
        chunkSize,
        minChunk: Math.max(1, Math.floor(Number(params.split_min_chunk ?? conf.splitOrder?.minChunk ?? 5))),
        maxChunk: Math.max(chunkSize, Math.floor(Number(params.split_max_chunk ?? conf.splitOrder?.maxChunk ?? 500))),
        maxChunks: Math.max(1, Math.floor(Number(params.split_max_chunks ?? conf.splitOrder?.maxChunks ?? 100))),
        delayMs: conf.splitOrder?.delayMs ?? 120,
      };
      summaryNotes.push(`Bật chia nhỏ đơn: mỗi đơn con ${chunkSize} lượt (min ${conf.splitOrder.minChunk}, max ${conf.splitOrder.maxChunk})`);
    }
  }

  if (params.price_lock !== undefined) {
    conf.priceLock = Boolean(params.price_lock);
    summaryNotes.push(`Khóa giá bán (priceLock): ${conf.priceLock ? "BẬT" : "TẮT"}`);
  }

  if (params.clear_alt_suppliers) {
    conf.alternativeSuppliers = [];
    summaryNotes.push("Đã xóa toàn bộ nguồn dự phòng (failover)");
  }

  if (params.add_alt_supplier_code && params.add_alt_product_code) {
    const altSup = await prisma.supplier.findFirst({
      where: {
        OR: [
          { code: params.add_alt_supplier_code.trim().toUpperCase() },
          { name: { contains: params.add_alt_supplier_code.trim() } },
        ],
      },
    });
    if (!altSup) {
      throw new Error(`Không tìm thấy NCC dự phòng "${params.add_alt_supplier_code}".`);
    }
    const alts: any[] = Array.isArray(conf.alternativeSuppliers) ? conf.alternativeSuppliers : [];
    const filtered = alts.filter(
      (a) => !(a.supplierCode === altSup.code && String(a.supplierProductCode) === String(params.add_alt_product_code))
    );
    filtered.push({
      supplierCode: altSup.code,
      supplierProductCode: String(params.add_alt_product_code).trim(),
      ...(params.add_alt_price ? { supplierPrice: Math.round(Number(params.add_alt_price)) } : {}),
    });
    conf.alternativeSuppliers = filtered;
    summaryNotes.push(`Thêm nguồn dự phòng: ${altSup.code}#${params.add_alt_product_code}`);
  }

  const nextAutoSync =
    params.auto_sync !== undefined
      ? Boolean(params.auto_sync)
      : prod.supplierMapping.isAutoSync;
  if (params.auto_sync !== undefined) {
    summaryNotes.push(`Auto-sync tồn kho: ${nextAutoSync ? "BẬT" : "TẮT"}`);
  }

  await prisma.supplierProductMapping.update({
    where: { id: prod.supplierMapping.id },
    data: {
      isAutoSync: nextAutoSync,
      customConfig: JSON.stringify(conf),
    },
  });

  return {
    success: true,
    customConfig: conf,
    text:
      `⚙️ <b>ĐÃ CẬP NHẬT CẤU HÌNH NÂNG CAO!</b>\n` +
      `📦 SP: <b>${escapeHtml(prod.title)}</b>\n` +
      summaryNotes.map((n) => `• ${escapeHtml(n)}`).join("\n"),
    keyboard: BACK_MENU_KB,
  };
}

export async function manageSupplierAction(params: {
  supplier_code: string;
  is_active?: boolean;
  api_key?: string;
  api_secret?: string;
  base_url?: string;
  name?: string;
  type?: string;
}) {
  const code = String(params.supplier_code || "").trim().toUpperCase();
  if (!code) {
    throw new Error("Thiếu mã nhà cung cấp (vd: DKEY_API, HACKTIM...).");
  }

  const existing = await prisma.supplier.findFirst({
    where: { OR: [{ code }, { id: params.supplier_code.trim() }] },
  });

  if (!existing) {
    if (!params.name || !params.type || !params.base_url || !params.api_key) {
      throw new Error(
        `NCC "${code}" chưa tồn tại. Để thêm mới cần cung cấp đủ name, type, base_url và api_key.`
      );
    }
    const created = await prisma.supplier.create({
      data: {
        code,
        name: params.name.trim(),
        type: params.type.trim().toUpperCase(),
        baseUrl: params.base_url.trim(),
        apiKey: params.api_key.trim(),
        apiSecret: params.api_secret?.trim() || null,
        isActive: params.is_active !== undefined ? Boolean(params.is_active) : true,
      },
    });
    return {
      success: true,
      text: `🏢 Đã thêm nhà cung cấp mới <b>${escapeHtml(created.name)}</b> (<code>${escapeHtml(created.code)}</code> · ${escapeHtml(created.type)}).`,
      keyboard: BACK_MENU_KB,
    };
  }

  const updateData: Record<string, any> = {};
  if (params.is_active !== undefined) updateData.isActive = Boolean(params.is_active);
  if (params.api_key && params.api_key.trim()) updateData.apiKey = params.api_key.trim();
  if (params.api_secret !== undefined) updateData.apiSecret = params.api_secret ? params.api_secret.trim() : null;
  if (params.base_url && params.base_url.trim()) updateData.baseUrl = params.base_url.trim();
  if (params.name && params.name.trim()) updateData.name = params.name.trim();

  const updated = await prisma.supplier.update({
    where: { id: existing.id },
    data: updateData,
  });

  return {
    success: true,
    text:
      `🏢 <b>ĐÃ CẬP NHẬT NHÀ CUNG CẤP:</b>\n` +
      `• <b>${escapeHtml(updated.name)}</b> (<code>${escapeHtml(updated.code)}</code>)\n` +
      `• Trạng thái: ${updated.isActive ? "🟢 Đang bật" : "🔴 Đã tắt"}` +
      (params.api_key ? "\n• 🔑 Đã cập nhật API Key mới" : ""),
    keyboard: BACK_MENU_KB,
  };
}

// ============================================================================
// 6. CODEX (MODELAPI) & LOCKET AUTO
// ============================================================================

export async function codexStatusAction(params: { refresh_live?: boolean }) {
  let snapshot = await prisma.modelApiSyncSnapshot.findFirst({
    orderBy: { createdAt: "desc" },
  });

  if (params.refresh_live !== false) {
    try {
      const sourceBalance = await ModelApiService.fetchSourceBalance();
      const activeBindings = await prisma.customerApiKeyBinding.findMany({
        where: { status: "ACTIVE" },
      });
      const totalCustomerObligationQuota = activeBindings.reduce(
        (sum, b) => sum + ModelApiService.usdToQuota(b.totalCreditUsd),
        0
      );
      const sourceQuotaTotal = Number(sourceBalance.quota || 0);
      const sourceQuotaUsed = Number(sourceBalance.usedQuota || 0);
      const sourceBalanceUsd = Number(sourceBalance.balanceUsd || 0);

      let status: string = SyncSnapshotStatus.HEALTHY;
      if (totalCustomerObligationQuota > 0) {
        const ratio = sourceQuotaTotal / totalCustomerObligationQuota;
        if (ratio < 1.0) status = SyncSnapshotStatus.CRITICAL;
        else if (ratio < 1.2) status = SyncSnapshotStatus.WARNING_LOW_BALANCE;
      }

      snapshot = await prisma.modelApiSyncSnapshot.create({
        data: {
          sourceQuotaTotal,
          sourceQuotaUsed,
          sourceBalanceUsd,
          totalCustomerObligationQuota,
          status,
        },
      });
    } catch {
      // Fall back to latest stored snapshot if ModelAPI is unreachable in test/offline
    }
  }

  const [activeKeyCount, pendingOrders] = await Promise.all([
    prisma.customerApiKeyBinding.count({ where: { status: "ACTIVE" } }),
    prisma.order.findMany({
      where: {
        creditTopupOrder: { status: { in: ["RECONCILE_REQUIRED", "FAILED"] } },
      },
      include: { creditTopupOrder: true },
      orderBy: { createdAt: "desc" },
      take: 6,
    }),
  ]);

  const buttons: Array<Array<{ text: string; callback_data: string }>> = pendingOrders.map(
    (o) => [
      {
        text: `🔄 Retry Codex ${o.orderCode} (${o.creditTopupOrder?.creditUsd || 0} USD)`,
        callback_data: `cdx_retry:${o.orderCode}`,
      },
    ]
  );
  buttons.push([
    { text: "🔄 Làm mới Snapshot", callback_data: "cmd:codex_status" },
    { text: "🔙 Về Menu", callback_data: "cmd:main_menu" },
  ]);

  const snapText = snapshot
    ? `• Số dư nguồn ModelAPI: <b>${snapshot.sourceBalanceUsd.toFixed(2)} USD</b>\n` +
      `• Trạng thái quỹ: <b>${escapeHtml(snapshot.status)}</b>\n` +
      `• Tổng Key khách đang active: <b>${activeKeyCount}</b>`
    : `• Chưa có snapshot ModelAPI (Key khách active: <b>${activeKeyCount}</b>)`;

  const errText =
    pendingOrders.length > 0
      ? `\n\n⚠️ <b>Đơn Codex cần đối soát/retry (${pendingOrders.length}):</b>\n` +
        pendingOrders
          .map(
            (o) =>
              `• <code>${o.orderCode}</code> — ${o.creditTopupOrder?.creditUsd || 0} USD (${escapeHtml(o.creditTopupOrder?.status)})`
          )
          .join("\n")
      : `\n\n✅ Không có đơn nạp Codex nào bị lỗi/treo.`;

  return {
    success: true,
    snapshot,
    pendingOrders,
    text: `🤖 <b>QUẢN TRỊ CODEX / MODELAPI:</b>\n\n${snapText}${errText}`,
    keyboard: { inline_keyboard: buttons },
  };
}

export async function retryCodexOrderAction(params: { order_code: string }) {
  const raw = String(params.order_code || "").trim();
  const order = await prisma.order.findFirst({
    where: { OR: [{ orderCode: raw.toUpperCase() }, { id: raw }] },
  });
  if (!order) {
    throw new Error(`Không tìm thấy đơn Codex "${raw}".`);
  }

  const res = await retryCodexCreditOrder(order.id, "OWNER");
  if (!res.success) {
    throw new Error(res.error || `Retry Codex thất bại (${res.status})`);
  }

  return {
    success: true,
    result: res,
    text: `✅ Đã nạp lại Credit Codex thành công cho đơn <code>${escapeHtml(order.orderCode)}</code> (${escapeHtml(res.status)}).`,
    keyboard: BACK_MENU_KB,
  };
}

export async function locketAutoStatusAction() {
  const config = await LocketAutoService.getConfig();
  const worker = LocketAutoWorker.getInstance();
  const logs = await prisma.locketAutoLog.findMany({
    orderBy: { createdAt: "desc" },
    take: 4,
  });

  if (!config) {
    return {
      success: true,
      config: null,
      text: `📸 <b>LOCKET AUTO 24/7:</b> Chưa khởi tạo cấu hình GoldPass.`,
      keyboard: BACK_MENU_KB,
    };
  }

  const logLines = logs.map(
    (l) =>
      `• [${escapeHtml(l.status)}] ${escapeHtml(l.message.slice(0, 65))} (${l.createdAt.toLocaleTimeString("vi-VN")})`
  );

  return {
    success: true,
    config,
    workerStatus: worker.getStatus(),
    text:
      `📸 <b>ĐIỀU KHIỂN LOCKET GOLD AUTO 24/7:</b>\n\n` +
      `• Trạng thái: ${config.isActive ? "🟢 ĐANG BẬT AUTO" : "🔴 ĐANG TẮT"}\n` +
      `• Target: <code>${escapeHtml(config.targetUsername || "Chưa đặt")}</code> | Chu kỳ: <b>${config.intervalSeconds}s</b>\n` +
      `• Lần chạy cuối: <b>${escapeHtml(config.lastStatus || "N/A")}</b> — <i>${escapeHtml((config.lastMessage || "").slice(0, 80))}</i>` +
      (logLines.length > 0 ? `\n\n<b>Nhật ký gần nhất:</b>\n${logLines.join("\n")}` : ""),
    keyboard: {
      inline_keyboard: [
        [
          {
            text: config.isActive ? "🔴 Tắt Auto 24/7" : "🟢 Bật Auto 24/7",
            callback_data: `locket_ctl:${config.isActive ? "stop" : "start"}`,
          },
          { text: "⚡ Kích ngay 1 lần", callback_data: "locket_ctl:trigger" },
        ],
        [
          { text: "🔄 Làm mới", callback_data: "cmd:locket_status" },
          { text: "🔙 Về Menu", callback_data: "cmd:main_menu" },
        ],
      ],
    },
  };
}

export async function locketAutoControlAction(params: {
  operation: "START" | "STOP" | "TRIGGER_NOW" | "UPDATE_CONFIG";
  target_username?: string;
  gold_pass_url?: string;
  session_cookie?: string;
  interval_seconds?: number;
}) {
  const op = String(params.operation || "").toUpperCase();
  const worker = LocketAutoWorker.getInstance();

  if (op === "TRIGGER_NOW") {
    const res = await worker.executeOnce();
    return {
      success: true,
      result: res,
      text:
        `⚡ <b>KÍCH LOCKET NGAY:</b> <b>${escapeHtml(res.status)}</b>\n` +
        `• Chi tiết: <i>${escapeHtml(res.message)}</i> (${res.durationMs}ms)`,
      keyboard: {
        inline_keyboard: [
          [{ text: "📸 Xem Locket Auto", callback_data: "cmd:locket_status" }],
          [{ text: "🔙 Về Menu", callback_data: "cmd:main_menu" }],
        ],
      },
    };
  }

  const savePayload: SaveConfigData = {};
  if (op === "START") savePayload.isActive = true;
  if (op === "STOP") savePayload.isActive = false;
  if (params.target_username !== undefined) savePayload.targetUsername = params.target_username;
  if (params.session_cookie !== undefined) savePayload.sessionCookie = params.session_cookie;
  if (params.interval_seconds !== undefined && Number(params.interval_seconds) >= 10) {
    savePayload.intervalSeconds = Math.floor(Number(params.interval_seconds));
  }
  if (params.gold_pass_url) {
    const parsed = LocketPartnerClient.parseUrl(params.gold_pass_url);
    savePayload.goldPassUrl = params.gold_pass_url;
    savePayload.passId = parsed.passId;
    savePayload.linkVersion = parsed.linkVersion;
    savePayload.signature = parsed.signature;
  }

  const saved = await LocketAutoService.saveConfig(savePayload);
  if (saved.isActive) {
    await worker.start();
  } else {
    worker.stop();
  }

  return {
    success: true,
    config: saved,
    text:
      `📸 <b>ĐÃ CẬP NHẬT LOCKET AUTO:</b> ${saved.isActive ? "🟢 ĐANG BẬT" : "🔴 ĐÃ TẮT"}\n` +
      `• Target: <code>${escapeHtml(saved.targetUsername || "N/A")}</code> · Chu kỳ: <b>${saved.intervalSeconds}s</b>`,
    keyboard: {
      inline_keyboard: [
        [{ text: "📸 Bảng Locket Auto", callback_data: "cmd:locket_status" }],
        [{ text: "🔙 Về Menu", callback_data: "cmd:main_menu" }],
      ],
    },
  };
}
