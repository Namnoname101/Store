import { telegramBot } from "./telegram-bot-client";
import { sendSupplierTopupQR, SupplierDepositInfo } from "./vietqr-helper";

function getAdminChatId(): string {
  return (
    process.env.TELEGRAM_ADMIN_CHAT_ID ||
    process.env.TELEGRAM_CHAT_ID ||
    ""
  ).trim();
}

export async function sendAdminNotification(
  htmlText: string,
  replyMarkup?: any
): Promise<boolean> {
  // Never send real Telegram notifications during tests or CI runs
  if (
    process.env.NODE_ENV === "test" ||
    process.env.VITEST ||
    process.env.CI ||
    process.env.JEST_WORKER_ID !== undefined
  ) {
    return true;
  }

  const adminChatId = getAdminChatId();
  if (!adminChatId) {
    console.warn("[NotificationDispatcher] TELEGRAM_ADMIN_CHAT_ID is not configured. Notification dropped.");
    return false;
  }

  try {
    const res = await telegramBot.sendMessage(adminChatId, htmlText, {
      parse_mode: "HTML",
      reply_markup: replyMarkup,
    });
    console.log("[NotificationDispatcher] Send result:", res?.ok ? "OK" : JSON.stringify(res));
    return Boolean(res?.ok);
  } catch (err: any) {
    console.error("[NotificationDispatcher] Failed to send notification:", err?.message || err);
    return false;
  }
}

/**
 * 1. Bắn tin thông báo khi có đơn thanh toán thành công
 */
export async function notifyOrderPaid(order: {
  orderCode: string;
  totalAmount: number;
  customerEmail?: string | null;
  items?: Array<{ title?: string; quantity: number }>;
}): Promise<boolean> {
  const itemsText = (order.items || [])
    .map((i) => `• <b>${i.title || "Sản phẩm"}</b> (x${i.quantity})`)
    .join("\n");

  const msg = `🔔 <b>CÓ ĐƠN HÀNG MỚI THANH TOÁN!</b>

• Mã đơn: <code>${order.orderCode}</code>
• Tổng tiền: <b>${order.totalAmount.toLocaleString("vi-VN")}đ</b>
• Khách hàng: <code>${order.customerEmail || "Khách vãng lai"}</code>
• Chi tiết:
${itemsText || "• Đang cập nhật..."}

⚡ <i>Hệ thống đang tiến hành cấp phát hàng tự động...</i>`;

  return sendAdminNotification(msg, {
    inline_keyboard: [
      [
        {
          text: "🔍 Xem chi tiết đơn",
          callback_data: `view_order:${order.orderCode}`,
        },
      ],
    ],
  });
}

/**
 * 2. Bắn tin thông báo giao hàng thành công
 */
export async function notifyFulfillmentSuccess(
  orderCode: string,
  itemSummary: string
): Promise<boolean> {
  const msg = `✅ <b>GIAO HÀNG TỰ ĐỘNG THÀNH CÔNG!</b>

• Mã đơn: <code>${orderCode}</code>
• Nội dung: ${itemSummary}
• Trạng thái: Đã gửi mã thẻ/tài khoản cho khách hàng.`;

  return sendAdminNotification(msg);
}

/**
 * 3. Bắn tin cảnh báo khi giao hàng tự động thất bại (cần can thiệp)
 */
export async function notifyFulfillmentFailure(
  orderCode: string,
  productTitle: string,
  errorReason: string
): Promise<boolean> {
  const msg = `🚨 <b>CẢNH BÁO: LỖI CẤP PHÁT ĐƠN HÀNG!</b>

• Mã đơn: <code>${orderCode}</code>
• Sản phẩm: <b>${productTitle}</b>
• Lý do lỗi: <i>${errorReason}</i>

⚠️ <i>Vui lòng kiểm tra ví bot nguồn hoặc cấp mã thủ công cho khách!</i>`;

  return sendAdminNotification(msg, {
    inline_keyboard: [
      [
        {
          text: "🔄 Thử lại đơn này",
          callback_data: `retry_order:${orderCode}`,
        },
        {
          text: "⏳ Chuyển Đang đợi",
          callback_data: `pending_manual:${orderCode}`,
        },
      ],
      [
        {
          text: "📦 Xem tồn kho",
          callback_data: "check_stock_all",
        },
      ],
    ],
  });
}

/**
 * 3b. Thông báo đơn nâng mail chính chủ / Family chuyển sang hàng đợi thủ công
 */
export async function notifyPendingManualUpgrade(
  orderCode: string,
  productTitle: string,
  customerEmail?: string | null,
  reason?: string
): Promise<boolean> {
  const msg = `⏳ <b>ĐƠN ĐANG ĐỢI XỬ LÝ THỦ CÔNG (KHÔNG BÁO LỖI HOÀN TIỀN)</b>

• Mã đơn: <code>${orderCode}</code>
• Sản phẩm: <b>${productTitle}</b>
• Email khách: <code>${customerEmail || "Khách vãng lai"}</code>${reason ? `\n• Ghi chú hệ thống: <i>${reason}</i>` : ""}

👉 <i>Khách đang thấy màn hình "Đang đợi xử lý". Xong việc bạn vào Admin bấm Hoàn tất để trả đơn cho khách nhé!</i>`;

  return sendAdminNotification(msg, {
    inline_keyboard: [
      [
        {
          text: "🔍 Xem đơn hàng",
          callback_data: `view_order:${orderCode}`,
        },
        {
          text: "🔄 Thử cấp API lại",
          callback_data: `retry_order:${orderCode}`,
        },
      ],
    ],
  });
}

