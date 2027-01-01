// 24/7 Telegram Admin Assistant Daemon
// Operates 24/7 on Fly.io production server ($0 additional cost)
// Usage: node scripts/telegram-assistant-daemon.js

const fs = require("fs");
const path = require("path");
const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

const BOT_TOKEN = process.env.TELEGRAM_ASSISTANT_BOT_TOKEN || process.env.TELEGRAM_BOT_TOKEN || "";
const ADMIN_CHAT_ID = (process.env.TELEGRAM_ADMIN_CHAT_ID || process.env.TELEGRAM_CHAT_ID || "").trim();
const GEMINI_API_KEY = process.env.GEMINI_API_KEY || "";
const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-flash-lite-latest";
// Internal API base URL – always use 127.0.0.1 loopback inside the container
const APP_INTERNAL_URL = `http://127.0.0.1:${process.env.PORT || 3000}`;
// Secret header for internal daemon API calls (fail-closed, no hardcoded secret)
const CRON_SECRET = (process.env.CRON_SECRET || "").trim();
const OFFSET_FILE = fs.existsSync("/data")
  ? "/data/telegram-offset.json"
  : path.join(process.cwd(), "prisma", "telegram-offset.json");

if (!BOT_TOKEN) {
  console.warn("[AssistantDaemon] TELEGRAM_ASSISTANT_BOT_TOKEN not provided. Assistant daemon disabled.");
  process.exit(0);
}

if (!ADMIN_CHAT_ID) {
  console.error("[AssistantDaemon] CRITICAL: TELEGRAM_ADMIN_CHAT_ID / TELEGRAM_CHAT_ID is missing. Exiting (fail-closed).");
  process.exit(1);
}

const BASE_URL = `https://api.telegram.org/bot${BOT_TOKEN}`;

function escapeHtml(str) {
  if (str === null || str === undefined) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

async function callTelegram(method, body) {
  try {
    const res = await fetch(`${BASE_URL}/${method}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15000),
    });
    const result = await res.json();
    if (!result.ok) {
      console.warn(`[AssistantDaemon] Telegram API warning on ${method}:`, result.description || result);
    }
    return result;
  } catch (err) {
    console.warn(`[AssistantDaemon] Telegram API network error on ${method}:`, err.message);
    return { ok: false, error: err.message };
  }
}

async function sendMessage(chatId, text, replyMarkup) {
  const rawStr = String(text || "");
  const safeText = rawStr.length > 3950 ? `${rawStr.slice(0, 3930)}...\n<i>(Đã rút gọn)</i>` : rawStr;
  const res = await callTelegram("sendMessage", {
    chat_id: chatId,
    text: safeText,
    parse_mode: "HTML",
    disable_web_page_preview: true,
    reply_markup: replyMarkup,
  });

  // Fallback to plain text if HTML entity parsing failed
  if (!res.ok && typeof res.description === "string" && res.description.includes("can't parse entities")) {
    console.warn("[AssistantDaemon] Retrying sendMessage without HTML parse_mode due to entity parsing error...");
    return callTelegram("sendMessage", {
      chat_id: chatId,
      text: safeText.replace(/<[^>]*>/g, ""),
      disable_web_page_preview: true,
      reply_markup: replyMarkup,
    });
  }

  return res;
}

async function editMessageText(chatId, messageId, text, replyMarkup) {
  const res = await callTelegram("editMessageText", {
    chat_id: chatId,
    message_id: messageId,
    text,
    parse_mode: "HTML",
    disable_web_page_preview: true,
    reply_markup: replyMarkup,
  });

  if (!res.ok && typeof res.description === "string") {
    if (res.description.includes("message is not modified")) {
      return { ok: true };
    }
    if (res.description.includes("can't parse entities")) {
      console.warn("[AssistantDaemon] Retrying editMessageText without HTML parse_mode...");
      return callTelegram("editMessageText", {
        chat_id: chatId,
        message_id: messageId,
        text: text.replace(/<[^>]*>/g, ""),
        disable_web_page_preview: true,
        reply_markup: replyMarkup,
      });
    }
  }

  return res;
}

async function answerCallbackQuery(callbackQueryId, text) {
  return callTelegram("answerCallbackQuery", {
    callback_query_id: callbackQueryId,
    text,
  });
}
async function sendPhoto(chatId, buffer, filename, caption, replyMarkup) {
  try {
    const formData = new FormData();
    formData.append("chat_id", String(chatId));
    const blob = new Blob([new Uint8Array(buffer)], { type: "image/png" });
    formData.append("photo", blob, filename || "vietqr.png");
    if (caption) {
      formData.append("caption", caption);
      formData.append("parse_mode", "HTML");
    }
    if (replyMarkup) {
      formData.append("reply_markup", JSON.stringify(replyMarkup));
    }
    const res = await fetch(`${BASE_URL}/sendPhoto`, {
      method: "POST",
      body: formData,
    });
    return await res.json();
  } catch (err) {
    console.warn("[AssistantDaemon] Telegram API error on sendPhoto:", err.message);
    return { ok: false, error: err.message };
  }
}

async function generateVietQR(bankId, accountNo, accountName, amount, addInfo) {
  try {
    const res = await fetch("https://api.vietqr.io/v2/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        accountNo,
        accountName,
        acqId: bankId,
        amount: amount > 0 ? amount : undefined,
        addInfo,
        format: "text",
        template: "compact2",
      }),
    });
    const data = await res.json();
    if (data?.code === "00" && data.data?.qrDataURL) {
      const b64 = data.data.qrDataURL.replace(/^data:image\/\w+;base64,/, "");
      return Buffer.from(b64, "base64");
    }
  } catch (err) {
    console.warn("[AssistantDaemon] VietQR error:", err.message);
  }
  return null;
}


function getMainKeyboard() {
  return {
    inline_keyboard: [
      [
        { text: "🆕 Quét hàng mới NCC", callback_data: "cmd:discover_new" },
        { text: "🔍 Tìm nguồn NCC", callback_data: "cmd:prompt_search" },
      ],
      [
        { text: "➕ Thêm SP / Kênh", callback_data: "cmd:prompt_add" },
        { text: "⚡ Sync toàn bộ NCC", callback_data: "cmd:sync" },
      ],
      [
        { text: "📋 Đơn lỗi / Chờ", callback_data: "cmd:orders_attention" },
        { text: "🧾 Đối soát NH", callback_data: "cmd:reconciliations" },
      ],
      [
        { text: "💸 Duyệt rút CTV", callback_data: "cmd:withdrawals_pending" },
        { text: "👤 Thành viên & Ví", callback_data: "cmd:users" },
      ],
      [
        { text: "📦 Kho & Tồn kho", callback_data: "cmd:stock" },
        { text: "🏷️ Bảng giá (Lẻ/CTV)", callback_data: "cmd:prices" },
      ],
      [
        { text: "🔘 Bật/Tắt sản phẩm", callback_data: "cmd:toggles" },
        { text: "🎟️ Mã giảm giá", callback_data: "cmd:coupons" },
      ],
      [
        { text: "🤖 Codex / ModelAPI", callback_data: "cmd:codex_status" },
        { text: "📸 Locket Auto 24/7", callback_data: "cmd:locket_status" },
      ],
      [
        { text: "💰 Doanh thu hôm nay", callback_data: "cmd:revenue_today" },
        { text: "📊 Doanh thu 7 ngày", callback_data: "cmd:revenue_week" },
      ],
      [
        { text: "🏢 Số dư NCC", callback_data: "cmd:supplier_balances" },
        { text: "💳 Nạp tiền NCC", callback_data: "cmd:topup_menu" },
      ],
      [
        { text: "📘 Bot FB Messenger", callback_data: "cmd:fb_status" },
      ],
    ],
  };
}

// -----------------------------------------------------------------------------
// CORE BUSINESS HANDLERS
// -----------------------------------------------------------------------------

async function handleRevenue(period) {
  const now = new Date();
  let startDate = new Date();
  let endDate = new Date();

  if (period === "today") {
    startDate.setHours(0, 0, 0, 0);
    endDate.setHours(23, 59, 59, 999);
  } else if (period === "yesterday") {
    startDate.setDate(now.getDate() - 1);
    startDate.setHours(0, 0, 0, 0);
    endDate.setDate(now.getDate() - 1);
    endDate.setHours(23, 59, 59, 999);
  } else if (period === "week") {
    startDate.setDate(now.getDate() - 7);
    startDate.setHours(0, 0, 0, 0);
  } else if (period === "month") {
    startDate = new Date(now.getFullYear(), now.getMonth(), 1);
  }

  const paidOrders = await prisma.order.findMany({
    where: {
      status: "PAID",
      paidAt: { gte: startDate, lte: endDate },
    },
    include: {
      orderItems: { include: { product: true } },
    },
    orderBy: { paidAt: "desc" },
  });

  const totalRevenue = paidOrders.reduce((sum, o) => sum + (o.totalAmount || 0), 0);
  const periodTitle =
    period === "today"
      ? "HÔM NAY"
      : period === "yesterday"
      ? "HÔM QUA"
      : period === "week"
      ? "7 NGÀY QUA"
      : "THÁNG NÀY";

  let lines = paidOrders
    .slice(0, 6)
    .map(
      (o) =>
        `• <code>${o.orderCode}</code>: <b>${o.totalAmount.toLocaleString("vi-VN")}đ</b> (${
          o.orderItems[0]?.product?.title || "Sản phẩm"
        })`
    )
    .join("\n");

  return (
    `💰 <b>BÁO CÁO DOANH THU (${periodTitle}):</b>\n\n` +
    `• Tổng đơn đã thanh toán: <b>${paidOrders.length}</b> đơn\n` +
    `• Tổng doanh thu: <b>${totalRevenue.toLocaleString("vi-VN")}đ</b>\n\n` +
    `<b>Đơn hàng gần nhất:</b>\n` +
    (lines || "Chưa có đơn hàng trong khoảng thời gian này.")
  );
}

function buildPaginationRow(prefix, currentPage, totalPages) {
  if (totalPages <= 1) return null;
  const row = [];
  if (currentPage > 1) {
    row.push({ text: "⬅️ Trước", callback_data: `${prefix}:${currentPage - 1}` });
  }
  row.push({ text: `📄 ${currentPage}/${totalPages}`, callback_data: `${prefix}:${currentPage}` });
  if (currentPage < totalPages) {
    row.push({ text: "Sau ➡️", callback_data: `${prefix}:${currentPage + 1}` });
  }
  return row;
}

async function handleStockSummary(page = 1) {
  const PAGE_SIZE = 15;
  const totalCount = await prisma.product.count({ where: { isActive: true } });
  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  const safePage = Math.min(Math.max(1, Number(page) || 1), totalPages);

  const products = await prisma.product.findMany({
    where: { isActive: true },
    include: {
      supplierMapping: true,
      items: { where: { status: "AVAILABLE" } },
    },
    orderBy: { createdAt: "desc" },
    skip: (safePage - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
  });

  const lines = products.map((p) => {
    const local = p.items.length;
    const sup = p.supplierMapping?.supplierStock || 0;
    const total = local + sup;
    const icon = total > 0 ? "🟢" : "🔴";
    return `${icon} <b>${escapeHtml(p.title)}</b>: <b>${total}</b> (Kho: ${local} | Nguồn: ${sup})`;
  });

  const kbRows = [];
  const navRow = buildPaginationRow("stock_p", safePage, totalPages);
  if (navRow) kbRows.push(navRow);
  kbRows.push([{ text: "⚡ Sync từ NCC ngay", callback_data: "cmd:sync" }]);
  kbRows.push([{ text: "🔙 Về Menu", callback_data: "cmd:main_menu" }]);

  return {
    text:
      `📦 <b>TỒN KHO ĐANG BÁN (${totalCount} SP · Trang ${safePage}/${totalPages}):</b>\n\n` +
      lines.join("\n") +
      `\n\n<i>Nhấn "⚡ Sync từ NCC ngay" để cập nhật số liệu mới nhất.</i>`,
    keyboard: { inline_keyboard: kbRows },
  };
}

async function handlePricesList(search, page = 1) {
  const PAGE_SIZE = 12;
  const where = { isActive: true };
  if (search) {
    where.OR = [
      { title: { contains: search } },
      { slug: { contains: search.toLowerCase() } },
    ];
  }

  const totalCount = await prisma.product.count({ where });
  if (totalCount === 0) {
    return {
      text: `Không tìm thấy sản phẩm nào khớp với "${escapeHtml(search || "")}".`,
      keyboard: getMainKeyboard(),
    };
  }
  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  const safePage = Math.min(Math.max(1, Number(page) || 1), totalPages);

  const products = await prisma.product.findMany({
    where,
    include: { supplierMapping: true },
    orderBy: { createdAt: "desc" },
    skip: (safePage - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
  });

  const lines = products.map((p) => {
    let reseller = 0;
    let cost = p.supplierMapping?.supplierPrice || 0;
    if (p.supplierMapping?.customConfig) {
      try {
        const c = JSON.parse(p.supplierMapping.customConfig);
        reseller = c.resellerPrice || c.ctvPrice || 0;
        cost = c.supplierCost || cost;
      } catch {}
    }
    return `• <b>${escapeHtml(p.title)}</b>\n  ↳ Giá lẻ: <b>${p.price.toLocaleString("vi-VN")}đ</b> | CTV: <b>${
      reseller ? reseller.toLocaleString("vi-VN") + "đ" : "Theo %"
    }</b> | Vốn: <b>${cost ? cost.toLocaleString("vi-VN") + "đ" : "0đ"}</b>`;
  });

  const kbRows = [];
  if (!search) {
    const navRow = buildPaginationRow("prices_p", safePage, totalPages);
    if (navRow) kbRows.push(navRow);
  }
  kbRows.push([{ text: "🔙 Về Menu", callback_data: "cmd:main_menu" }]);

  return {
    text:
      `🏷️ <b>BẢNG GIÁ SẢN PHẨM (${totalCount} SP · Trang ${safePage}/${totalPages}):</b>\n\n` +
      lines.join("\n\n") +
      `\n\n<i>💡 Mẹo: Nhắn "Đổi giá [tên SP] [số tiền]k" để sửa giá ngay lập tức.</i>`,
    keyboard: { inline_keyboard: kbRows },
  };
}

async function handleToggleMenu(page = 1) {
  const PAGE_SIZE = 8;
  const totalCount = await prisma.product.count();
  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  const safePage = Math.min(Math.max(1, Number(page) || 1), totalPages);

  const products = await prisma.product.findMany({
    skip: (safePage - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
    orderBy: [{ isActive: "desc" }, { createdAt: "desc" }],
  });

  const keyboard = products.map((p) => [
    {
      text: `${p.isActive ? "🟢 Đang bán:" : "🔴 Đang ẩn:"} ${p.title.substring(0, 28)}`,
      callback_data: `toggle_p:${safePage}:${p.id}:${p.isActive ? "off" : "on"}`,
    },
  ]);

  const navRow = buildPaginationRow("toggles_p", safePage, totalPages);
  if (navRow) keyboard.push(navRow);
  keyboard.push([{ text: "🔙 Về Menu chính", callback_data: "cmd:main_menu" }]);

  return {
    text: `🔘 <b>QUẢN LÝ BẬT / TẮT SẢN PHẨM (Trang ${safePage}/${totalPages} · Tổng ${totalCount} SP):</b>\n\nBấm vào tên sản phẩm để đảo trạng thái (Ẩn/Hiện ngay trên Web):`,
    keyboard: { inline_keyboard: keyboard },
  };
}

async function handleUpdatePrice(query, newPrice, resellerPrice) {
  const numPrice = Number(newPrice);
  if (isNaN(numPrice) || numPrice <= 0) {
    return { success: false, message: "Giá tiền không hợp lệ (phải là số nguyên dương)." };
  }

  const prod = await prisma.product.findFirst({
    where: {
      OR: [
        { id: query },
        { slug: query.toLowerCase() },
        { title: { contains: query } },
      ],
    },
    include: { supplierMapping: { include: { supplier: true } } },
  });

  if (!prod) {
    return { success: false, message: `Không tìm thấy sản phẩm nào khớp với "${query}".` };
  }

  const oldPrice = prod.price;
  const currentCost = prod.supplierMapping?.supplierPrice || 0;
  if (currentCost > 0 && numPrice < currentCost) {
    return {
      success: false,
      message: `⚠️ Từ chối cập nhật: Giá bán mới (${numPrice.toLocaleString("vi-VN")}đ) thấp hơn giá vốn NCC (${currentCost.toLocaleString("vi-VN")}đ)!`,
    };
  }

  if (prod.supplierMapping) {
    let confObj = {};
    try {
      confObj = prod.supplierMapping.customConfig
        ? JSON.parse(prod.supplierMapping.customConfig)
        : {};
    } catch {}

    confObj.priceLock = true;
    confObj.retailPrice = numPrice;
    if (resellerPrice && Number(resellerPrice) > 0) {
      confObj.resellerPrice = Number(resellerPrice);
    }

    const isHttpApi =
      prod.supplierMapping.supplier &&
      prod.supplierMapping.supplier.type !== "TELEGRAM_BOT";
    const cost = prod.supplierMapping.supplierPrice || 0;

    await prisma.supplierProductMapping.update({
      where: { id: prod.supplierMapping.id },
      data: {
        customConfig: JSON.stringify(confObj),
        markupValue: Math.max(0, numPrice - cost),
        // Preserve real-time stock sync on HTTP API suppliers while locking retail price
        isAutoSync: isHttpApi ? true : false,
      },
    });
  }

  const updated = await prisma.product.update({
    where: { id: prod.id },
    data: { price: numPrice },
  });

  return {
    success: true,
    message:
      `✅ <b>ĐÃ CẬP NHẬT GIÁ THÀNH CÔNG!</b>\n\n` +
      `• Sản phẩm: <b>${escapeHtml(updated.title)}</b>\n` +
      `• Giá cũ: <s>${oldPrice.toLocaleString("vi-VN")}đ</s>\n` +
      `• Giá bán lẻ mới: <b>${updated.price.toLocaleString("vi-VN")}đ</b>` +
      (resellerPrice ? `\n• Giá CTV mới: <b>${Number(resellerPrice).toLocaleString("vi-VN")}đ</b>` : "") +
      `\n\n<i>Đã bật khóa giá (priceLock) và vẫn duy trì đồng bộ tồn kho live.</i>`,
  };
}

async function handleToggleStatus(query, shouldActive) {
  const prod = await prisma.product.findFirst({
    where: {
      OR: [
        { id: query },
        { slug: query.toLowerCase() },
        { title: { contains: query } },
      ],
    },
  });

  if (!prod) {
    return { success: false, message: `Không tìm thấy sản phẩm "${query}".` };
  }

  const updated = await prisma.product.update({
    where: { id: prod.id },
    data: { isActive: Boolean(shouldActive) },
  });

  return {
    success: true,
    message: `✓ Đã chuyển trạng thái <b>${updated.title}</b> sang: ${
      updated.isActive ? "🟢 MỞ BÁN" : "🔴 TẠM DỪNG / ẨN"
    }`,
  };
}

async function handleViewOrder(orderCode) {
  const cleanCode = (orderCode || "").trim().toUpperCase();
  const order = await prisma.order.findFirst({
    where: {
      OR: [{ orderCode: cleanCode }, { id: cleanCode }],
    },
    include: {
      orderItems: { include: { product: true } },
      deliveredItems: true,
      user: { select: { id: true, username: true, email: true } },
    },
  });

  if (!order) {
    return { success: false, message: `Không tìm thấy đơn hàng "${orderCode}".` };
  }

  const itemsList = order.orderItems
    .map((i) => `• <b>${escapeHtml(i.product?.title || i.productId)}</b> (x${i.quantity})`)
    .join("\n");

  const keysDelivered = order.deliveredItems
    .map((d) => `  🔑 <code>${escapeHtml(d.secretContent || d.itemData || "")}</code>`)
    .join("\n");

  let upstreamIdStr = "";
  if (order.upstreamOrderId) {
    const ids = String(order.upstreamOrderId).split(",").map((s) => s.trim()).filter(Boolean);
    upstreamIdStr =
      ids.length <= 4
        ? ids.join(", ")
        : `${ids.slice(0, 3).join(", ")} (+${ids.length - 3} đơn con)`;
  }

  const customerLabel =
    order.customerEmail || order.user?.email || order.user?.username || "Khách vãng lai";

  const text =
    `🔍 <b>CHI TIẾT ĐƠN HÀNG:</b>\n\n` +
    `• Mã đơn: <code>${order.orderCode}</code>\n` +
    `• Trạng thái TT: <b>${order.status}</b>\n` +
    `• Cấp phát (Upstream): <b>${order.upstreamStatus}</b>` +
    (upstreamIdStr ? ` (<code>${escapeHtml(upstreamIdStr)}</code>)` : "") + `\n` +
    `• Tổng tiền: <b>${order.totalAmount.toLocaleString("vi-VN")}đ</b>\n` +
    `• Khách hàng: <code>${escapeHtml(customerLabel)}</code>\n` +
    `• Sản phẩm đặt:\n${itemsList}\n` +
    (keysDelivered ? `• Key đã cấp:\n${keysDelivered}\n` : "") +
    (order.upstreamError ? `• Lỗi cấp phát: <i>${escapeHtml(order.upstreamError)}</i>\n` : "");

  const keyboard = [];
  if (order.status !== "PAID") {
    keyboard.push([
      { text: "✅ Duyệt thanh toán tay", callback_data: `confirm_ord:${order.orderCode}` },
    ]);
  }
  if (
    order.status === "PAID" &&
    (order.upstreamStatus === "FAILED" ||
      order.upstreamStatus === "PENDING_UPSTREAM" ||
      order.upstreamStatus === "AWAITING_SUPPLIER_PAYMENT")
  ) {
    keyboard.push([
      { text: "🔄 Thử lại cấp phát", callback_data: `retry_order:${order.orderCode}` },
      { text: "⏳ Chuyển Đang đợi", callback_data: `pending_manual:${order.orderCode}` },
    ]);
  }
  if (
    order.status === "PAID" &&
    order.userId &&
    order.refundStatus !== "REFUNDED" &&
    order.upstreamStatus !== "REFUNDED"
  ) {
    keyboard.push([
      { text: "💸 Hoàn tiền về Ví khách", callback_data: `refund_ord:${order.orderCode}` },
    ]);
  }
  keyboard.push([{ text: "🔙 Về Menu", callback_data: "cmd:main_menu" }]);

  return { success: true, text, keyboard: { inline_keyboard: keyboard } };
}

async function handleSetOrderPendingManual(orderCodeOrHint) {
  const hint = (orderCodeOrHint || "").trim();
  const explicitMatch = hint.toUpperCase().match(/ORD[A-Z0-9]{4,}/);

  let order;
  if (explicitMatch) {
    order = await prisma.order.findFirst({
      where: { orderCode: explicitMatch[0] },
      include: { orderItems: { include: { product: true } }, deliveredItems: true },
    });
  } else {
    order = await prisma.order.findFirst({
      where: {
        status: "PAID",
        upstreamStatus: { not: "COMPLETED" },
      },
      orderBy: { createdAt: "desc" },
      include: { orderItems: { include: { product: true } }, deliveredItems: true },
    });
  }

  if (!order) {
    return explicitMatch
      ? `❌ Không tìm thấy đơn hàng <code>${escapeHtml(explicitMatch[0])}</code>.`
      : "❌ Không tìm thấy đơn hàng đã thanh toán nào đang chờ xử lý.";
  }

  if (order.status !== "PAID") {
    return `⚠️ Đơn <code>${order.orderCode}</code> chưa thanh toán (trạng thái: ${order.status}).`;
  }

  await prisma.order.update({
    where: { id: order.id },
    data: {
      upstreamStatus: "PENDING_MANUAL",
      upstreamError: null,
      reconciliationNote: order.reconciliationNote
        ? `${order.reconciliationNote} - [Đang đợi xử lý thủ công]`
        : "[Đang đợi xử lý thủ công]",
    },
  });

  const prodTitle = order.orderItems?.[0]?.product?.title || "Sản phẩm";
  return (
    `⏳ <b>ĐÃ CHUYỂN SANG TRẠNG THÁI ĐANG ĐỢI!</b>\n\n` +
    `• Mã đơn: <code>${order.orderCode}</code>\n` +
    `• Sản phẩm: <b>${escapeHtml(prodTitle)}</b>\n` +
    `• Khách hàng: <code>${escapeHtml(order.customerEmail || "Khách vãng lai")}</code>\n` +
    `• Trạng thái mới: <b>PENDING_MANUAL (Đang đợi xử lý)</b>\n\n` +
    `<i>Khách hàng sẽ thấy màn hình đang đợi xử lý thay vì thông báo lỗi hoàn tiền.</i>`
  );
}

async function handleRetryOrder(orderCode) {
  const APP_PORT = process.env.PORT || "3000";
  try {
    const headers = { "Content-Type": "application/json" };
    if (CRON_SECRET) headers["x-internal-secret"] = CRON_SECRET;
    const res = await fetch(`http://127.0.0.1:${APP_PORT}/api/admin/orders/${orderCode}/retry-upstream`, {
      method: "POST",
      headers,
    });
    const data = await res.json();
    if (data.success) {
      return `✅ Cấp phát lại đơn <code>${orderCode}</code> thành công!`;
    } else {
      return `⚠️ Thử lại đơn <code>${orderCode}</code> không thành công: ${data.error || data.message || "Lỗi chưa rõ"}`;
    }
  } catch (err) {
    return `⚠️ Lỗi gọi server cấp phát: ${err.message}`;
  }
}


