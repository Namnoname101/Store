import { prisma, ItemStatus } from "@/lib/prisma";
import { resolveProductInstruction } from "@/lib/product-guides";
import { isAllowManualFulfillmentProduct } from "@/lib/product-types";
import { stripVietnameseAccents } from "@/services/telegram-assistant/multi-supplier-catalog.service";
import { notifyFacebookCustomerEscalation } from "@/services/telegram-assistant/notification-dispatcher";
import {
  FbCarouselElement,
  FbQuickReply,
  fetchFbUserProfile,
  sendFbProductCarousel,
  sendFbSenderAction,
  sendFbTextMessage,
} from "./fb-messenger-client";
import {
  appendConversationTurn,
  getConversationHistory,
  getCustomerSession,
  isAiPausedForCustomer,
  pauseAiForCustomer,
  upsertCustomerSession,
} from "./fb-messenger-state.service";

const STORE_BASE_URL = (process.env.NEXT_PUBLIC_APP_URL || "https://daitruongstore.fly.dev").replace(
  /\/+$/,
  ""
);
const GEMINI_API_KEY = process.env.GEMINI_API_KEY || "";
const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-flash-lite-latest";

export interface LiveCatalogSummaryItem {
  id: string;
  slug: string;
  title: string;
  price: number;
  originalPrice?: number | null;
  categorySlug: string;
  categoryName: string;
  description: string;
  stockCount: number;
  url: string;
}

export interface FbReplyPlan {
  text: string;
  carousel?: FbCarouselElement[];
  quickReplies?: FbQuickReply[];
  escalated?: boolean;
  matchedOrderCode?: string;
  matchedProductsCount?: number;
}

const DEFAULT_QUICK_REPLIES: FbQuickReply[] = [
  { content_type: "text", title: "🤖 ChatGPT / AI", payload: "FB_CAT:AI" },
  { content_type: "text", title: "🎬 Netflix / Nhạc", payload: "FB_CAT:ENTERTAINMENT" },
  { content_type: "text", title: "🎨 Canva / Thiết kế", payload: "FB_CAT:DESIGN" },
  { content_type: "text", title: "📸 Locket Gold", payload: "FB_CAT:LOCKET" },
  { content_type: "text", title: "📦 Tra đơn ORD", payload: "FB_TRACK_PROMPT" },
  { content_type: "text", title: "👨‍💻 Gặp chủ shop", payload: "FB_HUMAN_HANDOFF" },
];

function formatVnd(amount: number): string {
  return `${Math.round(amount || 0).toLocaleString("vi-VN")}đ`;
}

function isGreetingOnly(text: string): boolean {
  const clean = stripVietnameseAccents(text)
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!clean || clean.length > 32) return false;
  return /^(h+i+|h+e+s*\s*l+o+o*|h+e+y+|a+l+o+|chao|xin chao|chao shop|chao ban|chao ad|hi shop|hello shop|he lo shop|alo shop|shop oi|ad oi|admin oi|shop|bat dau|start|menu)$/i.test(
    clean
  );
}

