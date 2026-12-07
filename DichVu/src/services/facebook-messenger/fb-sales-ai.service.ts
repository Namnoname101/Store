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
  FbPersonaStyle,
  getConversationHistory,
  getCustomerSession,
  getEffectiveFbConfig,
  isAiPausedForCustomer,
  pauseAiForCustomer,
  upsertCustomerSession,
} from "./fb-messenger-state.service";

const STORE_BASE_URL = (process.env.NEXT_PUBLIC_APP_URL || "https://daitruongstore.fly.dev").replace(
  /\/+$/,
  ""
);
const GEMINI_API_KEY = process.env.GEMINI_API_KEY || "";
export const FB_PRIMARY_GEMINI_MODEL = (
  process.env.FB_GEMINI_MODEL ||
  process.env.GEMINI_MODEL ||
  "gemini-3.5-flash-lite"
).trim();
const FALLBACK_GEMINI_MODELS = Array.from(
  new Set(
    [
      FB_PRIMARY_GEMINI_MODEL,
      "gemini-3.8-flash",
      "gemini-3.1-flash-lite",
      "gemini-flash-lite-latest",
    ].filter(Boolean)
  )
);

export function getPersonaDisplayLabel(style: FbPersonaStyle): string {
  switch (style) {
    case "playful":
      return "😄 Vui vẻ & Lầy nhẹ (Gen Z)";
    case "professional":
      return "💼 Chuyên nghiệp & Tinh tế";
    case "soulful":
    default:
      return "✨ Gần gũi & Có hồn (Mặc định)";
  }
}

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
  messages?: string[];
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