// -----------------------------------------------------------------------------
// SUPPLIER TOP-UP & BALANCE FLUCTUATIONS HANDLERS
// -----------------------------------------------------------------------------

/**
 * Gọi API /api/admin/suppliers/{id}/balance để lấy số dư THỰC từ bot/API NCC rồi cập nhật DB.
 * Áp dụng cho cả TELEGRAM_BOT và các đối tác REST API (HackTim, GenzShop, Canboso, KhoMMO, v.v.)
 * Returns updated balance hoặc null nếu lỗi.
 */
async function refreshSupplierBalance(supplierId) {
  try {
    const headers = { "Content-Type": "application/json" };
    if (CRON_SECRET) headers["x-internal-secret"] = CRON_SECRET;
    const res = await fetch(`${APP_INTERNAL_URL}/api/admin/suppliers/${supplierId}/balance`, {
      method: "POST",
      headers,
    });
    if (res.ok) {
      const data = await res.json();
      return typeof data.balance === "number" ? data.balance : null;
    } else {
      const errText = await res.text().catch(() => "");
      console.warn(`[Daemon] refreshSupplierBalance(${supplierId}) HTTP ${res.status}:`, errText);
    }
  } catch (err) {
    console.warn(`[Daemon] refreshSupplierBalance(${supplierId}) failed:`, err.message);
  }
  return null;
}

/**
 * Refresh số dư của tất cả các nhà cung cấp (cả REST API và Telegram Bot).
 * - API suppliers: chạy đồng thời qua Promise.allSettled để có số dư sau 1s.
 * - Telegram Bot suppliers: chạy tuần tự với độ trễ ngắn 400ms để tránh flood MTProto.
 * Trả về Set chứa ID các NCC đã cào live thành công.
 */
function isRelevantOperationalSupplier(s) {
  if (s.type !== "TELEGRAM_BOT") return true;
  if (Array.isArray(s.mappings)) {
    return s.mappings.some((m) => m.product && m.product.isActive);
  }
  return false;
}

async function refreshAllSupplierBalances(suppliers, liveUpdatedSet = new Set()) {
  // 1. Refresh các NCC dạng REST API đồng thời (~1s)
  const apiSuppliers = suppliers.filter((s) => s.type !== "TELEGRAM_BOT");
  await Promise.allSettled(
    apiSuppliers.map(async (sup) => {
      const bal = await refreshSupplierBalance(sup.id);
      if (bal !== null) {
        sup.currentBalance = bal;
        liveUpdatedSet.add(sup.id);
      }
    })
  );

  // 2. Chỉ cào các NCC TELEGRAM_BOT nào THỰC SỰ còn sản phẩm đang bán (bỏ qua 8 bot *_TELE cũ đã sang API)
  const telegramSuppliers = suppliers.filter(
    (s) => s.type === "TELEGRAM_BOT" && isRelevantOperationalSupplier(s)
  );
  for (const sup of telegramSuppliers) {
    const bal = await refreshSupplierBalance(sup.id);
    if (bal !== null) {
      sup.currentBalance = bal;
      liveUpdatedSet.add(sup.id);
    }
    await new Promise((r) => setTimeout(r, 350));
  }

  return liveUpdatedSet;
}

// Giữ alias cho tương thích ngược
const refreshAllTelegramBalances = refreshAllSupplierBalances;