/**
 * 4. Cảnh báo hết kho
 */
export async function notifyLowStockAlert(
  productTitle: string,
  remainingStock: number
): Promise<boolean> {
  const msg = `⚠️ <b>CẢNH BÁO HẾT KHO:</b>

• Sản phẩm: <b>${productTitle}</b>
• Tồn kho hiện tại: <b>${remainingStock} slot</b>
• Đã kích hoạt chế độ chống hoàn tiền và tạm ẩn nút mua.`;

  return sendAdminNotification(msg);
}

/**
 * 5. Bắn mã VietQR nạp tiền NCC khi đơn hàng thiếu số dư ví nguồn
 */
export async function notifyInsufficientSupplierBalance(opts: {
  orderCode: string;
  orderId: string;
  productTitle: string;
  supplier: SupplierDepositInfo;
  amountNeeded: number;
}): Promise<boolean> {
  const adminChatId = getAdminChatId();
  if (!adminChatId) {
    console.warn("[NotificationDispatcher] No admin chat ID for insufficient balance alert");
    return false;
  }

  return sendSupplierTopupQR({
    chatId: adminChatId,
    supplier: opts.supplier,
    amount: opts.amountNeeded,
    orderCode: opts.orderCode,
    isUrgentOrder: true,
  });
}

export interface AutoPilotSyncEvent {
  type:
    | "AUTO_FAILOVER_PROMOTED"
    | "PRICE_SPIKE_BUMPED"
    | "PRICE_SPIKE_PAUSED"
    | "AUTO_RESTORED"
    | "AUTO_HIDDEN_OOS"
    | "DEAD_SKU_HIDDEN";
  slug: string;
  title: string;
  detail: string;
}

