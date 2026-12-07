import { telegramBot } from "./telegram-bot-client";
import {
  fetchLiveTelegramTopupQR,
  resolveTelegramTopupProfile,
  resolveWebPortalTopupProfile,
} from "./telegram-supplier-topup.service";

export interface VietQRParams {
  accountNo: string;
  accountName: string;
  bankId: string;
  amount: number;
  addInfo: string;
}

export interface SupplierDepositInfo {
  id: string;
  name: string;
  code: string;
  baseUrl?: string | null;
  depositBankId?: string | null;
  depositAccountNo?: string | null;
  depositAccountName?: string | null;
  depositSyntax?: string | null;
  currentBalance?: number;
}

function escapeHtmlSafe(val: string): string {
  return String(val || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function isPlaceholderBankOrSyntax(
  bankId?: string | null,
  accountNo?: string | null,
  syntax?: string | null
): boolean {
  const acct = String(accountNo || "").trim();
  const bank = String(bankId || "").trim().toUpperCase();
  const syn = String(syntax || "").trim();
  if (!acct || acct === "0388888888" || bank === "WEB" || bank === "PAYOS") return true;
  if (/^(?:genzshop|hacktim|hacklike|locket|caidat|cổng payos)/i.test(acct)) return true;
  if (/nạp qua bot|tại website|lệnh:\s*\/nap|order\.\.\.|<mã_bot>|tự động theo số tiền lẻ/i.test(syn)) {
    return true;
  }
  return false;
}

/**
 * Generates a PNG Buffer from VietQR API v2 (only for suppliers with genuine fixed static bank syntax)
 */
export async function generateVietQRPngBuffer(params: VietQRParams): Promise<Buffer | null> {
  try {
    const res = await fetch("https://api.vietqr.io/v2/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        accountNo: params.accountNo,
        accountName: params.accountName,
        acqId: params.bankId,
        amount: params.amount > 0 ? params.amount : undefined,
        addInfo: params.addInfo,
        format: "text",
        template: "compact2",
      }),
    });

    const data = await res.json();
    if (!data || data.code !== "00" || !data.data?.qrDataURL) {
      console.error("[VietQRHelper] Failed to generate QR:", data);
      return null;
    }

    const dataUrl: string = data.data.qrDataURL;
    const base64Data = dataUrl.replace(/^data:image\/\w+;base64,/, "");
    return Buffer.from(base64Data, "base64");
  } catch (err: any) {
    console.error("[VietQRHelper] Exception in generateVietQRPngBuffer:", err.message);
    return null;
  }
}

function buildTopupKeyboard(opts: {
  supplierCode: string;
  amount: number;
  orderCode?: string;
  isUrgentOrder?: boolean;
  botUsername?: string;
  paymentUrl?: string;
  portalUrl?: string;
  portalLabel?: string;
  includeRetryFetch?: boolean;
}) {
  const rows: Array<Array<{ text: string; callback_data?: string; url?: string }>> = [];

  if (opts.paymentUrl) {
    rows.push([{ text: "💳 Mở trang thanh toán PayOS", url: opts.paymentUrl }]);
  }
  if (opts.portalUrl) {
    rows.push([{ text: `🌐 Mở cổng nạp ${opts.portalLabel || "NCC"}`, url: opts.portalUrl }]);
  }
  if (opts.isUrgentOrder && opts.orderCode) {
    rows.push([
      {
        text: "⚡ Đã nạp xong - Cấp hàng ngay cho khách",
        callback_data: `retry_order:${opts.orderCode}`,
      },
    ]);
  }
  if (opts.includeRetryFetch) {
    rows.push([
      {
        text: "🔄 Thử lấy ảnh QR lại",
        callback_data: `topup_amt:${opts.supplierCode}:${opts.amount}`,
      },
    ]);
  }

  const bottomRow: Array<{ text: string; callback_data?: string; url?: string }> = [];
  if (opts.isUrgentOrder && opts.orderCode) {
    bottomRow.push({ text: "🔍 Xem đơn", callback_data: `view_order:${opts.orderCode}` });
  }
  if (opts.botUsername) {
    bottomRow.push({ text: `🤖 Mở @${opts.botUsername}`, url: `https://t.me/${opts.botUsername}` });
  }
  bottomRow.push({
    text: "🔄 Kiểm tra số dư",
    callback_data: `check_balance:${opts.supplierCode}`,
  });
  rows.push(bottomRow);
  rows.push([{ text: "🔙 Về Menu", callback_data: "cmd:main_menu" }]);

  return { inline_keyboard: rows };
}