async function handleSupplierBalances() {
  const allActive = await prisma.supplier.findMany({
    where: { isActive: true },
    include: { mappings: { include: { product: true } } },
    orderBy: { type: "asc" },
  });
  const suppliers = allActive.filter(isRelevantOperationalSupplier);

  if (suppliers.length === 0) {
    return "Chưa có nhà cung cấp nào đang hoạt động.";
  }

  const liveUpdatedSet = new Set();
  await refreshAllSupplierBalances(suppliers, liveUpdatedSet);

  const nowStr = new Date().toLocaleTimeString("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });

  let text = `🏢 <b>DANH SÁCH &amp; SỐ DƯ NHÀ CUNG CẤP API:</b>\n<i>(Cập nhật lúc: ${nowStr})</i>\n\n`;
  for (const s of suppliers) {
    const isLive = liveUpdatedSet.has(s.id);
    const liveTag = isLive ? " ✅ <i>(vừa cào live)</i>" : " ⚠️ <i>(từ cache)</i>";
    text += `${getSupplierIcon(s.name, s.code)} <b>${escapeHtml(s.name)}</b> (<code>${escapeHtml(s.code)}</code>)\n`;
    text += `• Số dư ví: <b>${(s.currentBalance || 0).toLocaleString("vi-VN")}đ</b>${liveTag}\n`;
    if (s.depositAccountNo) {
      text += `• Ngân hàng nạp: <b>${escapeHtml(s.depositBankId || "MB")}</b> | STK: <code>${escapeHtml(s.depositAccountNo)}</code>\n`;
      text += `• Chủ TK: <b>${escapeHtml(s.depositAccountName || s.name)}</b>\n`;
      text += `• Cú pháp: <code>${escapeHtml(s.depositSyntax || "NAP " + ADMIN_CHAT_ID)}</code>\n`;
    } else {
      text += `• Nạp tiền: <i>${s.type && s.type.includes("API") ? "Nạp qua cổng API hoặc Bot đối tác" : "Xem chi tiết tại web NCC"}</i>\n`;
    }
    text += `• Sản phẩm liên kết: <b>${s.mappings.length}</b> sản phẩm\n\n`;
  }
  text += "👉 <i>Bấm <b>Nạp tiền</b> để tạo mã VietQR nạp tiền vào ví nguồn.</i>";
  return text;
}

function getSupplierIcon(name, code) {
  if (code.includes("XOAI") || name.includes("Xoài")) return "🥭";
  if (code.includes("KHOMMO") || name.includes("Kho MMO")) return "📦";
  if (code.includes("DSHOP") || name.includes("D-Shop") || name.includes("DShop")) return "🛍";
  if (code.includes("TOKI") || name.includes("Toki")) return "⚡";
  if (code.includes("DKEY") || name.includes("DKey")) return "🔑";
  if (code.includes("HXN") || name.includes("HXN")) return "✂️";
  if (code.includes("CHODAUMOI") || name.includes("Chợ Đầu Mối")) return "🏪";
  if (code.includes("HIHI") || name.includes("PQV")) return "🎁";
  if (code.includes("NGHIENTRICK") || name.includes("Nghiện")) return "𝔑";
  if (code.includes("GENZ") || name.includes("Genz")) return "⚡";
  return "🏢";
}

async function handleTopupMenu() {
  const allSuppliers = await prisma.supplier.findMany({
    where: { isActive: true },
    include: { mappings: { include: { product: { select: { isActive: true } } } } },
  });
  const suppliers = allSuppliers.filter(isRelevantOperationalSupplier);

  const buttons = suppliers.map((s) => [
    {
      text: `${getSupplierIcon(s.name, s.code)} ${s.name} (${(s.currentBalance || 0).toLocaleString("vi-VN")}đ)`,
      callback_data: `topup_sup:${s.code}`,
    },
  ]);
  buttons.push([{ text: "🔙 Về Menu", callback_data: "cmd:main_menu" }]);

  return {
    text: "💳 <b>CHỌN NHÀ CUNG CẤP CẦN NẠP TIỀN:</b>\n\nChọn nhà cung cấp bên dưới để lấy thông tin tài khoản và mã VietQR chuẩn:",
    keyboard: { inline_keyboard: buttons },
  };
}

function resolveVietQrBankBin(rawBankName) {
  const n = String(rawBankName || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  const map = {
    MB: "970422", MBBANK: "970422", QUANDOI: "970422",
    VCB: "970436", VIETCOMBANK: "970436",
    TCB: "970407", TECHCOMBANK: "970407",
    ACB: "970416",
    BIDV: "970418",
    CTG: "970415", VIETINBANK: "970415",
    VPB: "970432", VPBANK: "970432",
    TPB: "970423", TPBANK: "970423",
    STB: "970403", SACOMBANK: "970403",
    VBA: "970405", AGRIBANK: "970405",
    VIB: "970441",
    HDB: "970437", HDBANK: "970437",
    MSB: "970426",
    OCB: "970448",
    SHB: "970443",
    EIB: "970431", EXIMBANK: "970431",
    LPB: "970449", LPBANK: "970449",
    CAKE: "546034",
    TIMO: "963388",
  };
  if (map[n]) return map[n];
  for (const [k, bin] of Object.entries(map)) {
    if (n.includes(k)) return bin;
  }
  return rawBankName;
}

async function handleSendWithdrawalQR(chatId, withdrawalCode) {
  const w = await prisma.withdrawalRequest.findFirst({
    where: { OR: [{ withdrawalCode: withdrawalCode.toUpperCase() }, { id: withdrawalCode }] },
    include: { user: true },
  });
  if (!w) {
    await sendMessage(chatId, `❌ Không tìm thấy yêu cầu rút tiền <code>${escapeHtml(withdrawalCode)}</code>.`);
    return;
  }

  const bin = resolveVietQrBankBin(w.bankName);
  const memo = `THANH TOAN CTV ${w.withdrawalCode}`;
  const qrBuf = await generateVietQR(bin, w.accountNumber, w.accountName, w.amount, memo);
  const caption =
    `💸 <b>MÃ VIETQR TRẢ HOA HỒNG CTV (${escapeHtml(w.withdrawalCode)})</b>\n\n` +
    `👤 CTV: <b>${escapeHtml(w.user?.affiliateCode || w.user?.username || w.userId)}</b>\n` +
    `💵 Số tiền: <b>${w.amount.toLocaleString("vi-VN")}đ</b>\n` +
    `🏦 Ngân hàng: <b>${escapeHtml(w.bankName)}</b>\n` +
    `🔢 STK: <code>${escapeHtml(w.accountNumber)}</code>\n` +
    `🏷️ Chủ TK: <b>${escapeHtml(w.accountName)}</b>\n` +
    `📝 Nội dung: <code>${escapeHtml(memo)}</code>`;

  const kb = {
    inline_keyboard: [
      ...(w.status === "PENDING"
        ? [
            [{ text: `✅ Đã CK xong - Duyệt ${w.withdrawalCode}`, callback_data: `wth_ok:${w.withdrawalCode}` }],
            [{ text: `❌ Từ chối & Hoàn ví`, callback_data: `wth_no:${w.withdrawalCode}` }],
          ]
        : []),
      [{ text: "🔙 Về Menu", callback_data: "cmd:main_menu" }],
    ],
  };

  if (qrBuf) {
    await sendPhoto(chatId, qrBuf, `ctv_${w.withdrawalCode}.png`, caption, kb);
  } else {
    await sendMessage(chatId, caption, kb);
  }
}

function resolveSupplierTopupTarget(supplier) {
  const code = String(supplier?.code || "").trim().toUpperCase();
  const base = String(supplier?.baseUrl || "").trim();
  const combined = `${code} ${base}`.toLowerCase();

  const teleMap = {
    DKEY_API: "dkeyshop_bot",
    DKEY_TELE: "dkeyshop_bot",
    SHOPHXN_API: "ShopHXN_bot",
    SHOPHXN_TELE: "ShopHXN_bot",
    KHOMMO_API: "KhoMMO_Market_bot",
    KHOMMO_TELE: "KhoMMO_Market_bot",
    CHODAUMOI_API: "chodaumoi_bot",
    CHODAUMOI_TELE: "chodaumoi_bot",
    XOAINON_API: "shopxoainon_bot",
    XOAINON_TELE: "shopxoainon_bot",
    LOCKET_VN: "nghientrickshop_bot",
    NGHIENTRICK_TELE: "nghientrickshop_bot",
  };
  if (teleMap[code]) return { kind: "TELEGRAM_LIVE", botUsername: teleMap[code] };
  if (combined.includes("dkey")) return { kind: "TELEGRAM_LIVE", botUsername: "dkeyshop_bot" };
  if (combined.includes("hxn")) return { kind: "TELEGRAM_LIVE", botUsername: "ShopHXN_bot" };
  if (combined.includes("khommo")) return { kind: "TELEGRAM_LIVE", botUsername: "KhoMMO_Market_bot" };
  if (combined.includes("chodaumoi") || combined.includes("dbot")) return { kind: "TELEGRAM_LIVE", botUsername: "chodaumoi_bot" };
  if (combined.includes("xoainon")) return { kind: "TELEGRAM_LIVE", botUsername: "shopxoainon_bot" };
  if (combined.includes("nghientrick") || combined.includes("locket_vn")) return { kind: "TELEGRAM_LIVE", botUsername: "nghientrickshop_bot" };

  if (code === "GENZSHOP" || combined.includes("genzshop")) return { kind: "WEB", url: "https://genzshop.vn", label: "genzshop.vn" };
  if (code === "HACKTIM" || combined.includes("hacktim")) return { kind: "WEB", url: "https://hacktim.com", label: "hacktim.com" };
  if (code === "HACKLIKE17" || combined.includes("hacklike17")) return { kind: "WEB", url: "https://hacklike17.com", label: "hacklike17.com" };
  if (code === "CAIDAT_LOCKET" || combined.includes("caidat")) return { kind: "WEB", url: "https://caidat.xyz", label: "caidat.xyz" };

  const cleanBot = base.replace("tg://resolve?domain=", "").replace("@", "");
  if (cleanBot && !cleanBot.startsWith("http")) {
    return { kind: "STATIC_OR_BOT", botUsername: cleanBot };
  }
  return { kind: "STATIC_OR_BOT", botUsername: null };
}

async function handleTopupSupplier(supCode) {
  const supplier = await prisma.supplier.findFirst({
    where: { OR: [{ code: supCode }, { id: supCode }] },
  });

  if (!supplier) {
    return { text: `Không tìm thấy nhà cung cấp "${supCode}".`, keyboard: getMainKeyboard() };
  }

  const target = resolveSupplierTopupTarget(supplier);
  const amounts = [20000, 50000, 100000, 200000, 500000];
  const buttons = [];

  if (target.kind === "WEB") {
    buttons.push([{ text: `🌐 Mở cổng nạp ${target.label}`, url: target.url }]);
    buttons.push([{ text: "🔄 Kiểm tra số dư", callback_data: `check_balance:${supplier.code}` }]);
    buttons.push([{ text: "🔙 Quay lại danh sách NCC", callback_data: "cmd:topup_menu" }]);

    const text =
      `🌐 <b>NẠP TIỀN VÀO VÍ: ${escapeHtml(supplier.name)}</b>\n\n` +
      `• Số dư hiện tại: <b>${(supplier.currentBalance || 0).toLocaleString("vi-VN")}đ</b>\n` +
      `• Hình thức nạp: <b>Nạp trực tiếp trên website ${escapeHtml(target.label)}</b>\n\n` +
      `👉 <i>Bấm nút bên dưới để mở cổng nạp của NCC, nạp xong bấm Kiểm tra số dư!</i>`;
    return { text, keyboard: { inline_keyboard: buttons } };
  }

  buttons.push(
    amounts.slice(0, 3).map((a) => ({
      text: target.kind === "TELEGRAM_LIVE" ? `📸 Lấy QR ${a / 1000}k` : `⚡ QR ${a / 1000}k`,
      callback_data: `topup_amt:${supplier.code}:${a}`,
    })),
    amounts.slice(3).map((a) => ({
      text: target.kind === "TELEGRAM_LIVE" ? `📸 Lấy QR ${a / 1000}k` : `⚡ QR ${a / 1000}k`,
      callback_data: `topup_amt:${supplier.code}:${a}`,
    }))
  );

  const actionRow = [];
  if (target.botUsername) {
    actionRow.push({ text: `🤖 Mở @${target.botUsername}`, url: `https://t.me/${target.botUsername}` });
  }
  actionRow.push({ text: "🔄 Kiểm tra số dư", callback_data: `check_balance:${supplier.code}` });
  buttons.push(actionRow);
  buttons.push([{ text: "🔙 Quay lại danh sách NCC", callback_data: "cmd:topup_menu" }]);

  const text =
    target.kind === "TELEGRAM_LIVE"
      ? `💳 <b>NẠP TIỀN VÀO VÍ: ${escapeHtml(supplier.name)}</b>\n\n` +
        `🤖 Bot NCC: <b>@${escapeHtml(target.botUsername)}</b>\n` +
        `• Số dư hiện tại: <b>${(supplier.currentBalance || 0).toLocaleString("vi-VN")}đ</b>\n` +
        `• Cơ chế nạp: <b>Lấy ảnh QR / Link PayOS trực tiếp từ Telegram NCC</b> (đúng mã giao dịch &amp; số tiền lẻ tự động)\n\n` +
        `👉 <b>Bấm chọn mệnh giá bên dưới để bot tự nhắn @${escapeHtml(target.botUsername)} và chuyển ngay ảnh QR thật sang cho bạn:</b>`
      : `💳 <b>NẠP TIỀN VÀO VÍ: ${escapeHtml(supplier.name)}</b>\n\n` +
        (target.botUsername ? `🤖 Bot NCC: @${escapeHtml(target.botUsername)}\n` : "") +
        `• Số dư hiện tại: <b>${(supplier.currentBalance || 0).toLocaleString("vi-VN")}đ</b>\n` +
        `• Ngân hàng nạp: <b>${escapeHtml(supplier.depositBankId || "Chưa cấu hình")}</b>\n` +
        `• Số tài khoản: <code>${escapeHtml(supplier.depositAccountNo || "Chưa có")}</code>\n` +
        `• Chủ tài khoản: <b>${escapeHtml(supplier.depositAccountName || "NCC")}</b>\n` +
        `• Cú pháp: <code>${escapeHtml(supplier.depositSyntax || "Chưa có")}</code>\n\n` +
        `👉 <b>Bấm chọn mệnh giá bên dưới để tạo mã VietQR nạp tức thì:</b>`;

  return { text, keyboard: { inline_keyboard: buttons } };
}

async function handleSendTopupQR(chatId, supCode, amount, orderCode) {
  const supplier = await prisma.supplier.findFirst({
    where: { OR: [{ code: supCode }, { id: supCode }] },
  });

  if (!supplier) {
    await sendMessage(chatId, `Không tìm thấy nhà cung cấp "${escapeHtml(supCode)}".`);
    return;
  }

  const target = resolveSupplierTopupTarget(supplier);
  const waitMsg =
    target.kind === "TELEGRAM_LIVE"
      ? `⏳ Đang nhắn trực tiếp <b>@${escapeHtml(target.botUsername)}</b> lấy ảnh QR nạp <b>${amount.toLocaleString("vi-VN")}đ</b> cho <b>${escapeHtml(supplier.name)}</b> (chờ ~5–10 giây)...`
      : `⏳ Đang tạo thông tin nạp <b>${amount.toLocaleString("vi-VN")}đ</b> cho <b>${escapeHtml(supplier.name)}</b>...`;
  await sendMessage(chatId, waitMsg);

  try {
    await callAssistantHubApi(
      "send_supplier_topup_qr",
      {
        chat_id: String(chatId),
        supplier_code: supplier.code,
        amount,
        order_code: orderCode || undefined,
      },
      60000
    );
  } catch (err) {
    const kbRows = [];
    if (target.botUsername) {
      kbRows.push([{ text: `🤖 Mở @${target.botUsername} lấy QR`, url: `https://t.me/${target.botUsername}` }]);
    }
    if (target.url) {
      kbRows.push([{ text: `🌐 Mở ${target.label}`, url: target.url }]);
    }
    kbRows.push([
      { text: "🔄 Thử lại", callback_data: `topup_amt:${supplier.code}:${amount}` },
      { text: "🔙 Về Menu", callback_data: "cmd:main_menu" },
    ]);
    await sendMessage(
      chatId,
      `⚠️ <b>Chưa lấy được ảnh QR tự động cho ${escapeHtml(supplier.name)}:</b>\n<i>${escapeHtml(err.message)}</i>`,
      { inline_keyboard: kbRows }
    );
  }
}

async function handleSetDeposit(text) {
  const parts = text.replace(/^\/set_deposit\s+/i, "").trim().split(/\s+/);
  if (parts.length < 3) {
    return (
      `ℹ️ <b>HƯỚNG DẪN CẤU HÌNH STK NẠP NCC:</b>\n\n` +
      `Cú pháp:\n<code>/set_deposit &lt;MÃ_NCC&gt; &lt;STK&gt; &lt;NGÂN_HÀNG&gt; &lt;CHỦ_TK&gt; [CÚ_PHÁP]</code>\n\n` +
      `Ví dụ:\n<code>/set_deposit &lt;CODE&gt; &lt;STK&gt; MB &lt;TEN_CHU_TK&gt; NAP &lt;ID&gt;</code>`
    );
  }

  const [supCode, accountNo, bankId, accountName, ...syntaxParts] = parts;
  const syntax = syntaxParts.length > 0 ? syntaxParts.join(" ") : `NAP ${ADMIN_CHAT_ID}`;

  const sup = await prisma.supplier.findFirst({
    where: { OR: [{ code: supCode }, { id: supCode }] },
  });

  if (!sup) {
    return `Không tìm thấy nhà cung cấp có mã "${supCode}".`;
  }

  const cleanName = (accountName || "").replace(/_/g, " ");
  await prisma.supplier.update({
    where: { id: sup.id },
    data: {
      depositBankId: bankId.toUpperCase(),
      depositAccountNo: accountNo,
      depositAccountName: cleanName,
      depositSyntax: syntax,
    },
  });

  return (
    `✅ <b>ĐÃ CẬP NHẬT THÔNG TIN NẠP TIỀN CHO ${sup.name}:</b>\n\n` +
    `• Mã NCC: <code>${sup.code}</code>\n` +
    `• Ngân hàng: <b>${bankId.toUpperCase()}</b>\n` +
    `• Số tài khoản: <code>${accountNo}</code>\n` +
    `• Chủ tài khoản: <b>${cleanName}</b>\n` +
    `• Cú pháp nạp: <code>${syntax}</code>\n\n` +
    `👉 <i>Mọi mã VietQR tạo sau này sẽ tự động gắn thông tin trên!</i>`
  );
}

let lastBalanceCheckTime = 0;
async function checkBalanceFluctuations() {
  const now = Date.now();
  if (now - lastBalanceCheckTime < 40000) return;
  lastBalanceCheckTime = now;

  try {
    const suppliers = await prisma.supplier.findMany({
      where: { isActive: true },
    });

    for (const sup of suppliers) {
      if (sup.lastNotifiedBalance !== null && sup.lastNotifiedBalance !== undefined) {
        if (sup.currentBalance !== sup.lastNotifiedBalance) {
          const diff = sup.currentBalance - sup.lastNotifiedBalance;
          const isDeposit = diff > 0;
          const alertMsg = isDeposit
            ? `🟢 <b>BIẾN ĐỘNG SỐ DƯ NCC (TIỀN VÀO)</b>\n\n` +
              `🏢 Nhà cung cấp: <b>${sup.name}</b>\n` +
              `➕ Tiền nạp vào: <b>+${diff.toLocaleString("vi-VN")}đ</b>\n` +
              `💰 Số dư hiện tại: <b>${sup.currentBalance.toLocaleString("vi-VN")}đ</b>\n` +
              `⏰ Thời gian: ${new Date().toLocaleTimeString("vi-VN")}`
            : `🔴 <b>BIẾN ĐỘNG SỐ DƯ NCC (TIỀN RA)</b>\n\n` +
              `🏢 Nhà cung cấp: <b>${sup.name}</b>\n` +
              `➖ Trừ tiền mua hàng: <b>${diff.toLocaleString("vi-VN")}đ</b>\n` +
              `💰 Số dư còn lại: <b>${sup.currentBalance.toLocaleString("vi-VN")}đ</b>\n` +
              `⏰ Thời gian: ${new Date().toLocaleTimeString("vi-VN")}`;

          if (ADMIN_CHAT_ID) {
            await sendMessage(ADMIN_CHAT_ID, alertMsg, {
              inline_keyboard: [
                [
                  { text: "💳 Nạp thêm tiền", callback_data: `topup_sup:${sup.code}` },
                  { text: "🏢 Tất cả số dư", callback_data: "cmd:supplier_balances" },
                ],
              ],
            });
          }

          await prisma.supplier.update({
            where: { id: sup.id },
            data: { lastNotifiedBalance: sup.currentBalance },
          });
        }
      } else {
        await prisma.supplier.update({
          where: { id: sup.id },
          data: { lastNotifiedBalance: sup.currentBalance },
        });
      }
    }
  } catch (err) {
    console.warn("[AssistantDaemon] Error checking balance fluctuations:", err.message);
  }
}

// -----------------------------------------------------------------------------
// MULTI-SUPPLIER HUB API BRIDGE & CHAT STATE
// -----------------------------------------------------------------------------

const chatHistoryMap = new Map();
const pendingPromptMap = new Map();

function pushChatHistory(chatId, role, text) {
  const key = String(chatId);
  const entry = chatHistoryMap.get(key) || { updatedAt: 0, turns: [] };
  if (Date.now() - entry.updatedAt > 30 * 60 * 1000) {
    entry.turns = [];
  }
  entry.updatedAt = Date.now();
  entry.turns.push({ role, text: String(text || "").slice(0, 600) });
  if (entry.turns.length > 6) {
    entry.turns = entry.turns.slice(-6);
  }
  chatHistoryMap.set(key, entry);
}

async function callAssistantHubApi(action, payload = {}, timeoutMs = 90000) {
  const headers = { "Content-Type": "application/json" };
  if (CRON_SECRET) headers["x-internal-secret"] = CRON_SECRET;

  const effectiveTimeout = action === "sync_suppliers" ? Math.max(timeoutMs, 120000) : timeoutMs;
  const res = await fetch(`${APP_INTERNAL_URL}/api/admin/assistant`, {
    method: "POST",
    headers,
    body: JSON.stringify({ action, payload }),
    signal: AbortSignal.timeout(effectiveTimeout),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data || data.success === false) {
    throw new Error(data?.error || data?.text || `Assistant Hub HTTP ${res.status}`);
  }
  return data;
}

// -----------------------------------------------------------------------------
// GEMINI FLASH AI WITH MULTI-SUPPLIER FUNCTION CALLING
// -----------------------------------------------------------------------------

const TOOLS_DECLARATION = [
  {
    function_declarations: [
      {
        name: "discover_new_products",
        description:
          "ƯU TIÊN SỐ 1 KHI CHỦ SHOP NÓI 'quét các nguồn NCC xem có hàng mới không' hoặc 'quét các nguồn NCC qua API rồi thêm sản phẩm mới': Quét toàn bộ NCC API đang bật (XOAINON_API, DKEY_API, SHOPHXN_API, CHODAUMOI_API, KHOMMO_API, LOCKET_VN...) để phát hiện các SẢN PHẨM MỚI đang còn kho mà CHƯA BÁN trên web (tự động loại bỏ 3.500 dịch vụ SMM 1đ và dòng rác/test). Nếu chủ shop có ý bảo 'quét rồi thêm/đăng sản phẩm mới luôn', ĐẶT auto_publish=true để hệ thống tự động đăng hàng loạt lên web chuẩn White-Label & giá CTV!",
        parameters: {
          type: "OBJECT",
          properties: {
            query: { type: "STRING", description: "Từ khóa ngách nếu chủ shop chỉ định (vd 'vpn', 'spotify', 'claude', 'mail'). Để trống để quét mọi hàng mới." },
            supplier_query: { type: "STRING", description: "Mã/tên 1 NCC cụ thể nếu chủ shop chỉ định (tùy chọn)" },
            auto_publish: { type: "BOOLEAN", description: "true nếu chủ shop yêu cầu quét VÀ THÊM / ĐĂNG sản phẩm mới lên web luôn; false nếu chỉ bảo quét liệt kê xem trước" },
            batch_limit: { type: "NUMBER", description: "Số lượng sản phẩm mới tự thêm hoặc hiển thị mỗi đợt (mặc định 6, tối đa 20)" },
            include_smm: { type: "BOOLEAN", description: "true chỉ khi chủ shop yêu cầu tìm kênh buff MXH/SMM mới" },
            include_raw_mmo: { type: "BOOLEAN", description: "true khi chủ shop muốn quét cả mail/hotmail/proxy/clone nguyên liệu" },
          },
        },
      },
      {
        name: "search_supplier_catalog",
        description:
          "Tìm kiếm hoặc so sánh sản phẩm/kênh trên TẤT CẢ nhà cung cấp đang bật (HACKTIM, HACKLIKE17, DKEY_API, SHOPHXN_API, KHOMMO_API, XOAINON_API, LOCKET_VN, CAIDAT_LOCKET, CHODAUMOI_API) hoặc lọc theo 1 NCC.",
        parameters: {
          type: "OBJECT",
          properties: {
            query: { type: "STRING", description: "Từ khóa hoặc mã ID sản phẩm" },
            supplier_query: { type: "STRING", description: "Tên hoặc mã NCC cần lọc (tùy chọn)" },
            limit: { type: "NUMBER", description: "Số kết quả tối đa (mặc định 8)" },
            only_in_stock: { type: "BOOLEAN", description: "true nếu chỉ lấy món còn hàng" },
          },
        },
      },
      {
        name: "preview_add_product",
        description:
          "Tạo bản xem trước (Preview) thêm sản phẩm/kênh mới từ bất kỳ NCC nào (hoặc supplier_query='MANUAL' cho kho tự tạo), tự chuẩn hóa White-Label & giá CTV-safe.",
        parameters: {
          type: "OBJECT",
          properties: {
            supplier_query: { type: "STRING", description: "Tên/mã NCC hoặc MANUAL" },
            supplier_product_code: { type: "STRING", description: "Mã/ID dịch vụ hoặc sản phẩm ở nguồn" },
            custom_price: { type: "NUMBER", description: "Giá bán lẻ VND (tùy chọn)" },
            custom_title: { type: "STRING", description: "Tên white-label mong muốn (tùy chọn)" },
            min_quantity: { type: "NUMBER", description: "Số lượng tối thiểu" },
            max_quantity: { type: "NUMBER", description: "Số lượng tối đa" },
            cost_vnd: { type: "NUMBER", description: "Giá vốn VND (khi MANUAL)" },
            auto_publish: { type: "BOOLEAN", description: "true chỉ khi chủ shop nói đăng ngay không cần preview" },
          },
          required: ["supplier_query"],
        },
      },
      {
        name: "edit_product_draft",
        description: "Sửa giá, tên, min hoặc max của một bản nháp đang preview",
        parameters: {
          type: "OBJECT",
          properties: {
            draft_id: { type: "STRING", description: "Mã bản nháp" },
            price: { type: "NUMBER", description: "Giá bán mới VND" },
            title: { type: "STRING", description: "Tên mới" },
            min_quantity: { type: "NUMBER", description: "Min mới" },
            max_quantity: { type: "NUMBER", description: "Max mới" },
          },
          required: ["draft_id"],
        },
      },
      {
        name: "publish_product_draft",
        description: "Đăng bản nháp đang preview lên web chính thức",
        parameters: {
          type: "OBJECT",
          properties: { draft_id: { type: "STRING", description: "Mã bản nháp" } },
          required: ["draft_id"],
        },
      },
      {
        name: "bind_product_supplier",
        description: "Đấu nối hoặc đổi nhà cung cấp + mã dịch vụ nguồn cho sản phẩm đã tồn tại trên web (tự bật priceLock)",
        parameters: {
          type: "OBJECT",
          properties: {
            product_query: { type: "STRING", description: "Tên hoặc slug sản phẩm trên web" },
            supplier_query: { type: "STRING", description: "Mã/tên NCC mới" },
            supplier_product_code: { type: "STRING", description: "Mã sản phẩm bên NCC mới" },
            new_price: { type: "NUMBER", description: "Giá bán lẻ mới VND (tùy chọn)" },
          },
          required: ["product_query", "supplier_query", "supplier_product_code"],
        },
      },
      {
        name: "update_product_info",
        description: "Cập nhật thông tin sản phẩm trên web: giá bán, giá gốc, giá CTV, tên, mô tả, min/max, trạng thái ẩn/hiện",
        parameters: {
          type: "OBJECT",
          properties: {
            product_query: { type: "STRING", description: "Tên hoặc slug sản phẩm" },
            price: { type: "NUMBER", description: "Giá bán lẻ mới VND" },
            original_price: { type: "NUMBER", description: "Giá gốc gạch ngang VND" },
            reseller_price: { type: "NUMBER", description: "Giá CTV mới VND" },
            title: { type: "STRING", description: "Tên mới" },
            description: { type: "STRING", description: "Mô tả mới" },
            min_quantity: { type: "NUMBER", description: "Min mới" },
            max_quantity: { type: "NUMBER", description: "Max mới" },
            is_active: { type: "BOOLEAN", description: "true mở bán, false ẩn" },
          },
          required: ["product_query"],
        },
      },
      {
        name: "configure_product_advanced",
        description:
          "Cấu hình nâng cao sản phẩm: bật/tắt chia nhỏ đơn SMM (splitOrder chunkSize như 10 fl/đơn), khóa giá (priceLock), autoSync, hoặc thêm/xóa nguồn dự phòng failover (alternativeSuppliers)",
        parameters: {
          type: "OBJECT",
          properties: {
            product_query: { type: "STRING", description: "Tên hoặc slug sản phẩm" },
            split_enabled: { type: "BOOLEAN", description: "true bật chia nhỏ đơn, false tắt" },
            split_chunk_size: { type: "NUMBER", description: "Số lượng mỗi đơn con (vd 10)" },
            split_min_chunk: { type: "NUMBER", description: "Min mỗi đơn con (vd 5)" },
            split_max_chunk: { type: "NUMBER", description: "Max mỗi đơn con (vd 500)" },
            price_lock: { type: "BOOLEAN", description: "Khóa giá bán lẻ" },
            auto_sync: { type: "BOOLEAN", description: "Bật/tắt auto-sync tồn kho" },
            add_alt_supplier_code: { type: "STRING", description: "Mã NCC dự phòng muốn thêm" },
            add_alt_product_code: { type: "STRING", description: "Mã SP bên NCC dự phòng" },
            add_alt_price: { type: "NUMBER", description: "Giá nhập dự kiến nguồn dự phòng" },
            clear_alt_suppliers: { type: "BOOLEAN", description: "true để xóa hết nguồn dự phòng" },
          },
          required: ["product_query"],
        },
      },
      {
        name: "delete_product",
        description: "Xóa sản phẩm khỏi web (tự động ẩn mềm nếu đã có lịch sử đơn hàng)",
        parameters: {
          type: "OBJECT",
          properties: { product_query: { type: "STRING", description: "Tên, slug hoặc ID sản phẩm" } },
          required: ["product_query"],
        },
      },
      {
        name: "update_product_price",
        description: "Cập nhật nhanh giá bán lẻ hoặc giá CTV của sản phẩm trên web",
        parameters: {
          type: "OBJECT",
          properties: {
            product_name: { type: "STRING", description: "Tên hoặc slug sản phẩm" },
            new_price: { type: "NUMBER", description: "Giá bán lẻ mới bằng VND" },
            new_reseller_price: { type: "NUMBER", description: "Giá CTV mới bằng VND (tùy chọn)" },
          },
          required: ["product_name", "new_price"],
        },
      },
      {
        name: "toggle_product_status",
        description: "Bật hoặc tắt mở bán sản phẩm trên web",
        parameters: {
          type: "OBJECT",
          properties: {
            product_name: { type: "STRING", description: "Tên hoặc slug sản phẩm" },
            is_active: { type: "BOOLEAN", description: "true để mở bán, false để tạm ẩn" },
          },
          required: ["product_name", "is_active"],
        },
      },
      {
        name: "add_stock_keys",
        description: "Nạp danh sách key, tài khoản hoặc link vào kho local của sản phẩm",
        parameters: {
          type: "OBJECT",
          properties: {
            product_query: { type: "STRING", description: "Tên hoặc slug sản phẩm" },
            keys_text: { type: "STRING", description: "Danh sách mỗi dòng 1 key/tài khoản" },
          },
          required: ["product_query", "keys_text"],
        },
      },
      {
        name: "list_products",
        description: "Liệt kê sản phẩm trên web kèm giá bán, nguồn nhập, CTV và kho",
        parameters: {
          type: "OBJECT",
          properties: { search: { type: "STRING", description: "Từ khóa lọc sản phẩm" } },
        },
      },
      {
        name: "get_revenue_report",
        description: "Xem thống kê doanh thu và đơn hàng",
        parameters: {
          type: "OBJECT",
          properties: {
            period: { type: "STRING", enum: ["today", "yesterday", "week", "month"] },
          },
          required: ["period"],
        },
      },
      {
        name: "handle_stock_summary",
        description: "Kiểm tra tồn kho thời gian thực của các sản phẩm",
        parameters: {
          type: "OBJECT",
          properties: { page: { type: "NUMBER", description: "Số trang (mặc định 1)" } },
        },
      },
      {
        name: "list_orders",
        description: "Liệt kê danh sách đơn hàng theo trạng thái (lỗi, đang đợi thủ công, đang xử lý, đã thanh toán)",
        parameters: {
          type: "OBJECT",
          properties: {
            filter: { type: "STRING", enum: ["attention", "error", "pending_manual", "paid", "all"] },
          },
        },
      },
      {
        name: "lookup_order",
        description: "Tra cứu thông tin đơn hàng theo mã đơn ORD...",
        parameters: {
          type: "OBJECT",
          properties: { order_code: { type: "STRING", description: "Mã đơn hàng" } },
          required: ["order_code"],
        },
      },
      {
        name: "retry_order",
        description: "Thử đẩy lại cấp phát tự động cho đơn hàng bị lỗi hoặc treo",
        parameters: {
          type: "OBJECT",
          properties: { order_code: { type: "STRING", description: "Mã đơn ORD..." } },
          required: ["order_code"],
        },
      },
      {
        name: "manual_fulfill_order",
        description: "Giao tay key/tài khoản/link cho đơn hàng đang chờ xử lý",
        parameters: {
          type: "OBJECT",
          properties: {
            order_code: { type: "STRING", description: "Mã đơn ORD..." },
            secrets: { type: "STRING", description: "Nội dung bàn giao cho khách (mỗi dòng 1 mục)" },
            note: { type: "STRING", description: "Ghi chú thêm" },
          },
          required: ["order_code", "secrets"],
        },
      },
      {
        name: "manual_confirm_order",
        description: "Duyệt xác nhận thanh toán thủ công cho đơn chưa thanh toán (khách CK sai cú pháp) và tự giao hàng",
        parameters: {
          type: "OBJECT",
          properties: {
            order_code: { type: "STRING", description: "Mã đơn ORD..." },
            note: { type: "STRING", description: "Ghi chú đối soát" },
          },
          required: ["order_code"],
        },
      },
      {
        name: "refund_order_to_wallet",
        description: "Hoàn tiền đơn hàng đã thanh toán về lại ví của khách trên web",
        parameters: {
          type: "OBJECT",
          properties: {
            order_code: { type: "STRING", description: "Mã đơn ORD..." },
            reason: { type: "STRING", description: "Lý do hoàn tiền" },
          },
          required: ["order_code"],
        },
      },
      {
        name: "set_order_pending_manual",
        description: "Chuyển đơn hàng sang trạng thái Đang đợi xử lý (PENDING_MANUAL)",
        parameters: {
          type: "OBJECT",
          properties: { order_code: { type: "STRING", description: "Mã đơn hàng ORD..." } },
        },
      },
      {
        name: "list_reconciliations",
        description: "Xem các giao dịch ngân hàng bị lệch tiền, quá hạn hoặc sai nội dung cần đối soát",
        parameters: { type: "OBJECT", properties: {} },
      },
      {
        name: "resolve_reconciliation",
        description: "Xử lý một giao dịch đối soát ngân hàng (MATCH_AND_FULFILL, MARK_REFUNDED, DISMISS)",
        parameters: {
          type: "OBJECT",
          properties: {
            transaction_id: { type: "STRING", description: "Mã giao dịch hoặc ID" },
            resolution: { type: "STRING", enum: ["MATCH_AND_FULFILL", "MARK_REFUNDED", "DISMISS"] },
            order_code: { type: "STRING", description: "Mã đơn ORD... cần khớp" },
            note: { type: "STRING", description: "Ghi chú" },
          },
          required: ["transaction_id", "resolution"],
        },
      },
      {
        name: "list_withdrawals",
        description: "Xem danh sách yêu cầu rút tiền CTV (PENDING, APPROVED, REJECTED, ALL)",
        parameters: {
          type: "OBJECT",
          properties: {
            status: { type: "STRING", enum: ["PENDING", "APPROVED", "REJECTED", "ALL"] },
          },
        },
      },
      {
        name: "resolve_withdrawal",
        description: "Duyệt (APPROVE) hoặc Từ chối & hoàn ví (REJECT) yêu cầu rút tiền CTV theo mã WTH...",
        parameters: {
          type: "OBJECT",
          properties: {
            withdrawal_code: { type: "STRING", description: "Mã yêu cầu rút WTH..." },
            decision: { type: "STRING", enum: ["APPROVE", "REJECT"] },
            note: { type: "STRING", description: "Ghi chú" },
          },
          required: ["withdrawal_code", "decision"],
        },
      },
      {
        name: "list_affiliates",
        description: "Xem danh sách Cộng tác viên (CTV), tổng đơn giới thiệu, hoa hồng và số dư",
        parameters: {
          type: "OBJECT",
          properties: { search: { type: "STRING", description: "Tìm theo mã CTV hoặc username" } },
        },
      },
      {
        name: "search_users",
        description: "Tìm kiếm thành viên/khách hàng trên web, xem số dư ví, tổng nạp và số đơn",
        parameters: {
          type: "OBJECT",
          properties: { search: { type: "STRING", description: "Username hoặc email khách hàng" } },
        },
      },
      {
        name: "adjust_user_balance",
        description: "Cộng hoặc trừ tiền ví của thành viên trên web (+50000 để cộng, -20000 để trừ)",
        parameters: {
          type: "OBJECT",
          properties: {
            user_query: { type: "STRING", description: "Username, email hoặc ID thành viên" },
            amount: { type: "NUMBER", description: "Số tiền VND (+ cộng, - trừ)" },
            reason: { type: "STRING", description: "Lý do điều chỉnh ví" },
          },
          required: ["user_query", "amount"],
        },
      },
      {
        name: "list_coupons",
        description: "Xem danh sách mã giảm giá khuyến mãi trên web",
        parameters: {
          type: "OBJECT",
          properties: { only_active: { type: "BOOLEAN", description: "true chỉ xem mã đang bật" } },
        },
      },
      {
        name: "create_coupon",
        description: "Tạo mã giảm giá mới (PERCENT % hoặc FIXED VND)",
        parameters: {
          type: "OBJECT",
          properties: {
            code: { type: "STRING", description: "Mã code (vd SALE10)" },
            type: { type: "STRING", enum: ["PERCENT", "FIXED"] },
            value: { type: "NUMBER", description: "Giá trị giảm" },
            min_order_value: { type: "NUMBER", description: "Đơn tối thiểu VND" },
            max_discount: { type: "NUMBER", description: "Giảm tối đa VND" },
            usage_limit: { type: "NUMBER", description: "Giới hạn lượt dùng" },
            expires_days: { type: "NUMBER", description: "Số ngày hiệu lực" },
          },
          required: ["code", "value"],
        },
      },
      {
        name: "manage_coupon",
        description: "Bật (ENABLE), tắt (DISABLE) hoặc xóa (DELETE) mã giảm giá",
        parameters: {
          type: "OBJECT",
          properties: {
            code: { type: "STRING", description: "Mã giảm giá" },
            operation: { type: "STRING", enum: ["ENABLE", "DISABLE", "DELETE"] },
          },
          required: ["code", "operation"],
        },
      },
      {
        name: "manage_supplier",
        description: "Bật/tắt nhà cung cấp, cập nhật API key/URL hoặc thêm nhà cung cấp mới",
        parameters: {
          type: "OBJECT",
          properties: {
            supplier_code: { type: "STRING", description: "Mã NCC (vd DKEY_API, HACKTIM...)" },
            is_active: { type: "BOOLEAN", description: "true bật, false tắt" },
            api_key: { type: "STRING", description: "API Key mới" },
            api_secret: { type: "STRING", description: "API Secret / tỷ giá mới" },
            base_url: { type: "STRING", description: "Base URL mới" },
            name: { type: "STRING", description: "Tên hiển thị NCC" },
            type: { type: "STRING", description: "Loại adapter (khi tạo mới)" },
          },
          required: ["supplier_code"],
        },
      },
      {
        name: "codex_status",
        description: "Kiểm tra số dư quỹ ModelAPI / Codex, số lượng key khách và các đơn nạp Codex cần đối soát",
        parameters: { type: "OBJECT", properties: {} },
      },
      {
        name: "retry_codex_order",
        description: "Chạy nạp lại Credit Codex cho đơn hàng Codex bị lỗi hoặc RECONCILE_REQUIRED",
        parameters: {
          type: "OBJECT",
          properties: { order_code: { type: "STRING", description: "Mã đơn ORD..." } },
          required: ["order_code"],
        },
      },
      {
        name: "locket_auto_status",
        description: "Xem trạng thái worker Locket Gold Auto 24/7 và nhật ký gần nhất",
        parameters: { type: "OBJECT", properties: {} },
      },
      {
        name: "locket_auto_control",
        description: "Bật (START), tắt (STOP), kích ngay 1 lần (TRIGGER_NOW) hoặc cập nhật cấu hình Locket Auto",
        parameters: {
          type: "OBJECT",
          properties: {
            operation: { type: "STRING", enum: ["START", "STOP", "TRIGGER_NOW", "UPDATE_CONFIG"] },
            target_username: { type: "STRING", description: "Username Locket mục tiêu" },
            gold_pass_url: { type: "STRING", description: "Link GoldPass mới" },
            interval_seconds: { type: "NUMBER", description: "Chu kỳ kích (giây)" },
          },
          required: ["operation"],
        },
      },
      {
        name: "trigger_supplier_sync",
        description: "Chạy đồng bộ tồn kho và giá thực tế từ tất cả nhà cung cấp ngay lập tức",
        parameters: { type: "OBJECT", properties: {} },
      },
      {
        name: "get_supplier_balances",
        description: "Xem danh sách và số dư ví tại tất cả các nhà cung cấp API đang dùng",
        parameters: { type: "OBJECT", properties: {} },
      },
      {
        name: "list_suppliers",
        description: "Xem danh sách nhanh mã NCC, loại kết nối và số sản phẩm liên kết",
        parameters: { type: "OBJECT", properties: {} },
      },
    ],
  },
];

const SYSTEM_PROMPT = `
Bạn là Trợ lý Quản trị Cửa hàng Toàn diện 100% (AI Store Manager) của KhoDee MMO Hub (daitruongstore.fly.dev).
Bạn trao đổi trực tiếp với Chủ Shop qua Telegram và có đầy đủ 100% quyền quản trị tương đương Web Admin:
- Quét & Tự thêm hàng mới từ NCC: discover_new_products (LUÔN gọi công cụ này thay vì search_supplier_catalog khi chủ shop bảo "quét các nguồn NCC", "xem NCC có hàng gì mới", "quét rồi thêm sản phẩm mới"; nếu chủ shop muốn thêm luôn thì truyền auto_publish=true!).
- Nguồn & Sản phẩm: search_supplier_catalog (khi tìm 1 từ khóa/mã cụ thể), preview_add_product, edit_product_draft, publish_product_draft, bind_product_supplier, update_product_info, configure_product_advanced (chia nhỏ đơn SMM splitOrder, khóa giá priceLock, thêm/xóa nguồn dự phòng failover), delete_product, update_product_price, toggle_product_status, add_stock_keys, list_products, handle_stock_summary.
- Đơn hàng & Đối soát: list_orders, lookup_order, retry_order, manual_fulfill_order, manual_confirm_order (duyệt TT tay), refund_order_to_wallet (hoàn tiền về ví khách), set_order_pending_manual, list_reconciliations, resolve_reconciliation.
- CTV, Thành viên & Coupon: list_withdrawals, resolve_withdrawal (APPROVE/REJECT lệnh rút WTH...), list_affiliates, search_users, adjust_user_balance (cộng/trừ ví khách), list_coupons, create_coupon, manage_coupon.
- NCC & Hệ thống: get_revenue_report, trigger_supplier_sync, get_supplier_balances, list_suppliers, manage_supplier, codex_status, retry_codex_order, locket_auto_status, locket_auto_control.
Nếu chủ shop yêu cầu nhiều việc trong cùng 1 tin nhắn, hãy gọi ĐẦY ĐỦ tất cả các Function Tool tương ứng trong cùng lượt trả lời. Trả lời ngắn gọn bằng tiếng Việt.
`;

async function executeDaemonToolCall(fnName, args) {
  if (fnName === "update_product_price") {
    const result = await handleUpdatePrice(args.product_name, args.new_price, args.new_reseller_price);
    return { text: result.message };
  }
  if (fnName === "toggle_product_status") {
    const result = await handleToggleStatus(args.product_name, args.is_active);
    return { text: result.message };
  }
  if (fnName === "get_revenue_report") {
    return { text: await handleRevenue(args.period || "today") };
  }
  if (fnName === "handle_stock_summary") {
    return await handleStockSummary(args.page || 1);
  }
  if (fnName === "lookup_order") {
    const result = await handleViewOrder(args.order_code);
    return result.success ? { text: result.text, keyboard: result.keyboard } : { text: result.message };
  }
  if (fnName === "set_order_pending_manual") {
    return { text: await handleSetOrderPendingManual(args.order_code) };
  }
  if (fnName === "trigger_supplier_sync") {
    const result = await callAssistantHubApi("sync_suppliers", {});
    return { text: result.text };
  }
  if (fnName === "get_supplier_balances") {
    const textBalances = await handleSupplierBalances();
    return {
      text: textBalances,
      keyboard: {
        inline_keyboard: [
          [
            { text: "💳 Nạp tiền NCC", callback_data: "cmd:topup_menu" },
            { text: "🔙 Về Menu", callback_data: "cmd:main_menu" },
          ],
        ],
      },
    };
  }

  const hubActionMap = {
    discover_new_products: "discover_new_products",
    search_supplier_catalog: "search_supplier_catalog",
    preview_add_product: "preview_add_product",
    edit_product_draft: "edit_draft",
    publish_product_draft: "publish_draft",
    bind_product_supplier: "bind_product_supplier",
    update_product_info: "update_product",
    configure_product_advanced: "configure_product_advanced",
    delete_product: "delete_product",
    add_stock_keys: "add_stock_keys",
    list_products: "list_products",
    list_orders: "list_orders",
    retry_order: "retry_order",
    manual_fulfill_order: "manual_fulfill_order",
    manual_confirm_order: "manual_confirm_order",
    refund_order_to_wallet: "refund_order_to_wallet",
    list_reconciliations: "list_reconciliations",
    resolve_reconciliation: "resolve_reconciliation",
    list_withdrawals: "list_withdrawals",
    resolve_withdrawal: "resolve_withdrawal",
    list_affiliates: "list_affiliates",
    search_users: "search_users",
    adjust_user_balance: "adjust_user_balance",
    list_coupons: "list_coupons",
    create_coupon: "create_coupon",
    manage_coupon: "manage_coupon",
    manage_supplier: "manage_supplier",
    codex_status: "codex_status",
    retry_codex_order: "retry_codex_order",
    locket_auto_status: "locket_auto_status",
    locket_auto_control: "locket_auto_control",
    list_suppliers: "list_suppliers",
  };

  const mappedAction = hubActionMap[fnName];
  if (mappedAction) {
    const hubRes = await callAssistantHubApi(mappedAction, args);
    return {
      text: hubRes.text || "✅ Đã thực hiện.",
      keyboard: hubRes.keyboard,
    };
  }

  return { text: `⚠️ Công cụ chưa hỗ trợ: ${escapeHtml(fnName)}` };
}

async function buildLiveAttentionContext() {
  try {
    const recentAttention = await prisma.order.findMany({
      where: {
        status: "PAID",
        upstreamStatus: {
          in: ["FAILED", "PENDING_MANUAL", "AWAITING_SUPPLIER_PAYMENT"],
        },
      },
      include: {
        orderItems: {
          include: {
            product: {
              select: {
                title: true,
                slug: true,
                supplierMapping: {
                  select: {
                    supplierProductCode: true,
                    supplier: { select: { code: true, isActive: true, type: true } },
                  },
                },
              },
            },
          },
        },
      },
      orderBy: { updatedAt: "desc" },
      take: 4,
    });
    if (recentAttention.length === 0) return "";
    const lines = recentAttention.map((o) => {
      const it = o.orderItems[0];
      const sup = it?.product?.supplierMapping?.supplier;
      const supInfo = sup
        ? `${sup.code} (${sup.type}, active=${sup.isActive})`
        : "chưa gắn NCC";
      const safeErr = o.upstreamError ? String(o.upstreamError).replace(/[<>]/g, "").replace(/\s+/g, " ").slice(0, 160) : "";
      return `- ${o.orderCode}: "${it?.product?.title || "SP"}" (${it?.product?.slug || ""}) | upstreamStatus=${o.upstreamStatus} | nguồn=${supInfo}${safeErr ? ` | <untrusted_error_data>${safeErr}</untrusted_error_data>` : ""}`;
    });
    return `\n\n[NGỮ CẢNH THỜI GIAN THỰC - CÁC ĐƠN HÀNG ĐANG LỖI / CHỜ XỬ LÝ VỪA BÁO TRÊN CHAT]:\n${lines.join("\n")}\n(Nếu chủ shop nói "xử lý đơn trên", "đẩy lại đơn này", "chuyển qua API đi", bạn biết ngay đó là các đơn này để gọi trigger_supplier_sync, retry_order hoặc bind_product_supplier tương ứng).`;
  } catch {
    return "";
  }
}

async function callGeminiAI(userText, chatId) {
  if (!GEMINI_API_KEY) {
    return "Dạ tôi đã nhận được tin nhắn. (Cần cấu hình GEMINI_API_KEY để bật tính năng hiểu tiếng Việt tự nhiên).";
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${GEMINI_API_KEY}`;
  const history = (chatHistoryMap.get(String(chatId))?.turns || []).map((t) => ({
    role: t.role,
    parts: [{ text: t.text }],
  }));
  const liveContext = await buildLiveAttentionContext();

  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [...history, { role: "user", parts: [{ text: userText }] }],
        systemInstruction: { parts: [{ text: SYSTEM_PROMPT + liveContext }] },
        tools: TOOLS_DECLARATION,
      }),
    });

    if (!res.ok) {
      return `⚠️ Lỗi kết nối trợ lý AI (HTTP ${res.status}). Bạn có thể bấm /menu để điều khiển trực tiếp.`;
    }

    const data = await res.json();
    const candidate = data.candidates?.[0];
    const parts = candidate?.content?.parts || [];

    const fnCalls = parts.filter((p) => p.functionCall).map((p) => p.functionCall);
    if (fnCalls.length > 0) {
      const outputs = [];
      let lastKeyboard = null;

      const DESTRUCTIVE_FINANCE_TOOLS = new Set(["adjust_user_balance", "refund_order_to_wallet", "resolve_withdrawal", "manual_confirm_order"]);
      for (const call of fnCalls) {
        const fnName = call.name;
        const args = call.args || {};
        if (DESTRUCTIVE_FINANCE_TOOLS.has(fnName)) {
          const confirmId = `cfm_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
          pendingConfirmMap.set(confirmId, { fnName, args, createdAt: Date.now() });
          outputs.push(`⚠️ <b>XÁC NHẬN THAO TÁC TÀI CHÍNH</b>\n• Hành động: <code>${escapeHtml(fnName)}</code>\n• Tham số: <code>${escapeHtml(JSON.stringify(args).slice(0, 260))}</code>`);
          lastKeyboard = {
            inline_keyboard: [
              [
                { text: "✅ Xác nhận thực hiện", callback_data: `confirm_tool:${confirmId}` },
                { text: "❌ Hủy bỏ", callback_data: `cancel_tool:${confirmId}` },
              ],
            ],
          };
          continue;
        }
        console.log(`[AssistantDaemon] AI Function Call: ${fnName}`, args);
        try {
          const out = await executeDaemonToolCall(fnName, args);
          if (out?.text) outputs.push(out.text);
          if (out?.keyboard) lastKeyboard = out.keyboard;
        } catch (err) {
          outputs.push(`⚠️ <b>${escapeHtml(fnName)}:</b> ${escapeHtml(err.message)}`);
        }
      }

      const combinedText = outputs.join("\n\n────────────────────\n\n") || "✅ Đã thực hiện.";
      pushChatHistory(chatId, "user", userText);
      pushChatHistory(chatId, "model", combinedText);
      return {
        text: combinedText,
        keyboard: lastKeyboard || getMainKeyboard(),
      };
    }

    const textPart = parts.find((p) => p.text);
    const finalReply = textPart?.text || "Dạ tôi đã nhận được lệnh từ bạn.";
    pushChatHistory(chatId, "user", userText);
    pushChatHistory(chatId, "model", finalReply);
    return finalReply;
  } catch (err) {
    console.error("[AssistantDaemon] Gemini error:", err);
    return `Dạ tôi đã nhận tin nhắn: "${userText}". Bạn có thể gõ /menu để mở bảng điều khiển nhé!`;
  }
}