function escapeHtmlSafe(val: string): string {
  return String(val || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

/**
 * 6. Báo cáo tổng hợp Auto-Pilot 24/7 mỗi khi có biến động NCC
 * (xoay nguồn dự phòng, khiên chống lỗ nâng giá/tạm khóa, tự bật/ẩn theo kho, mã NCC bị xóa).
 */
export async function notifyAutoPilotSyncSummary(
  events: AutoPilotSyncEvent[]
): Promise<boolean> {
  if (!Array.isArray(events) || events.length === 0) return false;

  const groups: Array<{
    key: AutoPilotSyncEvent["type"];
    header: string;
  }> = [
    { key: "AUTO_FAILOVER_PROMOTED", header: "🔄 <b>Tự xoay nguồn dự phòng</b>" },
    { key: "PRICE_SPIKE_BUMPED", header: "🛡️ <b>Khiên chống lỗ — Đã tự nâng giá</b>" },
    { key: "PRICE_SPIKE_PAUSED", header: "🚨 <b>Tạm ẩn — NCC tăng giá đột biến</b>" },
    { key: "AUTO_RESTORED", header: "🟢 <b>Tự bật lại (NCC vừa nhập hàng)</b>" },
    { key: "AUTO_HIDDEN_OOS", header: "⏸️ <b>Tự ẩn tạm (hết kho nhiều chu kỳ)</b>" },
    { key: "DEAD_SKU_HIDDEN", header: "❌ <b>Mã NCC bị xóa / không tồn tại</b>" },
  ];

  const sections: string[] = [];
  for (const g of groups) {
    const items = events.filter((e) => e.type === g.key);
    if (items.length === 0) continue;
    const shown = items.slice(0, 8);
    const lines = shown.map(
      (i) =>
        `  • <b>${escapeHtmlSafe(i.title.slice(0, 48))}</b>\n    <i>${escapeHtmlSafe(i.detail)}</i>`
    );
    if (items.length > shown.length) {
      lines.push(`  • <i>...và ${items.length - shown.length} sản phẩm khác</i>`);
    }
    sections.push(`${g.header} (${items.length}):\n${lines.join("\n")}`);
  }

  if (sections.length === 0) return false;

  const msg =
    `🤖 <b>AUTO-PILOT 24/7 — CẬP NHẬT TỰ ĐỘNG TỪ NCC</b>\n\n` +
    sections.join("\n\n") +
    `\n\n<i>Hệ thống vẫn tiếp tục theo dõi mỗi 15 phút và tự bật lại ngay khi NCC nhập kho.</i>`;

  return sendAdminNotification(msg, {
    inline_keyboard: [
      [
        { text: "🆕 Quét hàng mới NCC", callback_data: "cmd:discover_new" },
        { text: "📦 Kho & Tồn kho", callback_data: "cmd:stock" },
      ],
      [
        { text: "🔘 Bật/Tắt sản phẩm", callback_data: "cmd:toggles" },
        { text: "🏷️ Bảng giá (Lẻ/CTV)", callback_data: "cmd:prices" },
      ],
    ],
  });
}

/**
 * 7. Cầu nối 2 chiều Facebook Messenger <-> Telegram Admin:
 * Báo ngay về @Quanlykhodeebot khi khách Messenger cần gặp chủ shop / bảo hành / nhắn tiếp trong lúc Admin đang trực.
 */
export async function notifyFacebookCustomerEscalation(opts: {
  psid: string;
  customerName: string;
  messageText: string;
  matchedOrderCode?: string;
  isFollowUp?: boolean;
}): Promise<boolean> {
  const header = opts.isFollowUp
    ? `📘 <b>TIN NHẮN MỚI TỪ KHÁCH FACEBOOK (ĐANG CHỜ CHỦ SHOP)</b>`
    : `📘 <b>KHÁCH FACEBOOK MESSENGER CẦN GẶP CHỦ SHOP!</b>`;

  const msg =
    `${header}\n\n` +
    `• Khách hàng: <b>${escapeHtmlSafe(opts.customerName)}</b>\n` +
    `• PSID: <code>${escapeHtmlSafe(opts.psid)}</code>` +
    (opts.matchedOrderCode ? `\n• Mã đơn nhắc tới: <code>${escapeHtmlSafe(opts.matchedOrderCode)}</code>` : "") +
    `\n• Nội dung:\n<blockquote>${escapeHtmlSafe(opts.messageText.slice(0, 800))}</blockquote>\n` +
    `⏸️ <i>AI đã tạm dừng 30 phút cho khách này để bạn trực tiếp trả lời (hoặc trả lời ngay từ Telegram bằng nút bên dưới).</i>`;

  const kbRows: Array<Array<{ text: string; callback_data: string }>> = [
    [
      {
        text: "💬 Trả lời khách FB ngay",
        callback_data: `fb_reply_prompt:${opts.psid}`,
      },
      {
        text: "🤖 Bật lại AI",
        callback_data: `fb_resume_ai:${opts.psid}`,
      },
    ],
  ];
  if (opts.matchedOrderCode) {
    kbRows.push([
      { text: `🔍 Xem đơn ${opts.matchedOrderCode}`, callback_data: `view_order:${opts.matchedOrderCode}` },
    ]);
  }

  return sendAdminNotification(msg, { inline_keyboard: kbRows });
}

/**
 * 8. Cảnh báo sau khi đã cấp/nạp Codex cho khách dùng trước nhưng số dư nguồn ModelAPI thấp hoặc thiếu hụt
 */
export async function notifyCodexMasterBalanceAlert(opts: {
  orderCode?: string;
  creditUsd?: number;
  maskedKey?: string;
  actionLabel?: string;
  sourceBalanceUsd: number;
  liveRemainUsd?: number | null;
  lowFloorUsd: number;
  recommendedTopupUsd: number;
}): Promise<boolean> {
  const isPostOrder = Boolean(opts.orderCode);
  const header = isPostOrder
    ? `⚡ <b>ĐÃ CẤP / NẠP CODEX CHO KHÁCH DÙNG TRƯỚC — CẦN NẠP THÊM SỐ DƯ!</b>`
    : `⚠️ <b>CẢNH BÁO SỐ DƯ NGUỒN MODELAPI ĐANG THẤP</b>`;

  const lines: string[] = [header, ""];

  if (opts.orderCode) {
    lines.push(
      `• Mã đơn: <code>${escapeHtmlSafe(opts.orderCode)}</code> (${escapeHtmlSafe(opts.actionLabel || "Cấp/nạp API Codex")} <b>+${opts.creditUsd || 0}$</b>${
        opts.maskedKey ? ` · <code>${escapeHtmlSafe(opts.maskedKey)}</code>` : ""
      })`
    );
    lines.push(`• Trạng thái đơn: <b>✅ Đã cấp/nạp thành công để khách sử dụng ngay</b>`);
  }

  lines.push(`• Số dư ví tổng ModelAPI hiện còn: <b>$${opts.sourceBalanceUsd.toFixed(2)} USD</b>`);

  if (typeof opts.liveRemainUsd === "number") {
    lines.push(`• Tổng hạn mức chưa tiêu trên các Key đang chạy: <b>$${opts.liveRemainUsd.toFixed(2)} USD</b>`);
  }

  lines.push(
    `\n👉 <i>Vui lòng nạp thêm tối thiểu <b>~$${opts.recommendedTopupUsd} USD</b> vào <code>https://modelapi.vn</code> (mức an toàn &ge;$${opts.lowFloorUsd}) để khách dùng không bị gián đoạn giữa chừng.</i>`
  );

  const kbRows: Array<Array<{ text: string; callback_data: string }>> = [
    [{ text: "📊 Kiểm tra số dư ModelAPI", callback_data: "cmd:codex_status" }],
  ];
  if (opts.orderCode) {
    kbRows.push([
      { text: `🔍 Xem đơn ${opts.orderCode}`, callback_data: `view_order:${opts.orderCode}` },
    ]);
  }

  return sendAdminNotification(lines.join("\n"), { inline_keyboard: kbRows });
}