const LIGHT_CHAT_QUICK_REPLIES: FbQuickReply[] = [
  { content_type: "text", title: "🤖 Xem gói AI", payload: "FB_CAT:AI" },
  { content_type: "text", title: "🎬 Giải trí / Phim", payload: "FB_CAT:ENTERTAINMENT" },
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

function getVietnamTimeContext(): { hour: number; periodLabel: string } {
  const vnNow = new Date(Date.now() + 7 * 60 * 60 * 1000);
  const hour = vnNow.getUTCHours();
  let periodLabel = "buổi tối";
  if (hour >= 5 && hour < 11) periodLabel = "buổi sáng";
  else if (hour >= 11 && hour < 14) periodLabel = "buổi trưa";
  else if (hour >= 14 && hour < 18) periodLabel = "buổi chiều";
  else if (hour >= 18 && hour < 22) periodLabel = "buổi tối";
  else periodLabel = "tối muộn / đêm khuya";
  return { hour, periodLabel };
}

export function splitSoulfulMessengerBubbles(rawText: string): string[] {
  const cleaned = String(rawText || "")
    .replace(/\*\*/g, "")
    .replace(/__+/g, "")
    .trim();
  if (!cleaned) return [];
  const parts = cleaned
    .split(/\s*\|\|\s*/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length <= 3) return parts;
  return [parts[0], parts[1], parts.slice(2).join("\n")];
}

function buildStoreHighlightsBlock(catalog: LiveCatalogSummaryItem[]): string {
  const groups = [
    ...filterCatalogByCategoryKey(catalog, "AI").slice(0, 5),
    ...filterCatalogByCategoryKey(catalog, "ENTERTAINMENT").slice(0, 3),
    ...filterCatalogByCategoryKey(catalog, "DESIGN").slice(0, 3),
    ...filterCatalogByCategoryKey(catalog, "LOCKET").slice(0, 1),
  ];
  const seen = new Set<string>();
  const unique = groups.filter((p) => {
    if (seen.has(p.id)) return false;
    seen.add(p.id);
    return true;
  });
  if (unique.length === 0) return "(Đang cập nhật kho)";
  return unique
    .map((p) => `- ${p.title}: ${formatVnd(p.price)} (${p.url})`)
    .join("\n");
}

export function buildSoulfulSystemPrompt(params: {
  personaStyle: FbPersonaStyle;
  customPersonaPrompt?: string;
  customerName: string;
  isReturningCustomer: boolean;
  isGreeting: boolean;
  hasCarouselAttached: boolean;
  matchedProducts: LiveCatalogSummaryItem[];
  storeHighlightsBlock: string;
}): string {
  const { hour, periodLabel } = getVietnamTimeContext();

  const personaGuide: Record<FbPersonaStyle, string> = {
    soulful: [
      "TÍNH CÁCH & CHẤT GIỌNG (GẦN GŨI & CÓ HỒN):",
      "- Bạn là người trẻ trực page Kho DEE (DaiTruong Store) cực kỳ có tâm, am hiểu công nghệ/AI, nói chuyện tự nhiên, ấm áp và duyên dáng như bạn bè đang nhắn Messenger chứ KHÔNG phải tổng đài tự động.",
      "- Xưng hô tự nhiên 'mình - bạn' (hoặc linh hoạt bắt nhịp theo cách khách xưng: nếu khách gọi 'anh/chị/em/bro/shop' thì đáp lại vừa vặn, lịch sự mà vẫn gần gũi). Không lặp tên đầy đủ kiểu robot ('Chào Nguyễn Văn A đến với...').",
      "- Dùng từ đệm tiếng Việt tự nhiên vừa đủ ('nha', 'nè', 'á', 'hen', 'oke luôn', 'dạ') và tối đa 1–2 emoji tinh tế cho cả lượt nhắn — tuyệt đối không spam icon.",
      "- Biết bắt chuyện theo cảm xúc & bối cảnh (ví dụ khuya rồi thì hỏi thăm nhẹ 'khuya rồi vẫn thức chạy deadline hay cày phim thế 😆', khách bảo sinh viên/học IT thì tư vấn có tâm gói tiết kiệm nhất thay vì bán gói đắt nhất).",
      "- Khi khách đùa, tán gẫu, than chán, hỏi 'bot hay người thật?' hay mặc cả: đáp lại hóm hỉnh, chân thành, tự nhiên rồi khéo léo dẫn chuyện (nếu hỏi bot hay người thì vui vẻ nhận là trợ lý AI trực xuyên đêm nhà Kho DEE, nhớ giá chuẩn hơn cả chủ shop, cần gọi chủ shop thật thì bấm nút là có mặt liền!).",
    ].join("\n"),
    playful: [
      "TÍNH CÁCH & CHẤT GIỌNG (VUI VẺ & LẦY NHẸ GEN Z):",
      "- Bạn là admin Gen Z vui tính, duyên dáng, hay tung hứng nhẹ nhàng kiểu bạn thân công nghệ nhưng tư vấn vẫn siêu có tâm và chốt đơn gọn gàng.",
      "- Xưng 'mình - bạn' hoặc 'shop - bạn' tự nhiên, thỉnh thoảng pha chút dí dỏm duyên ('deal này hời xỉu', 'khuya rồi vẫn thức săn đồ công nghệ hả bro 😆'), không cợt nhả quá đà khi khách đang cần hỏi nghiêm túc.",
      "- Dùng tối đa 1–2 emoji có gu, không spam.",
    ].join("\n"),
    professional: [
      "TÍNH CÁCH & CHẤT GIỌNG (CHUYÊN NGHIỆP & TINH TẾ):",
      "- Bạn là chuyên viên tư vấn công nghệ ấm áp, điềm đạm, rõ ràng và tận tâm của Kho DEE (DaiTruong Store).",
      "- Xưng 'shop - bạn' (hoặc 'em - anh/chị' nếu khách dùng cách xưng đó), câu chữ gọn gàng, lịch sự nhưng vẫn mềm mại, gần gũi như người thật, KHÔNG khô khan kiểu mẫu copy-paste.",
    ].join("\n"),
  };

  const matchedBlock =
    params.matchedProducts.length > 0
      ? params.matchedProducts
          .map(
            (p, idx) =>
              `${idx + 1}. ${p.title} | Giá: ${formatVnd(p.price)} | Còn hàng (${p.stockCount}) | Link: ${p.url}\n   Điểm chính: ${p.description.replace(/\s+/g, " ").slice(0, 220)}`
          )
          .join("\n")
      : "(Tin nhắn chưa nêu tên sản phẩm cụ thể — trò chuyện tự nhiên, hỏi gợi mở nhu cầu hoặc giới thiệu đúng 1–2 gói nổi bật từ danh sách chủ lực nếu hợp ngữ cảnh)";

  const lines = [
    `Bạn đang nhắn tin trực tiếp trên Facebook Messenger của shop Kho DEE (DaiTruong Store - ${STORE_BASE_URL}).`,
    `Bối cảnh hiện tại: ${hour}h giờ Việt Nam (${periodLabel}). Tên hiển thị của khách: "${params.customerName}". Trạng thái: ${params.isReturningCustomer ? "Khách đang nói chuyện tiếp (KHÔNG chào giới thiệu lại cả shop từ đầu!)" : "Tin nhắn mới mở đầu"}.`,
    "",
    personaGuide[params.personaStyle] || personaGuide.soulful,
    "",
    "NHỊP NHẮN TIN MESSENGER NHƯ NGƯỜI THẬT:",
    "- Ngắn gọn, dễ thở trên màn hình điện thoại (tổng cộng 2–5 câu ngắn). Bạn CÓ THỂ tách thành 2 bong bóng tin nhắn tự nhiên bằng ký tự `||` (ví dụ: câu phản ứng/bắt chuyện tự nhiên || câu tư vấn/hỏi ngược gợi mở). Chỉ tách 2 bong bóng khi thấy tự nhiên, không ép buộc.",
    "- TUYỆT ĐỐI TRÁNH: văn mẫu tổng đài ('Cảm ơn quý khách đã liên hệ', 'Tôi có thể giúp gì cho bạn hôm nay?', 'Dưới đây là danh sách sản phẩm...'), tránh gạch đầu dòng khô cứng trừ khi khách hỏi so sánh giá nhiều gói, KHÔNG dùng Markdown (**bold**, #) hay HTML.",
    "- Cuối câu nên có 1 câu hỏi mở nhẹ hoặc gợi ý bước tiếp theo tự nhiên để giữ mạch trò chuyện.",
    "",
    "NGUYÊN TẮC BÁN HÀNG & ĐỘ CHÍNH XÁC (BẮT BUỘC):",
    "1. CHỈ báo đúng giá & đúng sản phẩm có trong 2 danh sách LIVE bên dưới. TUYỆT ĐỐI KHÔNG tự bịa giá, không hứa giảm giá sai thực tế. Nếu khách hỏi gói không có trong kho, nói thật nhẹ nhàng và gợi gói gần nhất đang sẵn kho.",
    "2. 100% White-Label: KHÔNG BAO GIỜ nhắc tên nguồn/nhà cung cấp (DKey, Xoài Non, KhoMMO, Canboso, DBot, HackTim...) hay giá nhập/lãi.",
    "3. Đúng tên thế hệ AI từng hãng: Google = Gemini 4 Argon / Gemini 3.8 Flash; OpenAI/ChatGPT = GPT-6 / GPT-5 / o3; Anthropic = Claude 5.5/5.6 — KHÔNG gộp nhầm model hãng này sang sản phẩm hãng khác.",
    `4. Khi chốt mua: nhắc gọn mua ngay trên web ${STORE_BASE_URL} quét VietQR tự động 24/7, giao sau 5–30 giây.` +
      (params.hasCarouselAttached
        ? " (Lượt này hệ thống CÓ gửi kèm thẻ sản phẩm ngay phía dưới — nhắc ngắn gọn khách lướt thẻ bên dưới bấm 'Mua ngay' là xong, không cần dán lại hết link dài dòng)."
        : ""),
    params.isGreeting
      ? "5. Đây là câu chào/bắt chuyện của khách: đáp lại thật tự nhiên, có hồn theo đúng khung giờ hiện tại, ấm áp như người thật mở lời rồi hỏi nhẹ xem khách đang cần tìm gói AI, giải trí hay thiết kế gì nè."
      : "",
    "",
    "VÍ DỤ VĂN PHONG CHUẨN (HỌC NHỊP ĐIỆU, KHÔNG COPY Y NGUYÊN):",
    "- Khách: 'he lo' (23h tối) -> 'Hê lô bạn nha, khuya rồi mà vẫn thức săn đồ công nghệ hay chạy deadline thế 😆 || Bên mình trực xuyên đêm luôn, bạn đang tia gói AI, xem phim hay app thiết kế nào để mình gợi gói mềm nhất cho nè?'",
    "- Khách: 'sinh viên IT nên mua AI nào ngon bổ rẻ?' -> 'Dân IT thì chuẩn bài nhất cứ ôm ChatGPT hoặc Claude để vừa debug vừa viết code cho sướng tay á bạn || Tầm ngân sách sinh viên thì bên mình có gói ChatGPT sẵn kho tự động 24/7 luôn — bạn ưu tiên code nhiều hay nghiên cứu tài liệu tổng hợp để mình chọn đúng gói cho?'",
    "- Khách: 'mua bên bạn uy tín ko sợ mất acc lắm' -> 'Tâm lý chung mà bạn, mua đồ số ai cũng ngại nhất khoản dùng vài hôm bị văng acc 😅 || Bên mình thanh toán VietQR là hệ thống tự giao sau 5–30 giây kèm bảo hành rõ ràng từng gói trên web, trục trặc gì nhắn thẳng ở đây là chủ shop xử lý liền luôn á.'",
    "",
    "=== SẢN PHẨM KHỚP TRỰC TIẾP VỚI TIN NHẮN ===",
    matchedBlock,
    "",
    "=== CÁC GÓI CHỦ LỰC ĐANG SẴN KHO HÔM NAY (GIÁ LIVE) ===",
    params.storeHighlightsBlock,
  ].filter((l) => l !== "");

  if (params.customPersonaPrompt) {
    lines.push(
      "",
      "=== HƯỚNG DẪN PHONG CÁCH RIÊNG CỦA CHỦ SHOP (ƯU TIÊN TUÂN THỦ) ===",
      params.customPersonaPrompt
    );
  }

  return lines.join("\n");
}

async function generateGeminiSalesReply(params: {
  customerName: string;
  userMessage: string;
  matchedProducts: LiveCatalogSummaryItem[];
  liveCatalog: LiveCatalogSummaryItem[];
  history: Array<{ role: "user" | "model"; text: string }>;
  isReturningCustomer: boolean;
  isGreeting: boolean;
  hasCarouselAttached: boolean;
}): Promise<string[] | null> {
  if (!GEMINI_API_KEY) return null;
  if (
    process.env.NODE_ENV === "test" ||
    process.env.VITEST ||
    process.env.CI ||
    process.env.JEST_WORKER_ID !== undefined
  ) {
    return null;
  }

  const cfg = getEffectiveFbConfig();
  const systemPrompt = buildSoulfulSystemPrompt({
    personaStyle: cfg.personaStyle,
    customPersonaPrompt: cfg.customPersonaPrompt,
    customerName: params.customerName,
    isReturningCustomer: params.isReturningCustomer,
    isGreeting: params.isGreeting,
    hasCarouselAttached: params.hasCarouselAttached,
    matchedProducts: params.matchedProducts,
    storeHighlightsBlock: buildStoreHighlightsBlock(params.liveCatalog),
  });

  // Deduplicate if the latest history entry is already the current user message
  const trimmedHistory = [...params.history];
  const lastHist = trimmedHistory[trimmedHistory.length - 1];
  if (
    lastHist &&
    lastHist.role === "user" &&
    lastHist.text.trim() === params.userMessage.trim()
  ) {
    trimmedHistory.pop();
  }

  const contents = [
    ...trimmedHistory.map((h) => ({
      role: h.role === "user" ? "user" : "model",
      parts: [{ text: h.text }],
    })),
    {
      role: "user",
      parts: [{ text: params.userMessage }],
    },
  ];

  for (const modelName of FALLBACK_GEMINI_MODELS) {
    try {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelName)}:generateContent?key=${encodeURIComponent(GEMINI_API_KEY)}`;
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          system_instruction: { parts: [{ text: systemPrompt }] },
          contents,
          generationConfig: {
            temperature: cfg.personaStyle === "professional" ? 0.65 : 0.85,
            topP: 0.92,
            maxOutputTokens: 900,
          },
        }),
        signal: AbortSignal.timeout(5500),
      });

      if (!res.ok) continue;
      const data = await res.json();
      const parts = data?.candidates?.[0]?.content?.parts;
      const reply = Array.isArray(parts)
        ? parts
            .filter((p: any) => typeof p?.text === "string" && !p?.thought)
            .map((p: any) => p.text)
            .join("")
        : "";
      const bubbles = splitSoulfulMessengerBubbles(reply);
      const joinedLen = bubbles.join(" ").length;
      // Guard against truncated 1-word responses (e.g., "Dạ")
      if (bubbles.length === 0 || joinedLen < 12) continue;
      return bubbles;
    } catch {
      continue;
    }
  }
  return null;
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

  // 2. Get Started button OR Welcome Greeting (use soulful Gemini 3.8 Flash for natural greetings!)
  if (rawPayload === "FB_GET_STARTED") {
    const welcome =
      `Chào bạn ghé Kho DEE (DaiTruong Store) nha! 👋\n\n` +
      `Bên mình sẵn kho tự động 24/7 các gói AI (ChatGPT Plus/Business, Gemini 4 Argon, Claude 5.5), Canva Pro, Netflix 4K, Spotify, Locket Gold... thanh toán VietQR là nhận ngay sau 5–30 giây.\n\n` +
      `Bạn đang tìm gói nào để học, làm việc hay giải trí? Cứ nhắn tự nhiên hoặc bấm chọn nhanh bên dưới nhé!`;
    return {
      text: welcome,
      messages: [welcome],
      quickReplies: DEFAULT_QUICK_REPLIES,
    };
  }

  // 3. Order Tracking Prompt or Direct ORD Code
  if (rawPayload === "FB_TRACK_PROMPT") {
    return {
      text:
        `📦 Bạn cứ gửi mã đơn (kiểu ORD123456) ngay vào đây để mình kiểm tra trạng thái tức thì cho nha!\n` +
        `Hoặc bạn mở trực tiếp trang tra đơn tại: ${STORE_BASE_URL}/orders`,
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
        quickReplies: LIGHT_CHAT_QUICK_REPLIES,
      };
    }
  }

  // 5. Category Browse Postback (FB_CAT:AI / ENTERTAINMENT / DESIGN / LOCKET)
  const liveCatalog = await fetchLiveInStockCatalog();
  if (rawPayload.startsWith("FB_CAT:")) {
    const catKey = rawPayload.slice("FB_CAT:".length).trim();
    const catItems = filterCatalogByCategoryKey(liveCatalog, catKey);
    const catTitles: Record<string, string> = {
      AI: "Tài khoản AI (ChatGPT Plus/Business, Gemini 4 Argon, Grok, Claude...)",
      ENTERTAINMENT: "Giải trí (Netflix 4K, Spotify Premium, YouTube Premium...)",
      DESIGN: "Thiết kế & Học tập (Canva Pro, CapCut, Autodesk, Coursera, LinkedIn...)",
      LOCKET: "Locket Gold chính chủ",
    };

    if (catItems.length === 0) {
      return {
        text: `Nhóm này kho tự động đang tạm hết slot mất rồi 😅 Bạn ngó thêm gian hàng tại ${STORE_BASE_URL} hoặc bấm "Gặp chủ shop" để bên mình giữ suất trước cho nha!`,
        quickReplies: DEFAULT_QUICK_REPLIES,
      };
    }

    const lines = catItems
      .map((p, i) => `${i + 1}. ${p.title} — ${formatVnd(p.price)}`)
      .join("\n");

    return {
      text:
        `✨ Gửi bạn các gói ${catTitles[catKey] || "nổi bật"} đang sẵn kho tự động 24/7 nè:\n\n` +
        `${lines}\n\n` +
        `👉 Bạn lướt thẻ bên dưới bấm "Mua ngay" hoặc nhắn mình biết nhu cầu để chọn đúng gói tiết kiệm nhất nha!`,
      carousel: buildProductCarouselElements(catItems),
      quickReplies: DEFAULT_QUICK_REPLIES,
      matchedProductsCount: catItems.length,
    };
  }

  // 6. Natural Language Soulful Conversation & Sales Query (Live DB + Gemini 3.8 Flash)
  const isGreeting = !rawPayload && isGreetingOnly(rawText);
  const matchedProducts = isGreeting ? [] : searchLiveCatalogForQuery(liveCatalog, rawText, 5);
  const history = getConversationHistory(params.psid);
  const session = getCustomerSession(params.psid);
  const isReturningCustomer = (session.messageCount || 0) > 1 || history.length >= 2;

  // If user asks follow-up without repeating product name, inject last discussed product
  let contextProducts = matchedProducts;
  if (!isGreeting && contextProducts.length === 0 && isLikelyProductFollowUp(rawText)) {
    if (session.lastProductSlug) {
      const prevProd = liveCatalog.find((p) => p.slug === session.lastProductSlug);
      if (prevProd) contextProducts = [prevProd];
    }
  } else if (contextProducts.length > 0) {
    upsertCustomerSession(params.psid, { lastProductSlug: contextProducts[0].slug });
  }

  const hasCarousel = matchedProducts.length > 0;
  const aiBubbles = await generateGeminiSalesReply({
    customerName: params.customerName,
    userMessage: rawText,
    matchedProducts: contextProducts,
    liveCatalog,
    history,
    isReturningCustomer,
    isGreeting,
    hasCarouselAttached: hasCarousel,
  });

  if (aiBubbles && aiBubbles.length > 0) {
    const wantsFullMenu =
      isGreeting ||
      /\b(ban gi|co nhung gi|danh muc|menu|xem shop|san pham nao)\b/.test(
        stripVietnameseAccents(rawText).toLowerCase()
      );
    return {
      text: aiBubbles.join("\n\n"),
      messages: aiBubbles,
      carousel: hasCarousel ? buildProductCarouselElements(matchedProducts) : undefined,
      quickReplies: wantsFullMenu
        ? DEFAULT_QUICK_REPLIES
        : hasCarousel
        ? LIGHT_CHAT_QUICK_REPLIES
        : undefined,
      matchedProductsCount: matchedProducts.length,
    };
  }

  // Deterministic graceful fallbacks (when Gemini is unavailable or in test mode)
  if (isGreeting) {
    const fallbackGreet =
      `Chào bạn đến với Kho DEE nha! 👋\n\n` +
      `Bên mình sẵn kho tự động 24/7 các gói ChatGPT Plus/Business, Gemini 4 Argon, Claude 5.5, Canva Pro, Netflix 4K, Spotify, Locket Gold... tại ${STORE_BASE_URL}.\n` +
      `Bạn đang tìm gói nào thì nhắn tự nhiên hoặc chọn nhanh danh mục bên dưới nhé!`;
    return {
      text: fallbackGreet,
      messages: [fallbackGreet],
      quickReplies: DEFAULT_QUICK_REPLIES,
      matchedProductsCount: 0,
    };
  }

  if (matchedProducts.length > 0) {
    const lines = matchedProducts
      .map((p, i) => `${i + 1}. ${p.title} — ${formatVnd(p.price)} (Còn hàng)`)
      .join("\n");
    return {
      text:
        `Dạ bên mình đang có sẵn mấy gói khớp nhu cầu của bạn nè (giao tự động 24/7):\n\n` +
        `${lines}\n\n` +
        `👉 Bạn bấm "Mua ngay" ở thẻ bên dưới để thanh toán VietQR nhận liền sau 5–30 giây nhé!`,
      carousel: buildProductCarouselElements(matchedProducts),
      quickReplies: LIGHT_CHAT_QUICK_REPLIES,
      matchedProductsCount: matchedProducts.length,
    };
  }

  return {
    text:
      `Mình nhận được tin nhắn rồi nha! Bạn đang tìm gói AI (ChatGPT, Gemini 4 Argon, Claude), giải trí (Netflix, Spotify, YouTube), thiết kế (Canva, CapCut) hay cần tra mã đơn ORD...? Cứ nhắn tự nhiên hoặc chọn nhanh bên dưới để mình hỗ trợ liền nè!`,
    quickReplies: DEFAULT_QUICK_REPLIES,
    matchedProductsCount: 0,
  };
}

/**
 * End-to-end Messenger webhook event handler:
 * handles echo detection (owner manual reply in Meta Business Suite),
 * human-takeover pause checks, typing indicators, natural multi-bubble AI replies, and product carousels.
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

  const plan = await buildFbCustomerReplyPlan({
    psid,
    customerName,
    text,
    payload,
  });

  if (text) {
    appendConversationTurn(psid, "user", text);
  }

  const bubbles =
    plan.messages && plan.messages.length > 0
      ? plan.messages
      : plan.text
      ? [plan.text]
      : [];

  const isTestEnv = Boolean(
    process.env.NODE_ENV === "test" || process.env.VITEST || process.env.JEST_WORKER_ID !== undefined
  );

  if (bubbles.length > 0) {
    appendConversationTurn(psid, "model", bubbles.join(" "));
    const hasCarousel = Boolean(plan.carousel && plan.carousel.length > 0);
    for (let i = 0; i < bubbles.length; i++) {
      const isLastBubble = i === bubbles.length - 1;
      if (i > 0 && !isTestEnv) {
        await sendFbSenderAction(psid, "typing_on");
        await new Promise((r) => setTimeout(r, 550));
      }
      await sendFbTextMessage(
        psid,
        bubbles[i],
        isLastBubble && !hasCarousel ? plan.quickReplies : undefined
      );
    }
  }

  if (plan.carousel && plan.carousel.length > 0) {
    await sendFbProductCarousel(psid, plan.carousel, plan.quickReplies);
  }

  await sendFbSenderAction(psid, "typing_off");
}