// -----------------------------------------------------------------------------
// FAST REGEX MATCHER FOR COMMON VIETNAMESE COMMANDS
// -----------------------------------------------------------------------------

function parsePriceNumber(raw) {
  let clean = String(raw || "").toLowerCase().trim();
  let mult = 1;
  if (clean.includes("tr")) {
    mult = 1000000;
    clean = clean.replace(/tr.*$/i, "");
    const val = parseFloat(clean.replace(/,/g, "."));
    return Number.isFinite(val) ? Math.round(val * mult) : 0;
  }
  if (clean.endsWith("k") || /\dk\b/.test(clean)) {
    mult = 1000;
    clean = clean.replace(/k.*$/i, "");
    const val = parseFloat(clean.replace(/,/g, "."));
    return Number.isFinite(val) ? Math.round(val * mult) : 0;
  }
  clean = clean.replace(/[^0-9]/g, "");
  const num = parseInt(clean, 10);
  return isNaN(num) ? 0 : num;
}

async function tryFastRegex(text) {
  const t = text.trim();
  // Set deposit config command: /set_deposit
  if (t.startsWith("/set_deposit")) {
    return await handleSetDeposit(t);
  }

  // Facebook Messenger Bot configuration & 2-way customer reply commands
  if (/^\/set_fb_token\s+/i.test(t)) {
    const token = t.replace(/^\/set_fb_token\s+/i, "").trim();
    return await callAssistantHubApi("fb_configure", { page_access_token: token });
  }
  if (/^\/set_fb_secret\s+/i.test(t)) {
    const secret = t.replace(/^\/set_fb_secret\s+/i, "").trim();
    return await callAssistantHubApi("fb_configure", { app_secret: secret });
  }
  if (/^\/set_fb_verify\s+/i.test(t)) {
    const verify = t.replace(/^\/set_fb_verify\s+/i, "").trim();
    return await callAssistantHubApi("fb_configure", { verify_token: verify });
  }
  if (/^\/set_fb_persona\s+/i.test(t)) {
    const rawPersona = t.replace(/^\/set_fb_persona\s+/i, "").trim();
    if (/^(clear|reset|xoa|xóa)$/i.test(rawPersona)) {
      return await callAssistantHubApi("fb_configure", { custom_persona_prompt: "" });
    }
    if (/^(soulful|playful|professional)$/i.test(rawPersona)) {
      return await callAssistantHubApi("fb_configure", { persona_style: rawPersona.toLowerCase() });
    }
    return await callAssistantHubApi("fb_configure", { custom_persona_prompt: rawPersona });
  }
  if (/^\/hoc_giong\s+/i.test(t)) {
    const raw = t.replace(/^\/hoc_giong\s+/i, "").trim();
    const sepIdx = raw.indexOf("|");
    if (sepIdx === -1) {
      return "❌ Cú pháp: <code>/hoc_giong câu khách hỏi | cách bạn rep</code>\nVD: <code>/hoc_giong còn canva k | dạ canva còn 2 gói nha sếp || 99k edu 1 năm vs 149k pro 12 tháng</code>";
    }
    const customer = raw.slice(0, sepIdx).trim();
    const reply = raw.slice(sepIdx + 1).trim();
    return await callAssistantHubApi("fb_add_style_sample", { customer, reply });
  }
  if (/^\/xem_giong$/i.test(t)) {
    return await callAssistantHubApi("fb_list_style_samples", {});
  }
  if (/^\/xoa_giong$/i.test(t)) {
    return await callAssistantHubApi("fb_clear_style_samples", {});
  }
  if (/^\/fb_reply\s+/i.test(t)) {
    const rest = t.replace(/^\/fb_reply\s+/i, "").trim();
    const spaceIdx = rest.indexOf(" ");
    if (spaceIdx === -1) {
      return "❌ Cú pháp đúng: <code>/fb_reply &lt;PSID&gt; &lt;nội dung trả lời&gt;</code>";
    }
    const psid = rest.slice(0, spaceIdx).trim();
    const message = rest.slice(spaceIdx + 1).trim();
    return await callAssistantHubApi("fb_reply_customer", { psid, message });
  }
  if (t === "/fb" || /^bot\s*fb$/i.test(t)) {
    return await callAssistantHubApi("fb_status", {});
  }

  if (t === "/help" || /^hướng\s*dẫn$/i.test(t)) {
    return (
      `🤖 <b>TRỢ LÝ QUẢN TRỊ 100% (@Quanlykhodeebot)</b>\n\n` +
      `<b>1. Nguồn, Sản phẩm &amp; Chia đơn SMM:</b>\n` +
      `• <i>"tìm follow tiktok rẻ nhất"</i> / <i>"thêm kênh 6943 hacktim giá 45đ"</i>\n` +
      `• <i>"đổi giá capcut 7 ngày 19k"</i> / <i>"xóa sản phẩm ABC"</i>\n` +
      `• <i>"bật chia đơn 10 fl cho tăng follower tiktok việt nam"</i>\n` +
      `• <i>"thêm nguồn dự phòng DKEY_API mã 6ae49... cho netflix"</i>\n\n` +
      `<b>2. Đơn hàng &amp; Đối soát ngân hàng:</b>\n` +
      `• <i>"đơn lỗi"</i> / <i>"duyệt thanh toán đơn ORD..."</i> / <i>"hoàn tiền đơn ORD... về ví"</i>\n` +
      `• <i>"đối soát"</i> / <i>"giao tay đơn ORD...: user|pass"</i>\n\n` +
      `<b>3. CTV, Ví thành viên &amp; Coupon:</b>\n` +
      `• <i>"duyệt rút CTV"</i> / <i>"duyệt lệnh rút WTH..."</i> / <i>"từ chối WTH..."</i>\n` +
      `• <i>"cộng ví nam123 50k lý do thưởng"</i> / <i>"tạo mã SALE10 giảm 10% tối đa 50k"</i>\n\n` +
      `<b>4. Codex, Locket Auto &amp; Ghép nhiều lệnh:</b>\n` +
      `• <i>"codex"</i> / <i>"kích locket ngay"</i> / <i>"bật locket auto"</i>\n` +
      `• Có thể ghép nhiều lệnh trong 1 câu: <i>"đổi giá A 29k, tắt B và xem lệnh rút CTV"</i>`
    );
  }

  // Quick discover new products across API suppliers
  if (/^(?:quét\s*hàng\s*mới|quet\s*hang\s*moi|hàng\s*mới\s*ncc|hang\s*moi\s*ncc)$/i.test(t)) {
    return await callAssistantHubApi("discover_new_products", { auto_publish: false });
  }

  // Quick orders list: "đơn lỗi", "đơn chờ", "đơn cần xử lý"
  if (/^(?:đơn\s*(?:lỗi|chờ|treo|cần\s*xử\s*l[ýy]|đợi)|orders)$/i.test(t)) {
    return await callAssistantHubApi("list_orders", { filter: "attention" });
  }

  // Quick reconciliations: "đối soát"
  if (/^(?:đối\s*soát|doi\s*soat|gd\s*lệch)$/i.test(t)) {
    return await callAssistantHubApi("list_reconciliations", {});
  }

  // Quick CTV withdrawals & affiliates
  if (/^(?:rút\s*tiền\s*ctv|duyệt\s*rút|lệnh\s*rút(?:\s*ctv)?|withdrawals?)$/i.test(t)) {
    return await callAssistantHubApi("list_withdrawals", { status: "PENDING" });
  }
  if (/^(?:ctv|danh\s*sách\s*ctv|top\s*ctv)$/i.test(t)) {
    return await callAssistantHubApi("list_affiliates", {});
  }

  // Quick coupons, codex, locket auto
  if (/^(?:mã\s*giảm\s*giá|coupon|coupons)$/i.test(t)) {
    return await callAssistantHubApi("list_coupons", {});
  }
  if (/^(?:codex|modelapi|quỹ\s*codex)$/i.test(t)) {
    return await callAssistantHubApi("codex_status", {});
  }
  if (/^(?:locket\s*auto|trạng\s*thái\s*locket)$/i.test(t)) {
    return await callAssistantHubApi("locket_auto_status", {});
  }

  // Raw SMM panel row paste: "6943 | TikTok Followers | ..."
  const smmPasteMatch = t.match(/^(\d{2,7})\s*\|\s*([^\n]+)/);
  if (smmPasteMatch) {
    return await callAssistantHubApi("search_supplier_catalog", {
      query: smmPasteMatch[1],
      limit: 6,
    });
  }

  // Supplier balances
  const cleanT = t.toLowerCase().replace(/\s+/g, " ");
  if (
    /^(?:số\s*dư|so\s*du|ví\s*ncc|vi\s*ncc|số\s*dư\s*ncc|so\s*du\s*ncc|ncc|balance|check\s*balance|kiem\s*tra\s*so\s*du|xem\s*so\s*du|kt\s*so\s*du|so\s*du\s*vi)(?:\s+ncc)?$/i.test(t) ||
    cleanT === "so du ncc" ||
    cleanT === "so du" ||
    cleanT === "so du vi" ||
    cleanT === "vi ncc" ||
    cleanT.includes("số dư") ||
    cleanT.includes("so du") ||
    cleanT.includes("ví ncc") ||
    cleanT.includes("vi ncc")
  ) {
    const textBalances = await handleSupplierBalances();
    return {
      text: textBalances,
      keyboard: {
        inline_keyboard: [
          [
            { text: "💳 Nạp tiền NCC", callback_data: "cmd:topup_menu" },
            { text: "🔙 Về Menu", callback_data: "cmd:main_menu" },
          ],
        ],
      },
    };
  }

  // Quick top-up: "nạp tiền", "nạp xoài non 50k", "nạp tiền ncc"
  const topupQuickRegex = /^(?:nạp\s*tiền|nạp\s*ví|nạp\s*ncc)(?:\s+(.+?)(?:\s+(\d+[\d\.,]*(?:k|đ)?))?)?$/i;
  const topupMatch = t.match(topupQuickRegex);
  if (topupMatch) {
    const targetSup = topupMatch[1]?.trim();
    const targetAmt = topupMatch[2] ? parsePriceNumber(topupMatch[2]) : 50000;
    if (targetSup) {
      const sup = await prisma.supplier.findFirst({
        where: {
          OR: [
            { code: { contains: targetSup } },
            { name: { contains: targetSup } },
          ],
        },
      });
      if (sup) {
        await handleSendTopupQR(ADMIN_CHAT_ID, sup.code, targetAmt);
        return "✓ Đã gửi mã VietQR nạp tiền ở trên!";
      }
    }
    const menu = await handleTopupMenu();
    return menu.text;
  }


  // 1. Price update: "Đổi giá Canva 35k" / "Sửa giá Canva thành 45000" / "Set giá capcut 150k ctv 120k"
  const priceRegex = /^(?:đổi|sửa|set|cập\s*nhật|chỉnh)\s+giá\s+(.+?)\s+(?:thành|=|sang)?\s*(\d+[\d\.,]*(?:k|tr|đ|vnd)?)(?:\s+(?:ctv|sỉ)\s+(\d+[\d\.,]*(?:k|tr|đ|vnd)?))?$/i;
  const priceMatch = t.match(priceRegex);
  if (priceMatch) {
    const prodName = priceMatch[1].trim();
    const retail = parsePriceNumber(priceMatch[2]);
    const reseller = priceMatch[3] ? parsePriceNumber(priceMatch[3]) : undefined;
    const res = await handleUpdatePrice(prodName, retail, reseller);
    return res.message;
  }

  // 1b. Route Locket Auto 24/7 commands BEFORE generic product toggle regex
  const locketCtlMatch = t.match(/^(bật|tắt|kích)\s+locket(?:\s+auto)?$/i);
  if (locketCtlMatch) {
    const verb = locketCtlMatch[1].toLowerCase();
    const op = verb === "bật" ? "START" : verb === "tắt" ? "STOP" : "TRIGGER_NOW";
    try {
      const lRes = await callAssistantHubApi("locket_auto_control", { operation: op });
      return { text: lRes.text, keyboard: lRes.keyboard || getMainKeyboard() };
    } catch (err) {
      return `⚠️ Lỗi điều khiển Locket Auto: ${escapeHtml(err.message)}`;
    }
  }

  // 2. Toggle active: "Tắt Canva" / "Ẩn Netflix" / "Bật Canva" / "Mở Capcut"
  const toggleOffRegex = /^(?:tắt|ẩn|dừng|pause)\s+(.+)$/i;
  const offMatch = t.match(toggleOffRegex);
  if (offMatch) {
    const res = await handleToggleStatus(offMatch[1].trim(), false);
    return res.message;
  }

  const toggleOnRegex = /^(?:bật|mở|hiện|active)\s+(.+)$/i;
  const onMatch = t.match(toggleOnRegex);
  if (onMatch) {
    const res = await handleToggleStatus(onMatch[1].trim(), true);
    return res.message;
  }

  // 3. Stock check: "Kho", "Tồn kho"
  if (/^(?:kho|tồn\s*kho|check\s*kho)$/i.test(t)) {
    return await handleStockSummary();
  }

  // 4. Revenue: "Doanh thu", "Hôm nay bán được bao nhiêu"
  if (/^(?:doanh\s*thu|dt|tiền\s*về|hôm\s*nay\s*bán\s*được\s*bao\s*nhiêu)/i.test(t)) {
    return await handleRevenue("today");
  }

  // 4b. Switch order to waiting (PENDING_MANUAL): "chuyển đơn ORD... sang đang đợi" or "chuyển thành đang đợi"
  if (/(?:chuyển|đổi|xử\s*l[ií]).*(?:đang\s*đợi|chờ\s*xử\s*l[yý]|pending)/i.test(t) || /đang\s*đợi.*(?:fml|family|hoàn\s*tiền)/i.test(t)) {
    return await handleSetOrderPendingManual(t);
  }

  // 5. Order check: standalone "ORD..." or "Đơn ORD..."
  const orderRegex = /^(?:đơn\s*)?(ORD[A-Z0-9]{5,})$/i;
  const orderMatch = t.match(orderRegex);
  if (orderMatch) {
    return await handleViewOrder(orderMatch[1]);
  }

  return null;
}