function isLikelyProductFollowUp(text: string): boolean {
  const norm = stripVietnameseAccents(text).toLowerCase();
  return /\b(gia|bao nhieu|bao hanh|dung sao|cach dung|mua sao|dat hang|chinh chu|con hang|con ko|con khong|may thang|1 thang|3 thang|1 nam|vinh vien|link|uu dai|giam gia|chi tiet|huong dan|nang cap|cap san)\b/.test(
    norm
  );
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function hasTokenMatch(haystack: string, token: string): boolean {
  if (token.length <= 3) {
    return new RegExp(`(^|[^a-z0-9])${escapeRegex(token)}([^a-z0-9]|$)`).test(haystack);
  }
  return haystack.includes(token);
}

function needsHumanEscalation(text: string): boolean {
  const lower = stripVietnameseAccents(text).toLowerCase();
  return /\b(gap chu shop|gap admin|nhan vien|nguoi that|hoan tien|refund|bao hanh|doi tai khoan|bi khoa|mat goi|sai pass|sai mat khau|khieu nai|loi don|chua nhan duoc hang|nap tien khong vao|chuyen khoan nham)\b/i.test(
    lower
  );
}

function extractOrderCode(text: string): string | null {
  const m = String(text || "").match(/\b(ORD[A-Z0-9]{4,12})\b/i);
  return m ? m[1].toUpperCase() : null;
}

async function fetchLiveInStockCatalog(): Promise<LiveCatalogSummaryItem[]> {
  const products = await prisma.product.findMany({
    where: {
      isActive: true,
      type: { not: "CODEX_CREDIT" },
    },
    include: {
      category: { select: { slug: true, name: true } },
      supplierMapping: { select: { supplierStock: true } },
      items: { where: { status: ItemStatus.AVAILABLE }, select: { id: true } },
    },
    orderBy: [{ price: "asc" }],
  });

  const list: LiveCatalogSummaryItem[] = [];
  for (const p of products) {
    const localStock = p.items.length;
    const supStock = Math.max(0, p.supplierMapping?.supplierStock || 0);
    const manualAllowed = isAllowManualFulfillmentProduct(p);
    const stockCount = manualAllowed
      ? Math.max(localStock + supStock, 99)
      : localStock + supStock;

    if (stockCount <= 0) continue;

    list.push({
      id: p.id,
      slug: p.slug,
      title: p.title,
      price: p.price,
      originalPrice: p.originalPrice,
      categorySlug: p.category?.slug || "",
      categoryName: p.category?.name || "Sản phẩm số",
      description: p.description || "",
      stockCount,
      url: `${STORE_BASE_URL}/products/${p.slug}`,
    });
  }
  return list;
}

const KEYWORD_SYNONYMS: Record<string, string[]> = {
  gpt: ["chatgpt", "openai", "gpt"],
  chatgpt: ["chatgpt", "openai", "gpt"],
  nhac: ["spotify", "youtube", "suno"],
  spotify: ["spotify"],
  phim: ["netflix", "youtube"],
  netflix: ["netflix"],
  youtube: ["youtube"],
  ytb: ["youtube"],
  canva: ["canva"],
  capcut: ["capcut"],
  edit: ["capcut", "meitu", "wink", "adobe"],
  anh: ["meitu", "wink", "adobe", "canva"],
  adobe: ["adobe", "photoshop", "express"],
  photoshop: ["adobe"],
  cad: ["autodesk"],
  autocad: ["autodesk"],
  revit: ["autodesk"],
  autodesk: ["autodesk"],
  hoc: ["coursera", "duolingo", "quizlet", "linkedin", "grammarly", "canva"],
  coursera: ["coursera"],
  linkedin: ["linkedin"],
  zoom: ["zoom"],
  locket: ["locket"],
  gemini: ["gemini", "google"],
  claude: ["claude"],
  grok: ["grok"],
  deepseek: ["deepseek"],
  cursor: ["cursor", "codex"],
  codex: ["codex", "chatgpt"],
  vpn: ["hma", "nordvpn", "vpn"],
  office: ["office", "microsoft", "365"],
  windows: ["windows"],
  buff: ["tang-", "tiktok", "facebook", "instagram"],
  follow: ["tang-follow", "tiktok", "facebook"],
  like: ["tang-like", "tang-tim", "facebook", "tiktok"],
};

const SHORT_VALID_TOKENS = new Set([
  "ai",
  "yt",
  "tv",
  "4k",
  "ms",
  "fb",
  "ig",
  "tt",
  "cc",
  "o3",
  "o1",
  "hd",
]);

export function searchLiveCatalogForQuery(
  catalog: LiveCatalogSummaryItem[],
  rawQuery: string,
  limit: number = 6
): LiveCatalogSummaryItem[] {
  const norm = stripVietnameseAccents(rawQuery).toLowerCase();
  const tokens = norm
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/\s+/)
    .filter(
      (t) =>
        (t.length >= 3 || SHORT_VALID_TOKENS.has(t)) &&
        ![
          "gia",
          "bao",
          "nhieu",
          "con",
          "hang",
          "khong",
          "shop",
          "mua",
          "cho",
          "hoi",
          "ban",
          "goi",
          "tai",
          "khoan",
          "xin",
          "minh",
          "em",
          "anh",
          "chi",
          "voi",
          "nhe",
          "nha",
          "duoc",
          "nao",
          "van",
          "giup",
          "chao",
          "hello",
          "helo",
          "alo",
          "hey",
        ].includes(t)
    );

  if (tokens.length === 0) return [];

  const expandedTokens = new Set<string>();
  for (const t of tokens) {
    expandedTokens.add(t);
    const syns = KEYWORD_SYNONYMS[t];
    if (syns) syns.forEach((s) => expandedTokens.add(s));
  }

  const scored = catalog
    .map((item) => {
      const normSlug = item.slug.toLowerCase();
      const normTitle = stripVietnameseAccents(item.title).toLowerCase();
      const hay = stripVietnameseAccents(
        `${item.title} ${item.slug} ${item.categoryName} ${item.description.slice(0, 160)}`
      ).toLowerCase();
      let score = 0;
      for (const tok of expandedTokens) {
        if (hasTokenMatch(normSlug, tok)) score += 6;
        else if (hasTokenMatch(normTitle, tok)) score += 5;
        else if (hasTokenMatch(hay, tok)) score += 2;
      }
      // Deprioritize micro SMM items unless buyer explicitly asked for buff/like/follow
      const wantsSmm = /\b(buff|tang|follow|like|tim|view|sub|member|tiktok|facebook|shopee)\b/.test(norm);
      if (item.categorySlug === "dich-vu-mxh" && !wantsSmm) {
        score -= 5;
      }
      return { item, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || a.item.price - b.item.price);

  return scored.slice(0, limit).map((x) => x.item);
}

function pickDiversifiedCategoryItems(
  items: LiveCatalogSummaryItem[],
  bucketPatterns: Array<{ pattern: RegExp; maxTake: number; deprioritizeApi?: boolean }>,
  limit: number = 6
): LiveCatalogSummaryItem[] {
  const picked: LiveCatalogSummaryItem[] = [];
  const usedIds = new Set<string>();

  for (const bucket of bucketPatterns) {
    const candidates = items
      .filter((p) => !usedIds.has(p.id) && bucket.pattern.test(`${p.slug} ${p.title}`))
      .sort((a, b) => {
        if (bucket.deprioritizeApi) {
          const aIsApi = /^api-|credit/i.test(a.slug) ? 1 : 0;
          const bIsApi = /^api-|credit/i.test(b.slug) ? 1 : 0;
          if (aIsApi !== bIsApi) return aIsApi - bIsApi;
        }
        return a.price - b.price;
      });
    for (const c of candidates.slice(0, bucket.maxTake)) {
      if (picked.length >= limit) break;
      picked.push(c);
      usedIds.add(c.id);
    }
    if (picked.length >= limit) break;
  }

  if (picked.length < limit) {
    const remaining = items
      .filter((p) => !usedIds.has(p.id))
      .sort((a, b) => {
        const aIsApi = /^api-/i.test(a.slug) ? 1 : 0;
        const bIsApi = /^api-/i.test(b.slug) ? 1 : 0;
        if (aIsApi !== bIsApi) return aIsApi - bIsApi;
        return a.price - b.price;
      });
    for (const r of remaining) {
      if (picked.length >= limit) break;
      picked.push(r);
      usedIds.add(r.id);
    }
  }

  return picked;
}

export function filterCatalogByCategoryKey(
  catalog: LiveCatalogSummaryItem[],
  catKey: string
): LiveCatalogSummaryItem[] {
  const key = catKey.toUpperCase();
  if (key === "AI") {
    const pool = catalog.filter(
      (p) =>
        p.categorySlug === "ai-tool" ||
        /chatgpt|gemini|grok|claude|codex|cursor|deepseek|suno|elevenlabs|minimax/i.test(p.slug)
    );
    return pickDiversifiedCategoryItems(
      pool,
      [
        { pattern: /chatgpt/i, maxTake: 2, deprioritizeApi: true },
        { pattern: /gemini/i, maxTake: 1, deprioritizeApi: true },
        { pattern: /claude/i, maxTake: 1, deprioritizeApi: true },
        { pattern: /grok|cursor|perplexity/i, maxTake: 1, deprioritizeApi: true },
        { pattern: /codex|suno|elevenlabs|deepseek/i, maxTake: 1 },
      ],
      6
    );
  }
  if (key === "ENTERTAINMENT") {
    const pool = catalog.filter(
      (p) =>
        p.categorySlug === "giai-tri" ||
        /netflix|spotify|youtube/i.test(p.slug)
    );
    return pickDiversifiedCategoryItems(
      pool,
      [
        { pattern: /netflix/i, maxTake: 2 },
        { pattern: /youtube/i, maxTake: 2 },
        { pattern: /spotify/i, maxTake: 2 },
      ],
      6
    );
  }
  if (key === "DESIGN") {
    const pool = catalog.filter((p) =>
      /canva|capcut|adobe|autodesk|meitu|wink|figma|coursera|linkedin|zoom/i.test(p.slug)
    );
    return pickDiversifiedCategoryItems(
      pool,
      [
        { pattern: /canva/i, maxTake: 1 },
        { pattern: /capcut/i, maxTake: 1 },
        { pattern: /adobe/i, maxTake: 1 },
        { pattern: /autodesk/i, maxTake: 1 },
        { pattern: /coursera|linkedin|zoom/i, maxTake: 2 },
      ],
      6
    );
  }
  if (key === "LOCKET") {
    return catalog
      .filter((p) => /locket/i.test(p.slug) || /locket/i.test(p.title))
      .slice(0, 6);
  }
  return catalog.filter((p) => p.categorySlug !== "dich-vu-mxh").slice(0, 6);
}

function buildProductCarouselElements(items: LiveCatalogSummaryItem[]): FbCarouselElement[] {
  return items.slice(0, 6).map((p) => {
    const firstBullet = p.description
      .split(/\r?\n/)
      .map((l) => l.replace(/^[•\-*]\s*/, "").trim())
      .find((l) => l.length > 8);
    const subtitle = `Giá: ${formatVnd(p.price)} • Sẵn kho${firstBullet ? ` | ${firstBullet}` : ""}`;
    return {
      title: p.title.slice(0, 80),
      subtitle: subtitle.slice(0, 80),
      default_action: { type: "web_url", url: p.url },
      buttons: [
        { type: "web_url", title: "🛒 Mua ngay", url: p.url },
        { type: "postback", title: "📖 HD & Bảo hành", payload: `FB_GUIDE:${p.slug}` },
        { type: "postback", title: "👨‍💻 Gặp chủ shop", payload: "FB_HUMAN_HANDOFF" },
      ],
    };
  });
}

async function lookupOrderSummaryForCustomer(orderCode: string): Promise<FbReplyPlan> {
  const order = await prisma.order.findFirst({
    where: { orderCode: orderCode.toUpperCase() },
    include: {
      orderItems: {
        include: { product: { select: { title: true, slug: true } } },
      },
    },
  });

  if (!order) {
    return {
      text:
        `🔍 Shop không tìm thấy mã đơn ${orderCode} trên hệ thống.\n\n` +
        `Bạn kiểm tra lại chính xác mã đơn (dạng ORD...) ở trang đặt hàng hoặc email xác nhận giúp shop nhé! Nếu cần kiểm tra chuyển khoản thủ công, bấm "Gặp chủ shop" bên dưới.`,
      quickReplies: DEFAULT_QUICK_REPLIES,
      matchedOrderCode: orderCode,
    };
  }

  const statusLabel: Record<string, string> = {
    PENDING: "⏳ Chờ thanh toán",
    PAID:
      order.upstreamStatus === "COMPLETED" || order.upstreamStatus === "NOT_APPLICABLE"
        ? "✅ Hoàn tất — đã bàn giao tài khoản/key"
        : "🔄 Đã thanh toán — đang cấp phát tự động",
    EXPIRED: "⌛ Hết hạn thanh toán",
    CANCELLED: "❌ Đã hủy",
  };

  const upstreamHint =
    order.status === "PAID" && order.upstreamStatus === "PENDING_MANUAL"
      ? "\n📌 Ghi chú: Đơn nâng cấp chính chủ đang trong hàng đợi xử lý (thường xong sau 5–30 phút)."
      : order.status === "PAID" && order.upstreamStatus === "FAILED"
      ? "\n📌 Ghi chú: Hệ thống đã tự báo chủ shop kiểm tra & cấp bù cho bạn ngay!"
      : "";

  const itemsList = order.orderItems
    .map((it) => `• ${it.product?.title || "Sản phẩm"} (x${it.quantity})`)
    .join("\n");

  const orderUrl = `${STORE_BASE_URL}/orders/${order.orderCode}`;

  return {
    text:
      `📦 THÔNG TIN ĐƠN HÀNG ${order.orderCode}\n` +
      `• Trạng thái: ${statusLabel[order.status] || order.status}\n` +
      `• Tổng tiền: ${formatVnd(order.totalAmount)}\n` +
      `• Sản phẩm:\n${itemsList}${upstreamHint}\n\n` +
      `🔐 Để xem & sao chép tài khoản / hướng dẫn sử dụng an toàn, bạn mở trang đơn hàng trực tiếp tại:\n${orderUrl}`,
    quickReplies: DEFAULT_QUICK_REPLIES,
    matchedOrderCode: order.orderCode,
  };
}

async function generateGeminiSalesReply(params: {
  customerName: string;
  userMessage: string;
  matchedProducts: LiveCatalogSummaryItem[];
  history: Array<{ role: "user" | "model"; text: string }>;
}): Promise<string | null> {
  if (!GEMINI_API_KEY) return null;
  if (
    process.env.NODE_ENV === "test" ||
    process.env.VITEST ||
    process.env.CI ||
    process.env.JEST_WORKER_ID !== undefined
  ) {
    return null;
  }

  const catalogBlock =
    params.matchedProducts.length > 0
      ? params.matchedProducts
          .map(
            (p, idx) =>
              `${idx + 1}. ${p.title} | Giá: ${formatVnd(p.price)} | Tình trạng: Còn hàng (${p.stockCount}) | Link: ${p.url}\n   Mô tả: ${p.description.replace(/\s+/g, " ").slice(0, 220)}`
          )
          .join("\n")
      : "(Chưa có sản phẩm khớp trực tiếp từ khóa — hãy gợi ý khách chọn danh mục AI / Giải trí / Thiết kế / Locket hoặc gửi mã đơn ORD...)";

  const systemPrompt = [
    "Bạn là trợ lý CSKH & tư vấn bán hàng 24/7 của shop Kho DEE (DaiTruong Store - https://daitruongstore.fly.dev) trên Facebook Messenger.",
    "QUY TẮC BẮT BUỘC:",
    "1. Chỉ tư vấn đúng sản phẩm và đúng giá có trong DANH SÁCH SẢN PHẨM LIVE bên dưới. TUYỆT ĐỐI KHÔNG tự bịa giá hay sản phẩm không có trong danh sách.",
    "2. 100% White-Label: KHÔNG BAO GIỜ nhắc tên nhà cung cấp (DKey, Xoài Non, KhoMMO, Canboso, DBot, HackTim...) hay giá nhập/lãi.",
    "3. Luôn dùng tên thế hệ AI mới nhất đúng hãng: Google dùng Gemini 4 Argon / Gemini 3.8 Flash; OpenAI/ChatGPT dùng GPT-6 / GPT-5 / o3; Anthropic dùng Claude 5.5/5.6 — không nhắc phiên bản cũ và KHÔNG gộp nhầm tên model hãng này sang sản phẩm hãng khác.",
    "4. Trả lời tự nhiên, lịch sự, thân thiện bằng tiếng Việt (xưng 'shop' - 'bạn'), đầy đủ ý trong 3–6 dòng (dưới 600 ký tự), dễ đọc trên điện thoại, KHÔNG dùng HTML hay Markdown rườm rà (**).",
    "5. Nhấn mạnh mua trên web https://daitruongstore.fly.dev thanh toán VietQR tự động 24/7, nhận hàng sau 5–30 giây (nếu có thẻ sản phẩm đính kèm bên dưới thì nhắc khách bấm nút 'Mua ngay' ở thẻ phía dưới).",
    "",
    "DANH SÁCH SẢN PHẨM LIVE ĐANG CÒN HÀNG:",
    catalogBlock,
  ].join("\n");

  const contents = [
    ...params.history.map((h) => ({
      role: h.role === "user" ? "user" : "model",
      parts: [{ text: h.text }],
    })),
    {
      role: "user",
      parts: [{ text: `Khách ${params.customerName} nhắn: ${params.userMessage}` }],
    },
  ];

  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${encodeURIComponent(GEMINI_API_KEY)}`;
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: systemPrompt }] },
        contents,
        generationConfig: {
          temperature: 0.4,
          maxOutputTokens: 768,
        },
      }),
      signal: AbortSignal.timeout(10000),
    });

    if (!res.ok) return null;
    const data = await res.json();
    const reply = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!reply || typeof reply !== "string") return null;
    const cleaned = reply.replace(/\*\*/g, "").trim();
    // Guard against truncated 1-word responses (e.g., "Dạ")
    if (cleaned.length < 15) return null;
    return cleaned;
  } catch {
    return null;
  }
}

/**
 * Core deterministic + AI response builder for incoming Facebook Messenger text / postbacks.
 * Exported separately so unit tests can assert real catalog grounding, order lookup,
 * guide resolution, and human handoff cleanly.
 */
export async function buildFbCustomerReplyPlan(params: {
  psid: string;
  customerName: string;
  text?: string;
  payload?: string;
}): Promise<FbReplyPlan> {
  const rawPayload = String(params.payload || "").trim();
  const rawText = String(params.text || "").trim();

  // 1. Explicit Human Escalation
  if (rawPayload === "FB_HUMAN_HANDOFF" || (rawText && needsHumanEscalation(rawText))) {
    const orderCode = extractOrderCode(rawText);
    pauseAiForCustomer(params.psid, 30);
    upsertCustomerSession(params.psid, {
      name: params.customerName,
      lastEscalatedAt: Date.now(),
    });
    await notifyFacebookCustomerEscalation({
      psid: params.psid,
      customerName: params.customerName,
      messageText: rawText || "(Khách bấm nút Gặp chủ shop)",
      matchedOrderCode: orderCode || undefined,
    }).catch(() => {});

    return {
      text:
        `Dạ shop đã chuyển ngay yêu cầu của ${params.customerName} tới chủ shop trên hệ thống trực 24/7 ạ!\n` +
        `Chủ shop sẽ vào nhắn trả lời trực tiếp cho bạn trong ít phút nữa.\n` +
        (orderCode
          ? `📌 Shop đã đính kèm mã đơn ${orderCode} để kiểm tra nhanh cho bạn.`
          : `💡 Nếu bạn cần bảo hành hoặc kiểm tra đơn, bạn có thể nhắn sẵn mã đơn (dạng ORD...) ngay tại đây nhé!`),
      escalated: true,
      matchedOrderCode: orderCode || undefined,
    };
  }

  // 2. Get Started / Welcome Greeting
  if (rawPayload === "FB_GET_STARTED" || (!rawPayload && isGreetingOnly(rawText))) {
    return {
      text:
        `Chào ${params.customerName} đến với Kho DEE (DaiTruong Store)! 👋\n\n` +
        `Shop chuyên cung cấp tài khoản bản quyền & công cụ AI (ChatGPT Plus/Business, Gemini 4 Argon, Claude 5.5, Canva Pro, Netflix 4K, Spotify, Locket Gold, Autodesk, Coursera...) — thanh toán VietQR giao tự động 24/7 tại:\n` +
        `🌐 ${STORE_BASE_URL}\n\n` +
        `Bạn đang quan tâm sản phẩm nào? Chọn nhanh danh mục bên dưới hoặc nhắn tên gói shop báo giá live ngay nhé!`,
      quickReplies: DEFAULT_QUICK_REPLIES,
    };
  }

  // 3. Order Tracking Prompt or Direct ORD Code
  if (rawPayload === "FB_TRACK_PROMPT") {
    return {
      text:
        `📦 Để tra cứu trạng thái đơn hàng tức thì, bạn chỉ cần nhắn mã đơn (ví dụ: ORD123456) ngay vào khung chat này nhé!\n` +
        `Hoặc tra cứu trực tiếp trên web: ${STORE_BASE_URL}/orders`,
      quickReplies: DEFAULT_QUICK_REPLIES,
    };
  }

  const orderCode = extractOrderCode(rawText);
  if (orderCode) {
    return lookupOrderSummaryForCustomer(orderCode);
  }

  // 4. Product Guide & Warranty Postback
  if (rawPayload.startsWith("FB_GUIDE:")) {
    const slug = rawPayload.slice("FB_GUIDE:".length).trim();
    const prod = await prisma.product.findUnique({
      where: { slug },
      select: { slug: true, title: true, type: true, price: true },
    });
    if (prod) {
      upsertCustomerSession(params.psid, { lastProductSlug: prod.slug });
      const guide = resolveProductInstruction({
        slug: prod.slug,
        title: prod.title,
        type: prod.type,
      });
      const stepLines = guide.steps
        .slice(0, 4)
        .map((s, i) => `${i + 1}. ${typeof s === "string" ? s : s.text}`)
        .join("\n");
      return {
        text:
          `📖 ${guide.title}\n` +
          `💰 Giá hiện tại: ${formatVnd(prod.price)}\n\n` +
          `${stepLines}\n` +
          (guide.note ? `\n🛡️ ${guide.note}\n` : "") +
          `\n🛒 Đặt mua tự động 24/7 tại: ${STORE_BASE_URL}/products/${prod.slug}`,
        quickReplies: DEFAULT_QUICK_REPLIES,
      };
    }
  }

  // 5. Category Browse Postback (FB_CAT:AI / ENTERTAINMENT / DESIGN / LOCKET)
  const liveCatalog = await fetchLiveInStockCatalog();
  if (rawPayload.startsWith("FB_CAT:")) {
    const catKey = rawPayload.slice("FB_CAT:".length).trim();
    const catItems = filterCatalogByCategoryKey(liveCatalog, catKey);
    const catTitles: Record<string, string> = {
      AI: "Tài khoản AI (ChatGPT Plus/Business, Gemini, Grok, Claude...)",
      ENTERTAINMENT: "Giải trí (Netflix 4K, Spotify Premium, YouTube Premium...)",
      DESIGN: "Thiết kế & Học tập (Canva Pro, CapCut, Autodesk, Coursera, LinkedIn...)",
      LOCKET: "Locket Gold chính chủ",
    };

    if (catItems.length === 0) {
      return {
        text: `Hiện nhóm sản phẩm này đang tạm hết kho tự động — bạn có thể xem toàn bộ gian hàng tại ${STORE_BASE_URL} hoặc bấm "Gặp chủ shop" để đặt trước nhé!`,
        quickReplies: DEFAULT_QUICK_REPLIES,
      };
    }

    const lines = catItems
      .map((p, i) => `${i + 1}. ${p.title} — ${formatVnd(p.price)}`)
      .join("\n");

    return {
      text:
        `✨ Danh mục ${catTitles[catKey] || "nổi bật"} đang sẵn kho tự động 24/7:\n\n` +
        `${lines}\n\n` +
        `👉 Lướt thẻ sản phẩm bên dưới để bấm "Mua ngay" hoặc xem chi tiết hướng dẫn & bảo hành nhé!`,
      carousel: buildProductCarouselElements(catItems),
      quickReplies: DEFAULT_QUICK_REPLIES,
      matchedProductsCount: catItems.length,
    };
  }

  // 6. Natural Language Sales & CSKH Query (Live DB Search + Gemini AI)
  const matchedProducts = searchLiveCatalogForQuery(liveCatalog, rawText, 5);
  const history = getConversationHistory(params.psid);

  // If user asks follow-up without repeating product name, inject last discussed product
  let contextProducts = matchedProducts;
  if (contextProducts.length === 0 && isLikelyProductFollowUp(rawText)) {
    const sess = getCustomerSession(params.psid);
    if (sess.lastProductSlug) {
      const prevProd = liveCatalog.find((p) => p.slug === sess.lastProductSlug);
      if (prevProd) contextProducts = [prevProd];
    }
  } else if (contextProducts.length > 0) {
    upsertCustomerSession(params.psid, { lastProductSlug: contextProducts[0].slug });
  }

  const aiReply = await generateGeminiSalesReply({
    customerName: params.customerName,
    userMessage: rawText,
    matchedProducts: contextProducts,
    history,
  });

  if (aiReply) {
    return {
      text: aiReply,
      carousel:
        matchedProducts.length > 0 ? buildProductCarouselElements(matchedProducts) : undefined,
      quickReplies: DEFAULT_QUICK_REPLIES,
      matchedProductsCount: matchedProducts.length,
    };
  }

  // Deterministic graceful fallback when Gemini is unavailable
  if (matchedProducts.length > 0) {
    const lines = matchedProducts
      .map((p, i) => `${i + 1}. ${p.title} — ${formatVnd(p.price)} (Còn hàng)`)
      .join("\n");
    return {
      text:
        `Dạ shop đang có sẵn các gói khớp nhu cầu của bạn (giao tự động 24/7):\n\n` +
        `${lines}\n\n` +
        `👉 Bạn bấm nút "Mua ngay" ở thẻ bên dưới để đặt nhanh qua VietQR nhé!`,
      carousel: buildProductCarouselElements(matchedProducts),
      quickReplies: DEFAULT_QUICK_REPLIES,
      matchedProductsCount: matchedProducts.length,
    };
  }

  return {
    text:
      `Dạ shop nhận được tin nhắn của bạn rồi ạ! Bạn đang muốn tìm gói nào (ví dụ: ChatGPT Plus/Business, Gemini Pro, Canva Pro, Netflix 4K, Spotify, Locket Gold...) hay cần tra mã đơn ORD...? Chọn nhanh bên dưới hoặc nhắn tên gói giúp shop nhé!`,
    quickReplies: DEFAULT_QUICK_REPLIES,
    matchedProductsCount: 0,
  };
}

/**
 * End-to-end Messenger webhook event handler:
 * handles echo detection (owner manual reply in Meta Business Suite),
 * human-takeover pause checks, typing indicators, AI/DB replies, and product carousels.
 */
export async function handleIncomingFbMessagingEvent(event: any): Promise<void> {
  // 1. Page Echo (Admin manually replied from Facebook Page / Meta Business Suite)
  if (event?.message?.is_echo) {
    const recipientPsid = event?.recipient?.id;
    // Ignore echoes sent by our own app if metadata indicates bot; otherwise pause AI 30m for human takeover
    if (recipientPsid && !event?.message?.app_id) {
      pauseAiForCustomer(String(recipientPsid), 30);
    }
    return;
  }

  const psid = String(event?.sender?.id || "").trim();
  if (!psid) return;

  const text = String(event?.message?.text || "").trim();
  const payload = String(
    event?.postback?.payload || event?.message?.quick_reply?.payload || ""
  ).trim();

  if (!text && !payload) return;

  // 2. If Admin is currently handling this customer (human takeover), quietly forward new customer message to Telegram instead of interrupting with AI
  if (isAiPausedForCustomer(psid) && payload !== "FB_GET_STARTED") {
    const session = getCustomerSession(psid);
    upsertCustomerSession(psid, { lastMessageAt: Date.now() });
    if (text) {
      await notifyFacebookCustomerEscalation({
        psid,
        customerName: session.name || "Khách Facebook",
        messageText: text,
        isFollowUp: true,
      }).catch(() => {});
    }
    return;
  }

  await sendFbSenderAction(psid, "mark_seen");
  await sendFbSenderAction(psid, "typing_on");

  const existing = getCustomerSession(psid);
  let customerName = existing.name;
  if (!customerName) {
    const prof = await fetchFbUserProfile(psid);
    customerName = prof.name;
  }
  upsertCustomerSession(psid, { name: customerName, lastMessageAt: Date.now() });

  if (text) {
    appendConversationTurn(psid, "user", text);
  }

  const plan = await buildFbCustomerReplyPlan({
    psid,
    customerName,
    text,
    payload,
  });

  if (plan.text) {
    appendConversationTurn(psid, "model", plan.text);
    // If carousel follows, attach quick replies to the carousel instead of duplicating on text
    await sendFbTextMessage(psid, plan.text, plan.carousel ? undefined : plan.quickReplies);
  }

  if (plan.carousel && plan.carousel.length > 0) {
    await sendFbProductCarousel(psid, plan.carousel, plan.quickReplies);
  }

  await sendFbSenderAction(psid, "typing_off");
}