/**
 * Sends a Supplier Top-up QR Photo (or PayOS/Web Portal link) to Admin on Telegram.
 * Priority:
 *  1. Live Telegram Bot QR Photo / PayOS Link fetched directly via GramJS MTProto Userbot
 *     (exact dynamic transaction memo / delta-penny amount straight from supplier bot!)
 *  2. Web portal direct link for web-only suppliers (HackTim, Hacklike17, GenzShop, Caidat)
 *  3. Static VietQR ONLY for suppliers with verified non-placeholder fixed bank syntax
 */
export async function sendSupplierTopupQR(opts: {
  chatId: string | number;
  supplier: SupplierDepositInfo;
  amount: number;
  orderCode?: string;
  isUrgentOrder?: boolean;
}): Promise<boolean> {
  const safeAmount = Math.max(10000, Math.round((opts.amount || 50000) / 1000) * 1000);
  const teleProfile = resolveTelegramTopupProfile(opts.supplier.code, opts.supplier.baseUrl);
  const webPortal = resolveWebPortalTopupProfile(opts.supplier.code, opts.supplier.baseUrl);

  // 1. PRIORITY 1: Fetch REAL LIVE QR Photo / PayOS Link directly from Supplier's Telegram Bot
  if (teleProfile) {
    const live = await fetchLiveTelegramTopupQR({
      supplierCode: opts.supplier.code,
      baseUrl: opts.supplier.baseUrl,
      amount: safeAmount,
    });

    const header =
      opts.isUrgentOrder && opts.orderCode
        ? `🚨 <b>ĐƠN <code>#${escapeHtmlSafe(opts.orderCode)}</code> CHỜ NẠP VÍ NCC</b>\n`
        : `💳 <b>ẢNH QR NẠP TIỀN TRỰC TIẾP TỪ BOT NCC</b>\n`;

    if (live?.success && live.mode === "PHOTO" && live.photoBuffer) {
      const cleanRawCaption = escapeHtmlSafe(live.captionText).slice(0, 680);
      const caption =
        header +
        `🏢 NCC: <b>${escapeHtmlSafe(opts.supplier.name)}</b> (@${escapeHtmlSafe(live.botUsername)})\n` +
        `💵 Mệnh giá yêu cầu: <b>${safeAmount.toLocaleString("vi-VN")}đ</b>\n\n` +
        (cleanRawCaption ? `📋 <b>Thông tin gốc từ bot NCC:</b>\n${cleanRawCaption}\n\n` : "") +
        `👉 <i>Quét đúng ảnh QR gốc ở trên bằng app ngân hàng (đã chứa đúng mã giao dịch / số tiền lẻ của NCC). Nạp xong bấm nút kiểm tra số dư${opts.orderCode ? " hoặc Cấp hàng ngay" : ""}!</i>`;

      const kb = buildTopupKeyboard({
        supplierCode: opts.supplier.code,
        amount: safeAmount,
        orderCode: opts.orderCode,
        isUrgentOrder: opts.isUrgentOrder,
        botUsername: live.botUsername,
      });

      const res = await telegramBot.sendPhoto(
        opts.chatId,
        live.photoBuffer,
        `live_qr_${opts.supplier.code}_${safeAmount}.jpg`,
        caption,
        { reply_markup: kb }
      );
      return Boolean(res?.ok);
    }

    if (live?.success && live.mode === "PAYOS_LINK" && live.paymentUrl) {
      const cleanRaw = escapeHtmlSafe(live.captionText).slice(0, 700);
      const text =
        header +
        `🏢 NCC: <b>${escapeHtmlSafe(opts.supplier.name)}</b> (@${escapeHtmlSafe(live.botUsername)})\n` +
        `💵 Số tiền: <b>${safeAmount.toLocaleString("vi-VN")}đ</b>\n\n` +
        (cleanRaw ? `${cleanRaw}\n\n` : "") +
        `👉 <i>Bấm nút <b>"💳 Mở trang thanh toán PayOS"</b> bên dưới để quét mã QR PayOS trực tiếp!</i>`;

      const kb = buildTopupKeyboard({
        supplierCode: opts.supplier.code,
        amount: safeAmount,
        orderCode: opts.orderCode,
        isUrgentOrder: opts.isUrgentOrder,
        botUsername: live.botUsername,
        paymentUrl: live.paymentUrl,
      });

      const res = await telegramBot.sendMessage(opts.chatId, text, { reply_markup: kb });
      return Boolean(res?.ok);
    }

    // Live Telegram fetch failed (or unavailable in test mode) -> NEVER send fake static QR with wrong memo!
    const errDetail = live?.error ? `\n⚠️ Lý do: <i>${escapeHtmlSafe(live.error)}</i>` : "";
    const fallbackText =
      header +
      `🏢 NCC: <b>${escapeHtmlSafe(opts.supplier.name)}</b> (@${escapeHtmlSafe(teleProfile.botUsername)})\n` +
      `💵 Số tiền cần nạp: <b>${safeAmount.toLocaleString("vi-VN")}đ</b>${errDetail}\n\n` +
      `ℹ️ <i>NCC này tạo mã giao dịch/số tiền lẻ động theo từng phiên nên không dùng ảnh QR tĩnh được. Bạn có thể bấm <b>"🔄 Thử lấy ảnh QR lại"</b> hoặc bấm mở thẳng @${escapeHtmlSafe(teleProfile.botUsername)} để lấy mã QR ngay!</i>`;

    const kb = buildTopupKeyboard({
      supplierCode: opts.supplier.code,
      amount: safeAmount,
      orderCode: opts.orderCode,
      isUrgentOrder: opts.isUrgentOrder,
      botUsername: teleProfile.botUsername,
      includeRetryFetch: true,
    });

    const res = await telegramBot.sendMessage(opts.chatId, fallbackText, { reply_markup: kb });
    return Boolean(res?.ok);
  }

  // 2. PRIORITY 2: Web-only portal suppliers (HackTim, Hacklike17, GenzShop, Caidat.xyz)
  if (webPortal) {
    const text =
      (opts.isUrgentOrder && opts.orderCode
        ? `🚨 <b>ĐƠN <code>#${escapeHtmlSafe(opts.orderCode)}</code> CHỜ NẠP VÍ NCC</b>\n\n`
        : `🌐 <b>NẠP TIỀN QUA CỔNG WEBSITE NCC</b>\n\n`) +
      `🏢 NCC: <b>${escapeHtmlSafe(opts.supplier.name)}</b>\n` +
      `💵 Số tiền dự kiến: <b>${safeAmount.toLocaleString("vi-VN")}đ</b>\n` +
      `🔗 Cổng nạp: ${escapeHtmlSafe(webPortal.url)}\n\n` +
      `👉 <i>NCC này nạp tiền trực tiếp trên web. Bấm nút bên dưới để mở trang nạp, xong bấm Kiểm tra số dư!</i>`;

    const kb = buildTopupKeyboard({
      supplierCode: opts.supplier.code,
      amount: safeAmount,
      orderCode: opts.orderCode,
      isUrgentOrder: opts.isUrgentOrder,
      portalUrl: webPortal.url,
      portalLabel: webPortal.label,
    });
    const res = await telegramBot.sendMessage(opts.chatId, text, { reply_markup: kb });
    return Boolean(res?.ok);
  }

  // 3. PRIORITY 3: Genuine fixed static bank syntax suppliers (e.g. TOKI_TELE with fixed TOKIN... syntax)
  const bankId = opts.supplier.depositBankId || "";
  const accountNo = opts.supplier.depositAccountNo || "";
  const accountName = opts.supplier.depositAccountName || opts.supplier.name;
  const syntax = opts.supplier.depositSyntax || "";

  if (isPlaceholderBankOrSyntax(bankId, accountNo, syntax)) {
    const text =
      `ℹ️ <b>CHƯA CẤU HÌNH THÔNG TIN NẠP CHO ${escapeHtmlSafe(opts.supplier.name)}</b>\n\n` +
      `• Mã NCC: <code>${escapeHtmlSafe(opts.supplier.code)}</code>\n` +
      `• Để cấu hình STK tĩnh, gõ:\n<code>/set_deposit ${escapeHtmlSafe(opts.supplier.code)} &lt;STK&gt; &lt;NGÂN_HÀNG&gt; &lt;CHỦ_TK&gt; &lt;CÚ_PHÁP&gt;</code>`;
    const kb = buildTopupKeyboard({
      supplierCode: opts.supplier.code,
      amount: safeAmount,
      orderCode: opts.orderCode,
      isUrgentOrder: opts.isUrgentOrder,
    });
    const res = await telegramBot.sendMessage(opts.chatId, text, { reply_markup: kb });
    return Boolean(res?.ok);
  }

  const qrBuffer = await generateVietQRPngBuffer({
    bankId,
    accountNo,
    accountName,
    amount: safeAmount,
    addInfo: syntax,
  });

  const kb = buildTopupKeyboard({
    supplierCode: opts.supplier.code,
    amount: safeAmount,
    orderCode: opts.orderCode,
    isUrgentOrder: opts.isUrgentOrder,
  });

  if (!qrBuffer) {
    const fallbackText =
      `⚠️ <b>THÔNG TIN CHUYỂN KHOẢN NẠP TIỀN:</b>\n` +
      `🏢 NCC: <b>${escapeHtmlSafe(opts.supplier.name)}</b>\n` +
      `🏦 Ngân hàng: <b>${escapeHtmlSafe(bankId)}</b> | STK: <code>${escapeHtmlSafe(accountNo)}</code>\n` +
      `👤 Chủ TK: <b>${escapeHtmlSafe(accountName)}</b>\n` +
      `💵 Số tiền: <b>${safeAmount.toLocaleString("vi-VN")}đ</b>\n` +
      `📝 Cú pháp: <code>${escapeHtmlSafe(syntax)}</code>`;
    await telegramBot.sendMessage(opts.chatId, fallbackText, { reply_markup: kb });
    return false;
  }

  const caption =
    (opts.isUrgentOrder && opts.orderCode
      ? `🚨 <b>ĐƠN <code>#${escapeHtmlSafe(opts.orderCode)}</code> CHỜ NẠP TIỀN NCC</b>\n\n`
      : `💳 <b>MÃ VIETQR NẠP TIỀN VÍ NCC</b>\n\n`) +
    `🏢 Nhà cung cấp: <b>${escapeHtmlSafe(opts.supplier.name)}</b>\n` +
    `💵 Số tiền: <b>${safeAmount.toLocaleString("vi-VN")}đ</b>\n` +
    `🏦 Ngân hàng: <b>${escapeHtmlSafe(bankId)}</b> | STK: <code>${escapeHtmlSafe(accountNo)}</code>\n` +
    `👤 Chủ TK: <b>${escapeHtmlSafe(accountName)}</b>\n` +
    `📝 Cú pháp nạp: <code>${escapeHtmlSafe(syntax)}</code>\n\n` +
    `👉 <i>Quét mã VietQR trên để nạp tiền vào ví NCC.</i>`;

  const res = await telegramBot.sendPhoto(
    opts.chatId,
    qrBuffer,
    `vietqr_${opts.supplier.code}_${safeAmount}.png`,
    caption,
    { reply_markup: kb }
  );

  return Boolean(res?.ok);
}