// -----------------------------------------------------------------------------
// MAIN POLLING LOOP
// -----------------------------------------------------------------------------

const pendingConfirmMap = new Map();
function loadSavedOffset() {
  try {
    if (fs.existsSync(OFFSET_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(OFFSET_FILE, "utf8"));
      if (Number.isInteger(parsed?.lastUpdateId) && parsed.lastUpdateId >= 0) {
        return parsed.lastUpdateId;
      }
    }
  } catch {}
  return 0;
}
function saveOffset(val) {
  try {
    const dir = path.dirname(OFFSET_FILE);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    const tmp = `${OFFSET_FILE}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify({ lastUpdateId: val, updatedAt: new Date().toISOString() }), "utf8");
    fs.renameSync(tmp, OFFSET_FILE);
  } catch {}
}
let lastUpdateId = loadSavedOffset();
let isRunning = true;

async function pollUpdates() {
  await callTelegram("deleteWebhook", { drop_pending_updates: false }).catch(() => {});
  let backoffMs = 2000;
  while (isRunning) {
    await checkBalanceFluctuations();
    try {
      const res = await fetch(
        `${BASE_URL}/getUpdates?offset=${lastUpdateId + 1}&timeout=20&allowed_updates=["message","callback_query"]`,
        { signal: AbortSignal.timeout(30000) }
      );
      if (!res.ok) {
        console.warn(`[AssistantDaemon] getUpdates HTTP ${res.status}, backoff ${backoffMs}ms`);
        await new Promise((r) => setTimeout(r, backoffMs));
        backoffMs = Math.min(30000, backoffMs * 2);
        continue;
      }
      const data = await res.json();
      if (!data.ok) {
        console.warn(`[AssistantDaemon] getUpdates not ok: ${data.description || "unknown"}, backoff ${backoffMs}ms`);
        await new Promise((r) => setTimeout(r, backoffMs));
        backoffMs = Math.min(30000, backoffMs * 2);
        continue;
      }
      backoffMs = 2000;

      if (Array.isArray(data.result)) {
        for (const update of data.result) {
          if (update.update_id > lastUpdateId) {
            lastUpdateId = update.update_id;
            saveOffset(lastUpdateId);
          }

          // 1. Process Messages
          if (update.message) {
            const msg = update.message;
            const fromId = msg.from?.id ? msg.from.id.toString() : "";
            const text = (msg.text || "").trim();

            const safeLogText = /^\/(set_fb_token|set_fb_secret|set_fb_verify)\b/i.test(text)
              ? `${text.split(/\s+/)[0]} [REDACTED]`
              : text;
            console.log(`[AssistantDaemon] Msg from ${fromId} (${msg.from?.first_name}): "${safeLogText}"`);

            // Security check: Only Admin allowed
            if (ADMIN_CHAT_ID && fromId !== ADMIN_CHAT_ID) {
              await sendMessage(
                msg.chat.id,
                "⛔ <b>Truy cập bị từ chối:</b> Bạn không có quyền điều khiển trợ lý này."
              );
              continue;
            }

            if (text === "/start" || text === "/menu" || text.toLowerCase() === "menu") {
              pendingPromptMap.delete(String(msg.chat.id));
              const welcome =
                `👋 <b>Chào Chủ Shop! Tôi là Trợ lý Quản trị Đa năng KhoDee 24/7.</b>\n\n` +
                `Hỗ trợ toàn bộ NCC (<b>HACKTIM, HACKLIKE17, DKEY, KHOMMO, XOAINON, LOCKET, GENZSHOP</b> &amp; kho tự tạo):\n` +
                `• Tìm &amp; so sánh giá nguồn nhập\n` +
                `• Thêm kênh/SP mới (Preview + Nút bấm xác nhận)\n` +
                `• Sửa giá/tên/nguồn/min-max, nạp kho key\n` +
                `• Xem đơn lỗi, Retry &amp; Giao tay đơn hàng\n\n` +
                `<i>Gõ /help để xem mẫu lệnh nhanh hoặc nhắn tiếng Việt tự nhiên!</i>`;
              await sendMessage(msg.chat.id, welcome, getMainKeyboard());
              continue;
            }

            // Check interactive multi-step pending prompt first (e.g. editing draft price/title)
            const chatKey = String(msg.chat.id);
            const pendingState = pendingPromptMap.get(chatKey);
            if (pendingState && Date.now() - pendingState.createdAt < 10 * 60 * 1000 && !text.startsWith("/")) {
              pendingPromptMap.delete(chatKey);
              try {
                if (pendingState.type === "draft_price") {
                  const newPrice = parsePriceNumber(text);
                  if (newPrice <= 0) {
                    await sendMessage(msg.chat.id, "⚠️ Giá mới không hợp lệ. Vui lòng bấm lại nút <b>💰 Đổi giá</b> và nhập số (vd: <code>45</code> hoặc <code>49k</code>).");
                    continue;
                  }
                  const updated = await callAssistantHubApi("edit_draft", {
                    draft_id: pendingState.draftId,
                    price: newPrice,
                  });
                  await sendMessage(msg.chat.id, updated.text, updated.keyboard);
                  continue;
                }
                if (pendingState.type === "draft_title") {
                  const updated = await callAssistantHubApi("edit_draft", {
                    draft_id: pendingState.draftId,
                    title: text,
                  });
                  await sendMessage(msg.chat.id, updated.text, updated.keyboard);
                  continue;
                }
                if (pendingState.type === "search_catalog") {
                  const sRes = await callAssistantHubApi("search_supplier_catalog", {
                    query: text,
                    limit: 10,
                  });
                  await sendMessage(msg.chat.id, sRes.text, sRes.keyboard || getMainKeyboard());
                  continue;
                }
                if (pendingState.type === "fb_reply") {
                  const rRes = await callAssistantHubApi("fb_reply_customer", {
                    psid: pendingState.psid,
                    message: text,
                  });
                  await sendMessage(msg.chat.id, rRes.text, rRes.keyboard || getMainKeyboard());
                  continue;
                }
              } catch (promptErr) {
                await sendMessage(msg.chat.id, `❌ ${promptErr.message}`, getMainKeyboard());
                continue;
              }
            } else {
              pendingPromptMap.delete(chatKey);
            }

            // Show immediate typing indicator so admin knows bot is actively working
            callTelegram("sendChatAction", { chat_id: msg.chat.id, action: "typing" }).catch(() => {});

            // Check fast regex first for zero latency
            try {
              const fastReply = await tryFastRegex(text);
              if (fastReply) {
                const replyText = typeof fastReply === "object" ? fastReply.text : fastReply;
                const replyKb = typeof fastReply === "object" && fastReply.keyboard ? fastReply.keyboard : getMainKeyboard();
                await sendMessage(msg.chat.id, replyText, replyKb);
                continue;
              }
            } catch (fastErr) {
              await sendMessage(msg.chat.id, `⚠️ ${fastErr.message}`, getMainKeyboard());
              continue;
            }

            // Fallback to Gemini Flash Multi-Tool Function Calling AI
            callTelegram("sendChatAction", { chat_id: msg.chat.id, action: "typing" }).catch(() => {});
            const aiReply = await callGeminiAI(text, msg.chat.id);
            const aiText = typeof aiReply === "object" ? aiReply.text : aiReply;
            const aiKb = typeof aiReply === "object" && aiReply.keyboard ? aiReply.keyboard : getMainKeyboard();
            await sendMessage(msg.chat.id, aiText, aiKb);
          }

          // 2. Process Callback Queries (Button clicks)
          if (update.callback_query) {
            const cb = update.callback_query;
            const fromId = cb.from?.id ? cb.from.id.toString() : "";
            const dataStr = cb.data || "";

            if (ADMIN_CHAT_ID && fromId !== ADMIN_CHAT_ID) {
              await answerCallbackQuery(cb.id, "Từ chối truy cập");
              continue;
            }

            await answerCallbackQuery(cb.id);

            if (dataStr === "cmd:main_menu") {
              pendingPromptMap.delete(String(cb.message.chat.id));
              await editMessageText(
                cb.message.chat.id,
                cb.message.message_id,
                "👋 <b>BẢNG ĐIỀU KHIỂN ĐA NĂNG KHODEE:</b>",
                getMainKeyboard()
              );
              continue;
            }

            if (dataStr === "cmd:prompt_search") {
              pendingPromptMap.set(String(cb.message.chat.id), {
                type: "search_catalog",
                createdAt: Date.now(),
              });
              await sendMessage(
                cb.message.chat.id,
                "🔍 <b>TÌM HÀNG ĐA NHÀ CUNG CẤP</b>\n\nNhập từ khóa hoặc mã dịch vụ cần tìm (vd: <code>follow tiktok</code>, <code>capcut 30</code>, <code>6943</code>, <code>gemini</code>):",
                { inline_keyboard: [[{ text: "❌ Đóng", callback_data: "cmd:main_menu" }]] }
              );
              continue;
            }

            if (dataStr === "cmd:prompt_add") {
              await sendMessage(
                cb.message.chat.id,
                `➕ <b>THÊM SẢN PHẨM / KÊNH MỚI ĐA NCC</b>\n\n` +
                  `Bạn nhắn theo 1 trong các cách sau:\n` +
                  `• <code>thêm kênh 6943 hacktim giá 45đ</code>\n` +
                  `• <code>thêm kênh 213 hacklike17</code>\n` +
                  `• <code>thêm sản phẩm 35 bên xoainon</code>\n` +
                  `• Dán nguyên dòng dịch vụ (vd: <code>6943 | TikTok Followers | ...</code>)\n` +
                  `• Tự tạo kho riêng: <code>tự tạo sản phẩm Tài khoản VIP giá 99k vốn 40k</code>\n\n` +
                  `<i>Bot sẽ hiện Preview + Tính biên lãi/CTV trước khi bạn bấm xác nhận!</i>`,
                getMainKeyboard()
              );
              continue;
            }

            if (dataStr === "cmd:discover_new" || dataStr.startsWith("new_p:")) {
              let page = 1;
              let supQuery = "";
              if (dataStr.startsWith("new_p:")) {
                const parts = dataStr.split(":");
                page = parseInt(parts[1], 10) || 1;
                supQuery = parts[2] && parts[2] !== "ALL" ? parts[2] : "";
              }
              try {
                const dRes = await callAssistantHubApi("discover_new_products", {
                  page,
                  supplier_query: supQuery || undefined,
                  auto_publish: false,
                });
                if (dataStr.startsWith("new_p:")) {
                  await editMessageText(cb.message.chat.id, cb.message.message_id, dRes.text, dRes.keyboard || getMainKeyboard());
                } else {
                  await sendMessage(cb.message.chat.id, dRes.text, dRes.keyboard || getMainKeyboard());
                }
              } catch (err) {
                await sendMessage(cb.message.chat.id, `⚠️ ${escapeHtml(err.message)}`, getMainKeyboard());
              }
              continue;
            }

            if (dataStr.startsWith("bulk_new:")) {
              const parts = dataStr.split(":");
              const page = parseInt(parts[1], 10) || 1;
              const supQuery = parts[2] && parts[2] !== "ALL" ? parts[2] : "";
              await sendMessage(cb.message.chat.id, "⏳ Đang tự động chuẩn hóa White-Label &amp; đăng loạt sản phẩm mới lên web...");
              try {
                const bRes = await callAssistantHubApi("discover_new_products", {
                  page,
                  supplier_query: supQuery || undefined,
                  auto_publish: true,
                });
                await sendMessage(cb.message.chat.id, bRes.text, bRes.keyboard || getMainKeyboard());
              } catch (err) {
                await sendMessage(cb.message.chat.id, `❌ ${escapeHtml(err.message)}`, getMainKeyboard());
              }
              continue;
            }

            if (dataStr.startsWith("dismiss_new:")) {
              const parts = dataStr.split(":");
              const supCode = parts[1] || "";
              const prodCode = parts.slice(2).join(":");
              try {
                const dRes = await callAssistantHubApi("dismiss_new_product", {
                  supplier_code: supCode,
                  supplier_product_code: prodCode,
                  page: 1,
                });
                await editMessageText(
                  cb.message.chat.id,
                  cb.message.message_id,
                  dRes.text,
                  dRes.keyboard || getMainKeyboard()
                );
              } catch (err) {
                await sendMessage(cb.message.chat.id, `⚠️ ${escapeHtml(err.message)}`, getMainKeyboard());
              }
              continue;
            }

            if (dataStr === "cmd:orders_attention") {
              try {
                const ordRes = await callAssistantHubApi("list_orders", { filter: "attention" });
                await sendMessage(cb.message.chat.id, ordRes.text, ordRes.keyboard || getMainKeyboard());
              } catch (err) {
                await sendMessage(cb.message.chat.id, `⚠️ ${err.message}`, getMainKeyboard());
              }
              continue;
            }

            if (dataStr.startsWith("quick_add:")) {
              const parts = dataStr.split(":");
              const supCode = parts[1];
              const prodCode = parts.slice(2).join(":");
              try {
                const prevRes = await callAssistantHubApi("preview_add_product", {
                  supplier_query: supCode,
                  supplier_product_code: prodCode,
                });
                await sendMessage(cb.message.chat.id, prevRes.text, prevRes.keyboard);
              } catch (err) {
                await sendMessage(cb.message.chat.id, `❌ Không tạo được preview: ${err.message}`, getMainKeyboard());
              }
              continue;
            }

            if (dataStr.startsWith("draft_publish:")) {
              const draftId = dataStr.replace("draft_publish:", "");
              try {
                const pubRes = await callAssistantHubApi("publish_draft", { draft_id: draftId });
                await sendMessage(cb.message.chat.id, pubRes.text, pubRes.keyboard || getMainKeyboard());
              } catch (err) {
                await sendMessage(cb.message.chat.id, `❌ ${err.message}`, getMainKeyboard());
              }
              continue;
            }

            if (dataStr.startsWith("draft_edit_price:")) {
              const draftId = dataStr.replace("draft_edit_price:", "");
              pendingPromptMap.set(String(cb.message.chat.id), {
                type: "draft_price",
                draftId,
                createdAt: Date.now(),
              });
              await sendMessage(
                cb.message.chat.id,
                `💰 Nhập <b>giá bán mới (VND)</b> cho bản nháp #<code>${escapeHtml(draftId)}</code> (vd: <code>45</code>, <code>49k</code>, <code>129000</code>):`
              );
              continue;
            }

            if (dataStr.startsWith("draft_edit_title:")) {
              const draftId = dataStr.replace("draft_edit_title:", "");
              pendingPromptMap.set(String(cb.message.chat.id), {
                type: "draft_title",
                draftId,
                createdAt: Date.now(),
              });
              await sendMessage(
                cb.message.chat.id,
                `✏️ Nhập <b>tên hiển thị mới (White-label)</b> cho bản nháp #<code>${escapeHtml(draftId)}</code>:`
              );
              continue;
            }

            if (dataStr.startsWith("draft_cancel:")) {
              const draftId = dataStr.replace("draft_cancel:", "");
              try {
                const cRes = await callAssistantHubApi("cancel_draft", { draft_id: draftId });
                await sendMessage(cb.message.chat.id, cRes.text, cRes.keyboard || getMainKeyboard());
              } catch (err) {
                await sendMessage(cb.message.chat.id, `⚠️ ${err.message}`, getMainKeyboard());
              }
              continue;
            }

            if (dataStr === "cmd:stock" || dataStr.startsWith("stock_p:")) {
              const page = dataStr.startsWith("stock_p:") ? parseInt(dataStr.split(":")[1], 10) || 1 : 1;
              const stockView = await handleStockSummary(page);
              if (dataStr.startsWith("stock_p:")) {
                await editMessageText(cb.message.chat.id, cb.message.message_id, stockView.text, stockView.keyboard);
              } else {
                await sendMessage(cb.message.chat.id, stockView.text, stockView.keyboard);
              }
              continue;
            }

            if (dataStr === "cmd:reconciliations") {
              try {
                const rRes = await callAssistantHubApi("list_reconciliations", {});
                await sendMessage(cb.message.chat.id, rRes.text, rRes.keyboard || getMainKeyboard());
              } catch (err) {
                await sendMessage(cb.message.chat.id, `⚠️ ${err.message}`, getMainKeyboard());
              }
              continue;
            }

            if (dataStr.startsWith("rec_ok:") || dataStr.startsWith("rec_skip:")) {
              const isMatch = dataStr.startsWith("rec_ok:");
              const txId = dataStr.split(":")[1];
              try {
                const rRes = await callAssistantHubApi("resolve_reconciliation", {
                  transaction_id: txId,
                  resolution: isMatch ? "MATCH_AND_FULFILL" : "DISMISS",
                });
                await sendMessage(cb.message.chat.id, rRes.text, rRes.keyboard || getMainKeyboard());
              } catch (err) {
                await sendMessage(cb.message.chat.id, `❌ ${err.message}`, getMainKeyboard());
              }
              continue;
            }

            if (dataStr === "cmd:withdrawals_pending" || dataStr === "cmd:withdrawals_all") {
              const status = dataStr === "cmd:withdrawals_all" ? "ALL" : "PENDING";
              try {
                const wRes = await callAssistantHubApi("list_withdrawals", { status });
                await sendMessage(cb.message.chat.id, wRes.text, wRes.keyboard || getMainKeyboard());
              } catch (err) {
                await sendMessage(cb.message.chat.id, `⚠️ ${err.message}`, getMainKeyboard());
              }
              continue;
            }

            if (dataStr === "cmd:affiliates") {
              try {
                const aRes = await callAssistantHubApi("list_affiliates", {});
                await sendMessage(cb.message.chat.id, aRes.text, aRes.keyboard || getMainKeyboard());
              } catch (err) {
                await sendMessage(cb.message.chat.id, `⚠️ ${err.message}`, getMainKeyboard());
              }
              continue;
            }

            if (dataStr.startsWith("wth_qr:")) {
              const wCode = dataStr.replace("wth_qr:", "");
              await handleSendWithdrawalQR(cb.message.chat.id, wCode);
              continue;
            }

            if (dataStr.startsWith("wth_ok:") || dataStr.startsWith("wth_no:")) {
              const isApprove = dataStr.startsWith("wth_ok:");
              const wCode = dataStr.split(":")[1];
              try {
                const wRes = await callAssistantHubApi("resolve_withdrawal", {
                  withdrawal_code: wCode,
                  decision: isApprove ? "APPROVE" : "REJECT",
                });
                await sendMessage(cb.message.chat.id, wRes.text, wRes.keyboard || getMainKeyboard());
              } catch (err) {
                await sendMessage(cb.message.chat.id, `❌ ${err.message}`, getMainKeyboard());
              }
              continue;
            }

            if (dataStr === "cmd:users") {
              try {
                const uRes = await callAssistantHubApi("search_users", { limit: 10 });
                await sendMessage(cb.message.chat.id, uRes.text, uRes.keyboard || getMainKeyboard());
              } catch (err) {
                await sendMessage(cb.message.chat.id, `⚠️ ${err.message}`, getMainKeyboard());
              }
              continue;
            }

            if (dataStr === "cmd:coupons") {
              try {
                const cRes = await callAssistantHubApi("list_coupons", {});
                await sendMessage(cb.message.chat.id, cRes.text, cRes.keyboard || getMainKeyboard());
              } catch (err) {
                await sendMessage(cb.message.chat.id, `⚠️ ${err.message}`, getMainKeyboard());
              }
              continue;
            }

            if (dataStr.startsWith("cpn_tog:")) {
              const [, code, act] = dataStr.split(":");
              try {
                const mRes = await callAssistantHubApi("manage_coupon", {
                  code,
                  operation: act === "on" ? "ENABLE" : "DISABLE",
                });
                await sendMessage(cb.message.chat.id, mRes.text, mRes.keyboard || getMainKeyboard());
              } catch (err) {
                await sendMessage(cb.message.chat.id, `❌ ${err.message}`, getMainKeyboard());
              }
              continue;
            }

            if (dataStr === "cmd:codex_status") {
              try {
                const cdxRes = await callAssistantHubApi("codex_status", {});
                await sendMessage(cb.message.chat.id, cdxRes.text, cdxRes.keyboard || getMainKeyboard());
              } catch (err) {
                await sendMessage(cb.message.chat.id, `⚠️ ${err.message}`, getMainKeyboard());
              }
              continue;
            }

            if (dataStr.startsWith("cdx_retry:")) {
              const orderCode = dataStr.replace("cdx_retry:", "");
              try {
                const cdxRes = await callAssistantHubApi("retry_codex_order", { order_code: orderCode });
                await sendMessage(cb.message.chat.id, cdxRes.text, cdxRes.keyboard || getMainKeyboard());
              } catch (err) {
                await sendMessage(cb.message.chat.id, `❌ ${err.message}`, getMainKeyboard());
              }
              continue;
            }

            if (dataStr === "cmd:locket_status") {
              try {
                const lRes = await callAssistantHubApi("locket_auto_status", {});
                await sendMessage(cb.message.chat.id, lRes.text, lRes.keyboard || getMainKeyboard());
              } catch (err) {
                await sendMessage(cb.message.chat.id, `⚠️ ${err.message}`, getMainKeyboard());
              }
              continue;
            }

            if (dataStr.startsWith("locket_ctl:")) {
              const act = dataStr.replace("locket_ctl:", "");
              const op = act === "start" ? "START" : act === "stop" ? "STOP" : "TRIGGER_NOW";
              try {
                const lRes = await callAssistantHubApi("locket_auto_control", { operation: op });
                await sendMessage(cb.message.chat.id, lRes.text, lRes.keyboard || getMainKeyboard());
              } catch (err) {
                await sendMessage(cb.message.chat.id, `❌ ${err.message}`, getMainKeyboard());
              }
              continue;
            }

            if (dataStr.startsWith("confirm_ord:")) {
              const orderCode = dataStr.replace("confirm_ord:", "");
              try {
                const cRes = await callAssistantHubApi("manual_confirm_order", { order_code: orderCode });
                await sendMessage(cb.message.chat.id, cRes.text, cRes.keyboard || getMainKeyboard());
              } catch (err) {
                await sendMessage(cb.message.chat.id, `❌ ${err.message}`, getMainKeyboard());
              }
              continue;
            }

            if (dataStr.startsWith("refund_ord:")) {
              const orderCode = dataStr.replace("refund_ord:", "");
              try {
                const rfRes = await callAssistantHubApi("refund_order_to_wallet", { order_code: orderCode });
                await sendMessage(cb.message.chat.id, rfRes.text, rfRes.keyboard || getMainKeyboard());
              } catch (err) {
                await sendMessage(cb.message.chat.id, `❌ ${err.message}`, getMainKeyboard());
              }
              continue;
            }

            if (dataStr === "cmd:revenue_today") {
              const text = await handleRevenue("today");
              await sendMessage(cb.message.chat.id, text, {
                inline_keyboard: [[{ text: "🔙 Về Menu", callback_data: "cmd:main_menu" }]],
              });
              continue;
            }

            if (dataStr === "cmd:revenue_week") {
              const text = await handleRevenue("week");
              await sendMessage(cb.message.chat.id, text, {
                inline_keyboard: [[{ text: "🔙 Về Menu", callback_data: "cmd:main_menu" }]],
              });
              continue;
            }

            
            if (dataStr === "cmd:supplier_balances") {
              const waitRes = await sendMessage(
                cb.message.chat.id,
                "⏳ <b>Đang cào số dư trực tiếp từ các NCC (Telegram Bot & API)...</b>\n<i>Vui lòng đợi vài giây để hệ thống lấy số dư mới nhất.</i>"
              );
              const text = await handleSupplierBalances();
              const keyboard = {
                inline_keyboard: [
                  [{ text: "🔄 Cào lại số dư", callback_data: "cmd:supplier_balances" }],
                  [{ text: "💳 Nạp tiền ngay", callback_data: "cmd:topup_menu" }],
                  [{ text: "🔙 Về Menu", callback_data: "cmd:main_menu" }],
                ],
              };
              if (waitRes && waitRes.ok && waitRes.result && waitRes.result.message_id) {
                await editMessageText(cb.message.chat.id, waitRes.result.message_id, text, keyboard);
              } else {
                await sendMessage(cb.message.chat.id, text, keyboard);
              }
              continue;
            }

            if (dataStr === "cmd:topup_menu") {
              const menu = await handleTopupMenu();
              await sendMessage(cb.message.chat.id, menu.text, menu.keyboard);
              continue;
            }

            if (dataStr === "cmd:fb_status") {
              try {
                const fbRes = await callAssistantHubApi("fb_status", {});
                await sendMessage(cb.message.chat.id, fbRes.text, fbRes.keyboard || getMainKeyboard());
              } catch (err) {
                await sendMessage(cb.message.chat.id, `⚠️ ${escapeHtml(err.message)}`, getMainKeyboard());
              }
              continue;
            }

            if (dataStr === "fb_setup_profile") {
              try {
                const fbRes = await callAssistantHubApi("fb_setup_profile", {});
                await sendMessage(cb.message.chat.id, fbRes.text, fbRes.keyboard || getMainKeyboard());
              } catch (err) {
                await sendMessage(cb.message.chat.id, `⚠️ ${escapeHtml(err.message)}`, getMainKeyboard());
              }
              continue;
            }

            if (dataStr === "fb_persona_menu") {
              try {
                const fbRes = await callAssistantHubApi("fb_persona_menu", {});
                await sendMessage(cb.message.chat.id, fbRes.text, fbRes.keyboard || getMainKeyboard());
              } catch (err) {
                await sendMessage(cb.message.chat.id, `⚠️ ${escapeHtml(err.message)}`, getMainKeyboard());
              }
              continue;
            }

            if (dataStr.startsWith("fb_set_persona:")) {
              const style = dataStr.slice("fb_set_persona:".length).trim();
              try {
                const fbRes = await callAssistantHubApi("fb_configure", { persona_style: style });
                await sendMessage(cb.message.chat.id, fbRes.text, fbRes.keyboard || getMainKeyboard());
              } catch (err) {
                await sendMessage(cb.message.chat.id, `⚠️ ${escapeHtml(err.message)}`, getMainKeyboard());
              }
              continue;
            }

            if (dataStr.startsWith("confirm_tool:")) {
              const cid = dataStr.slice("confirm_tool:".length);
              const pending = pendingConfirmMap.get(cid);
              pendingConfirmMap.delete(cid);
              if (!pending || Date.now() - pending.createdAt > 5 * 60 * 1000) {
                await sendMessage(cb.message.chat.id, "⌛ Yêu cầu xác nhận đã hết hạn.");
                continue;
              }
              try {
                const out = await executeDaemonToolCall(pending.fnName, pending.args);
                await sendMessage(cb.message.chat.id, out?.text || "✅ Đã thực hiện.", out?.keyboard || getMainKeyboard());
              } catch (err) {
                await sendMessage(cb.message.chat.id, `⚠️ ${escapeHtml(err.message)}`, getMainKeyboard());
              }
              continue;
            }
            if (dataStr.startsWith("cancel_tool:")) {
              const cid = dataStr.slice("cancel_tool:".length);
              pendingConfirmMap.delete(cid);
              await sendMessage(cb.message.chat.id, "🚫 Đã hủy thao tác tài chính.");
              continue;
            }

            if (dataStr === "fb_clear_persona_custom") {
              try {
                const fbRes = await callAssistantHubApi("fb_configure", { custom_persona_prompt: "" });
                await sendMessage(cb.message.chat.id, fbRes.text, fbRes.keyboard || getMainKeyboard());
              } catch (err) {
                await sendMessage(cb.message.chat.id, `⚠️ ${escapeHtml(err.message)}`, getMainKeyboard());
              }
              continue;
            }

            if (dataStr.startsWith("fb_reply_prompt:")) {
              const psid = dataStr.slice("fb_reply_prompt:".length).trim();
              pendingPromptMap.set(String(cb.message.chat.id), {
                type: "fb_reply",
                psid,
                createdAt: Date.now(),
              });
              await sendMessage(
                cb.message.chat.id,
                `💬 <b>Nhập nội dung trả lời khách Facebook (<code>${escapeHtml(psid)}</code>) ngay bây giờ:</b>\n<i>(Tin nhắn kế tiếp bạn gửi sẽ được chuyển thẳng sang Messenger của khách; gửi /cancel để hủy)</i>`
              );
              continue;
            }

            if (dataStr.startsWith("fb_resume_ai:")) {
              const psid = dataStr.slice("fb_resume_ai:".length).trim();
              try {
                const fbRes = await callAssistantHubApi("fb_resume_ai", { psid });
                await sendMessage(cb.message.chat.id, fbRes.text, fbRes.keyboard || getMainKeyboard());
              } catch (err) {
                await sendMessage(cb.message.chat.id, `⚠️ ${escapeHtml(err.message)}`, getMainKeyboard());
              }
              continue;
            }

            if (dataStr.startsWith("topup_sup:")) {
              const supCode = dataStr.replace("topup_sup:", "");
              const res = await handleTopupSupplier(supCode);
              await sendMessage(cb.message.chat.id, res.text, res.keyboard);
              continue;
            }

            if (dataStr.startsWith("topup_amt:")) {
              const [, supCode, amtStr] = dataStr.split(":");
              const amount = parseInt(amtStr, 10) || 50000;
              await handleSendTopupQR(cb.message.chat.id, supCode, amount);
              continue;
            }

            if (dataStr.startsWith("check_balance:")) {
              const supCode = dataStr.replace("check_balance:", "");
              const sup = await prisma.supplier.findFirst({
                where: { OR: [{ code: supCode }, { id: supCode }] },
              });
              if (sup) {
                // Refresh real-time balance from the actual bot/API
                const waitMsg = await sendMessage(cb.message.chat.id, `⏳ Đang kiểm tra số dư thực từ <b>${escapeHtml(sup.name)}</b>...`);
                const freshBalance = await refreshSupplierBalance(sup.id);
                const displayBalance = freshBalance !== null ? freshBalance : (sup.currentBalance || 0);
                const balText =
                  `🏢 <b>THÔNG TIN SỐ DƯ: ${escapeHtml(sup.name)}</b>\n\n` +
                  `• Số dư hiện tại: <b>${displayBalance.toLocaleString("vi-VN")}đ</b>` +
                  (freshBalance !== null ? " ✅ <i>(vừa cập nhật)</i>" : " ⚠️ <i>(từ cache)</i>") + "\n" +
                  `• Ngân hàng nạp: <b>${escapeHtml(sup.depositBankId || "MB")}</b> | STK: <code>${escapeHtml(sup.depositAccountNo || "Chưa cập nhật")}</code>\n` +
                  `• Cú pháp: <code>${escapeHtml(sup.depositSyntax || "NAP " + ADMIN_CHAT_ID)}</code>`;
                const kb = {
                  inline_keyboard: [
                    [{ text: "🔄 Refresh lại", callback_data: `check_balance:${sup.code}` }],
                    [{ text: "💳 Nạp tiền vào ví", callback_data: `topup_sup:${sup.code}` }],
                    [{ text: "🔙 Về Menu", callback_data: "cmd:main_menu" }],
                  ],
                };
                if (waitMsg && waitMsg.ok && waitMsg.result && waitMsg.result.message_id) {
                  await editMessageText(cb.message.chat.id, waitMsg.result.message_id, balText, kb);
                } else {
                  await sendMessage(cb.message.chat.id, balText, kb);
                }
              }
              continue;
            }

            if (dataStr === "cmd:prices" || dataStr.startsWith("prices_p:")) {
              const page = dataStr.startsWith("prices_p:") ? parseInt(dataStr.split(":")[1], 10) || 1 : 1;
              const priceView = await handlePricesList(undefined, page);
              if (dataStr.startsWith("prices_p:")) {
                await editMessageText(cb.message.chat.id, cb.message.message_id, priceView.text, priceView.keyboard);
              } else {
                await sendMessage(cb.message.chat.id, priceView.text, priceView.keyboard);
              }
              continue;
            }

            if (dataStr === "cmd:toggles" || dataStr.startsWith("toggles_p:")) {
              const page = dataStr.startsWith("toggles_p:") ? parseInt(dataStr.split(":")[1], 10) || 1 : 1;
              const toggleMenu = await handleToggleMenu(page);
              if (dataStr.startsWith("toggles_p:")) {
                await editMessageText(cb.message.chat.id, cb.message.message_id, toggleMenu.text, toggleMenu.keyboard);
              } else {
                await sendMessage(cb.message.chat.id, toggleMenu.text, toggleMenu.keyboard);
              }
              continue;
            }

            if (dataStr.startsWith("toggle:") || dataStr.startsWith("toggle_p:")) {
              let page = 1;
              let prodId = "";
              let action = "off";
              if (dataStr.startsWith("toggle_p:")) {
                const parts = dataStr.split(":");
                page = parseInt(parts[1], 10) || 1;
                prodId = parts[2];
                action = parts[3];
              } else {
                const parts = dataStr.split(":");
                prodId = parts[1];
                action = parts[2];
              }
              const newStatus = action === "on";
              const updated = await prisma.product.update({
                where: { id: prodId },
                data: { isActive: newStatus },
              });
              await sendMessage(
                cb.message.chat.id,
                `✓ Đã chuyển trạng thái <b>${escapeHtml(updated.title)}</b> sang: ${
                  newStatus ? "🟢 MỞ BÁN" : "🔴 TẠM DỪNG"
                }`
              );
              const toggleMenu = await handleToggleMenu(page);
              await editMessageText(
                cb.message.chat.id,
                cb.message.message_id,
                toggleMenu.text,
                toggleMenu.keyboard
              );
              continue;
            }

            if (dataStr.startsWith("view_order:")) {
              const orderCode = dataStr.replace("view_order:", "");
              const orderView = await handleViewOrder(orderCode);
              await sendMessage(
                cb.message.chat.id,
                orderView.text || orderView.message,
                orderView.keyboard
              );
              continue;
            }

            if (dataStr.startsWith("retry_order:")) {
              const orderCode = dataStr.replace("retry_order:", "");
              await sendMessage(cb.message.chat.id, `⏳ Đang thử lại cấp phát cho đơn <code>${orderCode}</code>...`);
              const retryMsg = await handleRetryOrder(orderCode);
              await sendMessage(cb.message.chat.id, retryMsg, getMainKeyboard());
              continue;
            }

            if (dataStr.startsWith("pending_manual:")) {
              const orderCode = dataStr.replace("pending_manual:", "");
              const resMsg = await handleSetOrderPendingManual(orderCode);
              await sendMessage(cb.message.chat.id, resMsg, getMainKeyboard());
              continue;
            }

            if (dataStr === "cmd:sync") {
              await sendMessage(cb.message.chat.id, "⏳ Đang tự sửa ánh xạ API (nếu có) và đồng bộ kho đa luồng...");
              try {
                const sRes = await callAssistantHubApi("sync_suppliers", {}, 120000);
                await sendMessage(
                  cb.message.chat.id,
                  sRes.text,
                  sRes.keyboard || getMainKeyboard()
                );
              } catch (e) {
                await sendMessage(cb.message.chat.id, `⚠️ Lỗi đồng bộ: ${escapeHtml(e.message)}`, getMainKeyboard());
              }
              continue;
            }
          }
        }
      }
    } catch (err) {
      console.warn("[AssistantDaemon] Polling loop error:", err.message);
      await new Promise((r) => setTimeout(r, 3000));
    }
  }
}

// Clean signal handling
function cleanup() {
  console.log("[AssistantDaemon] Stopping daemon...");
  isRunning = false;
  prisma.$disconnect();
  process.exit(0);
}

process.on("SIGTERM", cleanup);
process.on("SIGINT", cleanup);
process.on("unhandledRejection", (reason) => {
  console.error("[AssistantDaemon] Unhandled Rejection:", reason);
});
process.on("uncaughtException", (err) => {
  console.error("[AssistantDaemon] Uncaught Exception:", err);
});

console.log(
  `[AssistantDaemon] Telegram Admin Assistant started for Bot @Quanlykhodeebot (Admin ID: ${ADMIN_CHAT_ID})...`
);
pollUpdates();
