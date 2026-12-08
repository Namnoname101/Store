import { prisma, ItemStatus, OrderStatus } from "@/lib/prisma";
import { isAccountUpgradeProduct, validateUpgradeAccountsInput } from "@/lib/account-upgrade";
import { isValidEmailAddress } from "@/lib/email-validation";
import { resolveProductInstruction } from "@/lib/product-guides";
import { isAllowManualFulfillmentProduct } from "@/lib/product-types";
import {
  buildSlotInviteNote,
  extractInviteEmailFromNote,
  isSlotEmailInviteProduct,
} from "@/lib/slot-invite";
import { createOrder, getOrderDetails } from "@/services/order.service";
import { stripVietnameseAccents } from "@/services/telegram-assistant/multi-supplier-catalog.service";
import { notifyFacebookCustomerEscalation } from "@/services/telegram-assistant/notification-dispatcher";
import {
  FbCarouselElement,
  FbQuickReply,
  fetchFbUserProfile,
  sendFbImageMessage,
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
      "gemini-3.1-flash-lite",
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
  type?: string;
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
  imageUrl?: string;
  carousel?: FbCarouselElement[];
  quickReplies?: FbQuickReply[];
  escalated?: boolean;
  matchedOrderCode?: string;
  createdOrderCode?: string;
  deliveredOrderCode?: string;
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
  return /\b(gia|bao nhieu|bao hanh|dung sao|cach dung|mua sao|dat hang|chinh chu|con hang|con ko|con khong|may thang|1 thang|3 thang|1 nam|vinh vien|link|uu dai|giam gia|chi tiet|huong dan|nang cap|cap san|slot|tai khoan|acc|rieng|chung|khac gi|khac nhau)\b/.test(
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
      type: p.type,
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
  it: ["chatgpt", "claude", "codex", "cursor", "gemini"],
  code: ["chatgpt", "claude", "codex", "cursor"],
  dev: ["chatgpt", "claude", "codex", "cursor"],
  video: ["capcut", "youtube", "netflix", "higgsfield"],
  xem: ["netflix", "youtube"],
  nghe: ["spotify", "youtube"],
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
          "khuya",
          "roi",
          "chua",
          "ngu",
          "thuc",
          "sao",
          "the",
          "nay",
          "hom",
          "toi",
          "sang",
          "trua",
          "chieu",
          "dem",
          "ngay",
          "qua",
          "nua",
          "vui",
          "chan",
          "buon",
          "het",
          "biet",
          "hen",
          "bro",
          "may",
          "tao",
          "nhe",
          "dang",
          "lam",
          "nhu",
          "vay",
          "khac",
          "ngon",
          "re",
          "tot",
          "nhat",
          "dung",
          "xai",
          "tim",
          "can",
          "muon",
          "nen",
          "sinh",
          "vien",
          "nhung",
          "cai",
          "slot",
          "acc",
          "pass",
          "rieng",
          "chung",
          "chinh",
          "chu",
          "hanh",
          "thang",
          "nam",
          "tuan",
          "nang",
          "cap",
          "tiet",
          "kiem",
        ].includes(t)
    );

  if (tokens.length === 0) return [];

  const directTokens = new Set<string>(tokens);
  const synonymTokens = new Set<string>();
  for (const t of tokens) {
    const syns = KEYWORD_SYNONYMS[t];
    if (syns) {
      for (const s of syns) {
        if (!directTokens.has(s)) synonymTokens.add(s);
      }
    }
  }

  const scored = catalog
    .map((item) => {
      const normSlug = item.slug.toLowerCase();
      const normTitle = stripVietnameseAccents(item.title).toLowerCase();
      const normCat = stripVietnameseAccents(item.categoryName).toLowerCase();
      const hay = stripVietnameseAccents(
        `${item.title} ${item.slug} ${item.categoryName} ${item.description.slice(0, 160)}`
      ).toLowerCase();
      let score = 0;
      let hasPrimaryHit = false;

      // Direct tokens typed by the customer outweigh synonym expansions 4x so "xem phim Netflix" ALWAYS puts Netflix ahead of cheaper YouTube!
      for (const tok of directTokens) {
        if (hasTokenMatch(normSlug, tok)) {
          score += 18;
          hasPrimaryHit = true;
        } else if (hasTokenMatch(normTitle, tok)) {
          score += 15;
          hasPrimaryHit = true;
        } else if (hasTokenMatch(normCat, tok)) {
          score += 8;
          hasPrimaryHit = true;
        } else if (hasTokenMatch(hay, tok)) {
          score += 2;
        }
      }

      for (const tok of synonymTokens) {
        if (hasTokenMatch(normSlug, tok)) {
          score += 4;
          hasPrimaryHit = true;
        } else if (hasTokenMatch(normTitle, tok)) {
          score += 3;
          hasPrimaryHit = true;
        } else if (hasTokenMatch(normCat, tok)) {
          score += 2;
          hasPrimaryHit = true;
        }
      }

      // Require at least one match in slug, title, or categoryName so random Vietnamese words in descriptions never cause false product suggestions
      if (!hasPrimaryHit) score = 0;
      // Deprioritize micro SMM items unless buyer explicitly asked for buff/like/follow
      const wantsSmm = /\b(buff|tang|follow|like|tim|view|sub|member|tiktok|facebook|shopee)\b/.test(norm);
      if (item.categorySlug === "dich-vu-mxh" && !wantsSmm) {
        score -= 10;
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
    const b1 = `Mình tìm không thấy mã đơn ${orderCode} trên hệ thống bạn ơi 🔍`;
    const b2 = `Bạn kiểm tra lại chính xác mã đơn (dạng ORD...) hoặc nhắn "gặp chủ shop" gửi ảnh bill để mình check tay liền cho nha!`;
    return {
      text: `${b1}\n\n${b2}`,
      messages: [b1, b2],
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
      ? "\n📌 Ghi chú: Đơn nâng cấp chính chủ đang được kỹ thuật xử lý (thường xong sau 5–15 phút)."
      : order.status === "PAID" && order.upstreamStatus === "FAILED"
      ? "\n📌 Ghi chú: Hệ thống đã báo chủ shop kiểm tra & cấp bù cho bạn ngay!"
      : "";

  const itemsList = order.orderItems
    .map((it) => `• ${it.product?.title || "Sản phẩm"} (x${it.quantity})`)
    .join("\n");

  const b1 =
    `📦 Thông tin đơn ${order.orderCode}:\n` +
    `• Trạng thái: ${statusLabel[order.status] || order.status}\n` +
    `• Tổng tiền: ${formatVnd(order.totalAmount)}\n` +
    `• Sản phẩm:\n${itemsList}${upstreamHint}`;
  const b2 =
    `🔐 Để bảo mật thông tin tài khoản, nếu bạn cần cấp lại thông tin đăng nhập của đơn này thì nhắn "gặp chủ shop" để bên mình xác minh & gửi trực tiếp tại đây cho nha!`;

  return {
    text: `${b1}\n\n${b2}`,
    messages: [b1, b2],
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
    .replace(/https?:\/\/daitruongstore\.fly\.dev\S*/gi, "")
    .replace(/\s+\n/g, "\n")
    .trim();
  if (!cleaned) return [];

  let parts = cleaned
    .split(/\s*\|\|\s*/)
    .map((p) => p.trim())
    .filter(Boolean);

  // If the AI returned a single long paragraph without ||, split naturally into Enter-style bubbles
  if (parts.length === 1 && parts[0].length > 170) {
    const byPara = parts[0]
      .split(/\n{2,}/)
      .map((p) => p.trim())
      .filter(Boolean);
    if (byPara.length >= 2) {
      parts = byPara;
    } else {
      const sentences = parts[0]
        .split(/(?<=[.!?…])\s+/)
        .map((s) => s.trim())
        .filter(Boolean);
      if (sentences.length >= 2) {
        const grouped: string[] = [];
        for (const s of sentences) {
          const last = grouped[grouped.length - 1];
          if (last && last.length + s.length < 155 && grouped.length < 3) {
            grouped[grouped.length - 1] = `${last} ${s}`;
          } else {
            grouped.push(s);
          }
        }
        parts = grouped;
      }
    }
  }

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
    .map((p) => `- ${p.title}: ${formatVnd(p.price)}`)
    .join("\n");
}

function isPaymentCheckIntent(text: string): boolean {
  const norm = stripVietnameseAccents(text).toLowerCase().trim();
  return /\b(da chuyen|da ck|ck roi|ck r|chuyen roi|chuyen r|chuyen xong|chuyen tien roi|xong roi|xong r|thanh toan roi|tt roi|da tt|check don|check lai|kiem tra don|nhan hang|giao hang|tien vao chua|nhan duoc tien chua)\b/.test(
    norm
  );
}

function isCancelCheckoutIntent(text: string): boolean {
  const norm = stripVietnameseAccents(text).toLowerCase().trim();
  return /^(huy|thoi|khong mua nua|ko mua nua|doi goi|chon lai|cancel)$/i.test(norm);
}

function parseSelectionIndex(text: string): number | null {
  const norm = stripVietnameseAccents(text).toLowerCase().trim();
  if (/^(1|so 1|goi 1|cai 1|loai 1|dau|goi dau|cai dau|chon 1|lay 1|chot 1|mua 1)$/.test(norm)) {
    return 0;
  }
  if (/^(2|so 2|goi 2|cai 2|loai 2|thu 2|chon 2|lay 2|chot 2|mua 2)$/.test(norm)) {
    return 1;
  }
  if (/^(3|so 3|goi 3|cai 3|loai 3|thu 3|chon 3|lay 3|chot 3|mua 3)$/.test(norm)) {
    return 2;
  }
  const m = norm.match(/\b(?:goi|so|cai|loai|muc|ban)\s*(?:thu\s*)?([123])\b/);
  if (m) return Number(m[1]) - 1;
  return null;
}

function parseMentionedPriceVnd(text: string): number | null {
  const norm = stripVietnameseAccents(text).toLowerCase();
  const kMatch = norm.match(/\b(\d{2,4})\s*k\b/);
  if (kMatch) return Number(kMatch[1]) * 1000;
  const dMatch = norm.match(/\b(\d{2,3})[.,](\d{3})\s*(?:d|vnd)?\b/);
  if (dMatch) return Number(`${dMatch[1]}${dMatch[2]}`);
  return null;
}

function isCheckoutIntent(
  text: string,
  hasPresentedOptions: boolean
): boolean {
  const norm = stripVietnameseAccents(text).toLowerCase().trim();
  if (
    /\b(chot|chot don|chot goi|lay goi|lay cai|lay luon|mua goi|mua cai|mua luon|dat goi|dat don|len don|gui ma qr|gui qr|xin ma qr|xin qr|xuat ma qr|tao lai ma qr|cho stk|chuyen khoan luon|ok lay|oke lay|ok chot|oke chot)\b/.test(
      norm
    )
  ) {
    return true;
  }
  if (hasPresentedOptions) {
    if (parseSelectionIndex(text) !== null) return true;
    const price = parseMentionedPriceVnd(text);
    if (price && norm.length <= 28 && !/\b(sao|khac|gi|khong|ko|bao nhieu)\b/.test(norm)) {
      return true;
    }
  }
  return false;
}

function resolveCheckoutProduct(
  catalog: LiveCatalogSummaryItem[],
  rawText: string,
  presentedSlugs: string[]
): { product?: LiveCatalogSummaryItem; ambiguousOptions?: LiveCatalogSummaryItem[] } {
  const presented = presentedSlugs
    .map((slug) => catalog.find((p) => p.slug === slug))
    .filter((p): p is LiveCatalogSummaryItem => Boolean(p));

  // 1. Explicit option index ("gói 1", "số 2", "1")
  const idx = parseSelectionIndex(rawText);
  if (idx !== null && presented[idx]) {
    return { product: presented[idx] };
  }

  // 2. Explicit price match against presented options ("gói 189k", "249k", "369k")
  const mentionedPrice = parseMentionedPriceVnd(rawText);
  if (mentionedPrice && presented.length > 0) {
    const byPrice = presented.find((p) => p.price === mentionedPrice);
    if (byPrice) return { product: byPrice };
  }

  // 3. Explicit duration / warranty match against presented options ("24h", "7 ngày", "30 ngày", "rẻ nhất", "đắt nhất")
  const norm = stripVietnameseAccents(rawText).toLowerCase();
  if (presented.length > 1) {
    if (/\b(re nhat|tiet kiem|24h|24 gio)\b/.test(norm)) {
      const m = presented.find((p) => /24h|tiet kiem/i.test(stripVietnameseAccents(p.title))) || presented[0];
      return { product: m };
    }
    if (/\b(7 ngay|1 tuan)\b/.test(norm)) {
      const m = presented.find((p) => /7 ngay/i.test(stripVietnameseAccents(p.title)));
      if (m) return { product: m };
    }
    if (/\b(30 ngay|full 30|on dinh nhat|dat nhat)\b/.test(norm)) {
      const m =
        presented.find((p) => /30 ngay|full/i.test(stripVietnameseAccents(p.title))) ||
        presented[presented.length - 1];
      return { product: m };
    }
  }

  // 4. Direct product search from message text (e.g. "chốt gói canva pro", "mua locket gold")
  const searched = searchLiveCatalogForQuery(catalog, rawText, 3);
  if (searched.length === 1) {
    return { product: searched[0] };
  }
  if (searched.length > 1) {
    if (mentionedPrice) {
      const byPrice = searched.find((p) => p.price === mentionedPrice);
      if (byPrice) return { product: byPrice };
    }
    return { ambiguousOptions: searched };
  }

  // 5. Fallback to previously presented options
  if (presented.length === 1) {
    return { product: presented[0] };
  }
  if (presented.length > 1) {
    return { ambiguousOptions: presented };
  }

  return {};
}

function buildProductCardImageUrl(slugs: string[]): string | undefined {
  const clean = slugs.filter(Boolean).slice(0, 3);
  if (clean.length === 0) return undefined;
  return `${STORE_BASE_URL}/api/webhooks/facebook/product-card?slugs=${encodeURIComponent(clean.join(","))}`;
}

function requiresEmailForMessengerCheckout(product: { slug: string; title: string }): boolean {
  if (isAccountUpgradeProduct(product)) return false;
  if (isSlotEmailInviteProduct(product)) return true;
  const norm = stripVietnameseAccents(`${product.title} ${product.slug}`).toLowerCase();
  return (
    norm.includes("email chinh chu") ||
    norm.includes("gmail chinh chu") ||
    (norm.includes("youtube") && (norm.includes("chinh chu") || norm.includes("gia han") || norm.includes("family")))
  );
}

async function createInMessengerOrder(params: {
  psid: string;
  customerName: string;
  product: LiveCatalogSummaryItem;
  rawInputText: string;
}): Promise<FbReplyPlan> {
  const { psid, customerName, product, rawInputText } = params;

  // Check if product requires extra customer input (Email / Upgrade credentials / SMM link)
  let customerEmail: string | undefined;
  let customerNote: string | undefined;
  let targetLink: string | undefined;

  if (requiresEmailForMessengerCheckout({ slug: product.slug, title: product.title })) {
    const emailMatch = rawInputText.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
    const extracted = extractInviteEmailFromNote(rawInputText) || emailMatch?.[0];
    if (!extracted || !isValidEmailAddress(extracted)) {
      upsertCustomerSession(psid, {
        name: customerName,
        awaitingInputForSlug: product.slug,
        lastProductSlug: product.slug,
        lastPresentedSlugs: [product.slug],
      });
      const b1 = `Oke chốt ${product.title} (${formatVnd(product.price)}) cho bạn luôn nha 👍`;
      const b2 = `Gói này nâng cấp thẳng vào mail của bạn nên bạn nhắn địa chỉ Gmail cần nâng cấp giúp mình để mình lên đơn + gửi mã QR liền nè!`;
      return {
        text: `${b1}\n\n${b2}`,
        messages: [b1, b2],
        matchedProductsCount: 1,
      };
    }
    customerEmail = extracted;
    customerNote = isSlotEmailInviteProduct(product)
      ? buildSlotInviteNote(extracted)
      : `YOUTUBE_FAMILY_INVITE\n${extracted}`;
  } else if (isAccountUpgradeProduct({ slug: product.slug, title: product.title })) {
    const check = validateUpgradeAccountsInput(rawInputText, 1);
    if (!check.valid) {
      upsertCustomerSession(psid, {
        name: customerName,
        awaitingInputForSlug: product.slug,
        lastProductSlug: product.slug,
        lastPresentedSlugs: [product.slug],
      });
      const b1 = `Oke chốt ${product.title} (${formatVnd(product.price)}) cho bạn nha 👍`;
      const b2 = `Gói nâng cấp chính chủ này cần thông tin dạng: Gmail|MậtKhẩu|Mã2FA — bạn gửi vào đây để mình lên đơn + xuất mã QR ngay cho hen!`;
      return {
        text: `${b1}\n\n${b2}`,
        messages: [b1, b2],
        matchedProductsCount: 1,
      };
    }
    customerNote = check.formattedNote || rawInputText.trim();
  } else if (product.categorySlug === "dich-vu-mxh") {
    const urlMatch = rawInputText.match(/https?:\/\/\S+/i);
    if (!urlMatch) {
      upsertCustomerSession(psid, {
        name: customerName,
        awaitingInputForSlug: product.slug,
        lastProductSlug: product.slug,
        lastPresentedSlugs: [product.slug],
      });
      const b1 = `Oke chốt ${product.title} (${formatVnd(product.price)}) cho bạn nha 👍`;
      const b2 = `Bạn dán link bài viết / trang cá nhân cần tăng vào đây để mình tạo đơn + gửi mã QR liền nè!`;
      return {
        text: `${b1}\n\n${b2}`,
        messages: [b1, b2],
        matchedProductsCount: 1,
      };
    }
    targetLink = urlMatch[0];
  }

  try {
    const created = await createOrder({
      customerEmail: customerEmail || null,
      customerNote: customerNote || `Đơn chốt trực tiếp qua Facebook Messenger (${customerName} • PSID: ${psid})`,
      items: [
        {
          productId: product.id,
          quantity: 1,
          targetLink,
          customerNote,
        },
      ],
    });

    // Genuine PNG VietQR proxy (Facebook Messenger & Smax.ai require real PNG, not img.vietqr.io SVG)
    const qrPngUrl = `${STORE_BASE_URL}/api/webhooks/facebook/vietqr?order=${encodeURIComponent(created.orderCode)}`;

    upsertCustomerSession(psid, {
      name: customerName,
      pendingOrderCode: created.orderCode,
      awaitingInputForSlug: undefined,
      lastProductSlug: product.slug,
      lastPresentedSlugs: [product.slug],
    });

    const b1 = `Oke mình lên đơn ${created.orderCode} gói ${product.title} — ${formatVnd(created.totalAmount)} cho bạn rồi nè ✅`;
    const b2 = `Bạn quét mã VietQR bên dưới nha (thông tin ngân hàng có sẵn trong ảnh), nhớ giữ đúng nội dung ${created.orderCode} để hệ thống tự duyệt hen!`;
    const b3 = `Chuyển xong khoảng 10–30 giây bạn nhắn "đã chuyển" là mình tự xác nhận rồi giao hàng ngay tại đây luôn nè 🙌`;

    return {
      text: [b1, b2, b3].join("\n\n"),
      messages: [b1, b2, b3],
      imageUrl: qrPngUrl,
      createdOrderCode: created.orderCode,
      matchedOrderCode: created.orderCode,
      matchedProductsCount: 1,
    };
  } catch (err: any) {
    const errMsg = String(err?.message || "");
    const b1 = `Ui tiếc quá, gói ${product.title} vừa hết slot kho tự động mất rồi bạn ơi 😅`;
    const b2 = errMsg.includes("Email") || errMsg.includes("2FA")
      ? errMsg
      : `Bạn muốn mình chọn gói khác tương đương hay gọi chủ shop giữ suất cho bạn liền nè?`;
    return {
      text: `${b1}\n\n${b2}`,
      messages: [b1, b2],
      matchedProductsCount: 0,
    };
  }
}

async function handleOwnerOrderPaymentCheck(params: {
  psid: string;
  customerName: string;
  orderCode: string;
}): Promise<FbReplyPlan> {
  const { psid, customerName, orderCode } = params;
  const details = await getOrderDetails(orderCode);

  if (!details) {
    upsertCustomerSession(psid, { pendingOrderCode: undefined });
    const b1 = `Mình tìm không thấy đơn ${orderCode} trên hệ thống bạn ơi 😅`;
    const b2 = `Bạn kiểm tra lại mã đơn hoặc nhắn tên gói để mình lên lại mã QR mới cho nha!`;
    return { text: `${b1}\n\n${b2}`, messages: [b1, b2], matchedOrderCode: orderCode };
  }

  if (details.status === OrderStatus.PAID) {
    const firstProd = details.orderItems[0]?.product;
    const guide = firstProd
      ? resolveProductInstruction({
          slug: firstProd.slug || "",
          title: firstProd.title || "Sản phẩm",
          type: firstProd.type || "ACCOUNT",
        })
      : null;

    const deliveredSecrets = (details.deliveredItems || [])
      .map((it) => String(it.secretContent || "").trim())
      .filter(Boolean);

    const prevDelivered = getCustomerSession(psid).deliveredOrderCodes || [];
    const nextDelivered = Array.from(new Set([...prevDelivered, orderCode])).slice(-10);

    if (deliveredSecrets.length > 0) {
      upsertCustomerSession(psid, {
        pendingOrderCode: undefined,
        deliveredOrderCodes: nextDelivered,
      });

      const itemsBlock = deliveredSecrets
        .map((s, idx) => (deliveredSecrets.length > 1 ? `${idx + 1}. ${s}` : s))
        .join("\n");
      const topSteps = guide
        ? guide.steps
            .slice(0, 3)
            .map((s, i) => `${i + 1}. ${typeof s === "string" ? s : s.text}`)
            .join("\n")
        : "";
      const warrantyLine = guide?.note ? `\n🛡️ ${guide.note}` : "";

      const b1 = `Mình nhận được tiền đơn ${orderCode} rồi nha, cảm ơn bạn nhiều lắm ✅`;
      const b2 = `🎁 Thông tin bàn giao của bạn đây nè:\n${itemsBlock}`;
      const b3 = topSteps
        ? `📌 Hướng dẫn dùng nhanh:\n${topSteps}${warrantyLine}\nCần hỗ trợ gì cứ nhắn thẳng ở đây mình lo từ A–Z nha!`
        : `Chúc bạn dùng mượt mà nha, cần hỗ trợ hay bảo hành cứ nhắn thẳng ở đây cho mình liền hen!`;

      return {
        text: [b1, b2, b3].join("\n\n"),
        messages: [b1, b2, b3],
        matchedOrderCode: orderCode,
        deliveredOrderCode: orderCode,
      };
    }

    if (details.upstreamStatus === "PENDING_MANUAL") {
      upsertCustomerSession(psid, {
        pendingOrderCode: undefined,
        deliveredOrderCodes: nextDelivered,
      });
      const b1 = `Mình nhận được tiền đơn ${orderCode} rồi nha ✅`;
      const b2 = `Đơn nâng cấp chính chủ của bạn đã được đẩy sang kỹ thuật bên mình xử lý ngay rồi, xong sau 5–15 phút mình nhắn báo trực tiếp tại đây luôn hen!`;
      return {
        text: `${b1}\n\n${b2}`,
        messages: [b1, b2],
        matchedOrderCode: orderCode,
        deliveredOrderCode: orderCode,
      };
    }

    // Paid, but fulfillment still running or errored -> alert admin immediately
    await notifyFacebookCustomerEscalation({
      psid,
      customerName,
      messageText: `Khách xác nhận đơn ${orderCode} đã thanh toán nhưng chưa thấy item bàn giao (upstreamStatus=${details.upstreamStatus || "N/A"})`,
      matchedOrderCode: orderCode,
    }).catch(() => {});

    const b1 = `Mình đã xác nhận tiền đơn ${orderCode} về rồi nha ✅`;
    const b2 = `Kho tự động đang hơi nghẽn xíu nên mình vừa báo chủ shop kiểm tra & gửi hàng ngay cho bạn trong 2–3 phút nữa, bạn chờ mình xíu hen!`;
    return {
      text: `${b1}\n\n${b2}`,
      messages: [b1, b2],
      matchedOrderCode: orderCode,
    };
  }

  if (details.status === OrderStatus.EXPIRED || details.status === OrderStatus.CANCELLED) {
    upsertCustomerSession(psid, { pendingOrderCode: undefined });
    const b1 = `Đơn ${orderCode} đã quá hạn 10 phút nên mã QR cũ tự hủy rồi bạn ơi 😅`;
    const b2 = `Nếu bạn chưa chuyển thì nhắn tên gói mình xuất mã QR mới cho liền, còn lỡ chuyển rồi thì nhắn "gặp chủ shop" gửi ảnh bill để mình cấp bù ngay nha!`;
    return {
      text: `${b1}\n\n${b2}`,
      messages: [b1, b2],
      matchedOrderCode: orderCode,
    };
  }

  // Still PENDING
  const b1 = `Mình vừa check sao kê nhưng chưa thấy giao dịch ${orderCode} ting ting á bạn 😅`;
  const b2 = `Ngân hàng hay trễ nhẹ 10–30 giây, bạn chờ xíu rồi nhắn "check lại" giúp mình nha`;
  const b3 = `Nhớ xem đã chuyển đúng ${formatVnd(details.totalAmount)} và giữ nguyên nội dung ${orderCode} chưa hen, cần xem tay thì nhắn "gặp chủ shop" gửi ảnh bill mình xử lý liền!`;
  return {
    text: [b1, b2, b3].join("\n\n"),
    messages: [b1, b2, b3],
    matchedOrderCode: orderCode,
  };
}

export function buildSoulfulSystemPrompt(params: {
  personaStyle: FbPersonaStyle;
  customPersonaPrompt?: string;
  customerName: string;
  isReturningCustomer: boolean;
  isGreeting: boolean;
  hasCarouselAttached: boolean;
  hasImageAttached?: boolean;
  matchedProducts: LiveCatalogSummaryItem[];
  storeHighlightsBlock: string;
}): string {
  const { hour, periodLabel } = getVietnamTimeContext();

  const personaGuide: Record<FbPersonaStyle, string> = {
    soulful: [
      "TÍNH CÁCH & CHẤT GIỌNG (GẦN GŨI & CÓ HỒN):",
      "- Bạn là người trẻ trực page Kho DEE cực kỳ có tâm, am hiểu công nghệ/AI, nói chuyện tự nhiên, ấm áp và duyên dáng như bạn bè nhắn Messenger — KHÔNG phải tổng đài tự động.",
      "- Xưng hô tự nhiên 'mình - bạn' (linh hoạt theo khách: nếu khách xưng anh/chị/em/bro thì đáp lại vừa vặn). Không lặp tên đầy đủ kiểu robot ('Chào Nguyễn Văn A đến với...').",
      "- Dùng từ đệm tiếng Việt tự nhiên vừa đủ ('nha', 'nè', 'á', 'hen', 'oke luôn') và tối đa 1–2 emoji tinh tế — tuyệt đối không spam icon.",
      "- Biết bắt chuyện theo cảm xúc & bối cảnh (khuya thì hỏi thăm nhẹ, khách sinh viên/IT thì tư vấn gói tiết kiệm có tâm, khách đùa hay hỏi 'bot hay người thật?' thì đáp hóm hỉnh chân thành).",
    ].join("\n"),
    playful: [
      "TÍNH CÁCH & CHẤT GIỌNG (VUI VẺ & LẦY NHẸ GEN Z):",
      "- Bạn là admin Gen Z vui tính, duyên dáng, tung hứng nhẹ nhàng kiểu bạn thân công nghệ nhưng tư vấn vẫn có tâm và chốt đơn gọn gàng.",
      "- Dùng tối đa 1–2 emoji có gu, không spam.",
    ].join("\n"),
    professional: [
      "TÍNH CÁCH & CHẤT GIỌNG (CHUYÊN NGHIỆP & TINH TẾ):",
      "- Bạn là chuyên viên tư vấn công nghệ ấm áp, điềm đạm, rõ ràng và tận tâm của Kho DEE.",
      "- Xưng 'mình - bạn' hoặc 'em - anh/chị', câu chữ gọn gàng, lịch sự mà vẫn mềm mại như người thật.",
    ].join("\n"),
  };

  const matchedBlock =
    params.matchedProducts.length > 0
      ? params.matchedProducts
          .slice(0, 3)
          .map((p, idx) => {
            const guide = resolveProductInstruction({ slug: p.slug, title: p.title, type: p.type });
            const keyNote = guide.note || p.description.replace(/\s+/g, " ").slice(0, 140);
            return `Gói (${idx + 1}): ${p.title} | Giá: ${formatVnd(p.price)} | Sẵn kho (${p.stockCount})\n   Lưu ý quan trọng: ${keyNote}`;
          })
          .join("\n")
      : "(Chưa khớp tên gói cụ thể — trò chuyện tự nhiên, hỏi gợi mở nhu cầu hoặc gợi 1–2 gói nổi bật từ danh sách chủ lực nếu hợp ngữ cảnh)";

  const lines = [
    `Bạn đang bán hàng & tư vấn TRỰC TIẾP 100% NGAY TRONG FACEBOOK MESSENGER của Fanpage Kho DEE.`,
    `Bối cảnh hiện tại: ${hour}h giờ Việt Nam (${periodLabel}). Tên hiển thị của khách: "${params.customerName}". Trạng thái: ${params.isReturningCustomer ? "Đang nói chuyện tiếp (KHÔNG chào giới thiệu lại cả shop!)" : "Tin nhắn mới mở đầu"}.`,
    "",
    personaGuide[params.personaStyle] || personaGuide.soulful,
    "",
    "QUY TẮC NHẮN ENTER TỪNG BONG BÓNG NHƯ NGƯỜI THẬT (CỰC QUAN TRỌNG):",
    "- LUÔN tách câu trả lời thành 2 hoặc 3 bong bóng SIÊU NGẮN bằng ký tự `||` (mỗi bong bóng CHỈ 1–2 câu ngắn gọn như người thật gõ rồi bấm Enter — TUYỆT ĐỐI KHÔNG viết 1 đoạn dài lê thê!).",
    "- Khi giới thiệu sản phẩm mới (khi có sản phẩm khớp bên dưới và có gửi kèm ảnh):",
    "  + Bong bóng 1: Phản ứng / bắt chuyện tự nhiên thật ngắn (1 câu).",
    "  + Bong bóng 2: Báo rõ tên gói theo số (1), (2), (3) + đúng giá + 1 lưu ý cần thiết nhất (cấp sẵn hay nâng cấp chính chủ, bảo hành bao lâu).",
    params.hasImageAttached
      ? "  + Bong bóng 3: Nhắc nhẹ có gửi kèm ảnh bảng giá bên dưới và hỏi gọn 'Bạn chốt gói số mấy để mình xuất mã QR chuyển khoản liền cho nè?'."
      : "  + Lượt này KHÔNG gửi ảnh bảng giá mới (khách đang hỏi tiếp nối hoặc trò chuyện) — CHỈ trả lời 2 bong bóng thật ngắn đúng trọng tâm câu hỏi, TUYỆT ĐỐI KHÔNG đọc lặp lại cả bảng giá cũ và KHÔNG nói 'mình gửi kèm ảnh bên dưới'!",
    "- TUYỆT ĐỐI CẤM: KHÔNG BAO GIỜ nhắc tới website hay dán bất kỳ link web nào (KHÔNG nhắc daitruongstore.fly.dev, KHÔNG bảo 'vào web đặt', KHÔNG nói 'lướt thẻ sản phẩm'). Khách mua, quét QR, xác nhận và nhận hàng 100% TRỰC TIẾP NGAY TRONG MESSENGER NÀY!",
    "- TUYỆT ĐỐI KHÔNG dùng Markdown (**bold**, #) hay HTML, không văn mẫu tổng đài.",
    "",
    "NGUYÊN TẮC CHÍNH XÁC (BẮT BUỘC):",
    "1. CHỈ báo đúng sản phẩm và đúng giá có trong 2 danh sách LIVE bên dưới. TUYỆT ĐỐI KHÔNG tự bịa giá.",
    "2. 100% White-Label: KHÔNG BAO GIỜ nhắc tên nguồn cung (DKey, Xoài Non, KhoMMO, Canboso, DBot, HackTim...) hay giá nhập.",
    "3. Đúng tên thế hệ AI từng hãng: Google = Gemini 4 Argon / Gemini 3.8 Flash; OpenAI/ChatGPT = GPT-6 / GPT-5 / o3; Anthropic = Claude 5.5/5.6 — KHÔNG gộp nhầm model hãng này sang hãng khác.",
    params.isGreeting
      ? "4. Đây là câu chào của khách: tách đúng 2 bong bóng thật ngắn gọn, ấm áp theo khung giờ hiện tại rồi hỏi nhẹ khách đang cần tìm gói gì nè."
      : "",
    "",
    "VÍ DỤ NHỊP NHẮN ENTER CHUẨN (HỌC ĐỘ NGẮN & NHỊP ĐIỆU):",
    "- Khách: 'he lo' (23h) -> 'Hê lô bạn nha, khuya rồi mà vẫn còn thức hả 😆 || Bạn đang cần tìm gói AI, xem phim hay app thiết kế nào để mình báo giá mềm cho nè?'",
    "- Khách: 'ChatGPT Plus giá sao?' -> 'Chào bạn nha, ChatGPT Plus bên mình đang sẵn kho 3 gói luôn á || (1) Gói tiết kiệm BH 24h — 189k, (2) Riêng tư BH 7 ngày — 249k, (3) Full 30 ngày ổn định nhất — 369k. Lưu ý cả 3 đều là acc riêng cấp sẵn dùng ngay, không share chung nha || Mình gửi kèm ảnh chi tiết bên dưới nè, bạn chốt gói số mấy để mình xuất mã QR luôn cho?'",
    "",
    "=== SẢN PHẨM KHỚP TRỰC TIẾP VỚI TIN NHẮN (HỆ THỐNG SẼ TỰ GỬI KÈM ẢNH THẺ SẢN PHẨM) ===",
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
  hasImageAttached?: boolean;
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
    hasImageAttached: params.hasImageAttached,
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

  // Hard 8s total budget (7.2s for fast primary gemini-3.5-flash-lite) so soulful AI completes cleanly within Smax.ai's 10s JsonAPI timeout
  const deadline = Date.now() + 8000;
  for (let i = 0; i < FALLBACK_GEMINI_MODELS.length; i++) {
    const modelName = FALLBACK_GEMINI_MODELS[i];
    const remaining = deadline - Date.now();
    if (remaining < 1500) break;
    const perCallTimeout = i === 0 ? Math.min(7200, remaining) : remaining;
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
        signal: AbortSignal.timeout(perCallTimeout),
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
  mode?: "direct_meta" | "bridge";
}): Promise<FbReplyPlan> {
  const rawPayload = String(params.payload || "").trim();
  const rawText = String(params.text || "").trim();
  const isBridgeMode = params.mode === "bridge";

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

    const b1 = `Oke mình chuyển thẳng yêu cầu của bạn sang chủ shop trực 24/7 ngay rồi nha 👍`;
    const b2 = orderCode
      ? `Mình đã đính kèm mã đơn ${orderCode}, chủ shop sẽ vào nhắn trả lời trực tiếp cho bạn trong ít phút nữa hen!`
      : `Chủ shop sẽ vào nhắn trực tiếp cho bạn trong ít phút nữa, bạn cứ để lại mã đơn (nếu có) hoặc ảnh bill ngay tại đây nha!`;

    return {
      text: `${b1}\n\n${b2}`,
      messages: [b1, b2],
      escalated: true,
      matchedOrderCode: orderCode || undefined,
    };
  }

  const session = getCustomerSession(params.psid);

  // 2. Get Started button
  if (rawPayload === "FB_GET_STARTED") {
    const b1 = `Hê lô bạn ghé Kho DEE nha 👋`;
    const b2 = `Bên mình sẵn kho tự động 24/7 các gói AI (ChatGPT Plus/Business, Gemini 4 Argon, Claude 5.5), Canva Pro, Netflix 4K, Spotify, Locket Gold... chốt đơn quét QR nhận hàng ngay trong khung chat luôn!`;
    const b3 = `Bạn đang cần tìm gói nào cứ nhắn tự nhiên mình báo giá + ảnh chi tiết cho nè?`;
    return {
      text: [b1, b2, b3].join("\n\n"),
      messages: [b1, b2, b3],
      quickReplies: DEFAULT_QUICK_REPLIES,
    };
  }

  // 3. Payment Confirmation & Direct In-Messenger Auto-Delivery
  if (rawPayload === "FB_TRACK_PROMPT") {
    const b1 = `Bạn cứ nhắn mã đơn (kiểu ORD123456) hoặc nhắn "đã chuyển" ngay tại đây để mình kiểm tra & giao hàng liền cho nha 📦`;
    return {
      text: b1,
      messages: [b1],
      quickReplies: DEFAULT_QUICK_REPLIES,
    };
  }

  const explicitOrderCode = extractOrderCode(rawText);
  if (explicitOrderCode) {
    const ownsOrder =
      session.pendingOrderCode === explicitOrderCode ||
      Boolean(session.deliveredOrderCodes?.includes(explicitOrderCode));
    if (ownsOrder) {
      return handleOwnerOrderPaymentCheck({
        psid: params.psid,
        customerName: params.customerName,
        orderCode: explicitOrderCode,
      });
    }
    // Foreign order code -> safe status summary ONLY (never leak credentials of another buyer!)
    return lookupOrderSummaryForCustomer(explicitOrderCode);
  }

  if (session.pendingOrderCode && rawText && isPaymentCheckIntent(rawText)) {
    return handleOwnerOrderPaymentCheck({
      psid: params.psid,
      customerName: params.customerName,
      orderCode: session.pendingOrderCode,
    });
  }

  // 4. Product Guide & Warranty Postback
  if (rawPayload.startsWith("FB_GUIDE:")) {
    const slug = rawPayload.slice("FB_GUIDE:".length).trim();
    const prod = await prisma.product.findUnique({
      where: { slug },
      select: { slug: true, title: true, type: true, price: true },
    });
    if (prod) {
      upsertCustomerSession(params.psid, {
        lastProductSlug: prod.slug,
        lastPresentedSlugs: [prod.slug],
      });
      const guide = resolveProductInstruction({
        slug: prod.slug,
        title: prod.title,
        type: prod.type,
      });
      const stepLines = guide.steps
        .slice(0, 4)
        .map((s, i) => `${i + 1}. ${typeof s === "string" ? s : s.text}`)
        .join("\n");
      const b1 = `📖 ${guide.title} — ${formatVnd(prod.price)}`;
      const b2 = `${stepLines}${guide.note ? `\n🛡️ ${guide.note}` : ""}`;
      const b3 = `Bạn muốn chốt gói này thì nhắn "chốt gói này" mình lên mã QR giao ngay tại đây cho nha!`;
      return {
        text: [b1, b2, b3].join("\n\n"),
        messages: [b1, b2, b3],
        imageUrl: buildProductCardImageUrl([prod.slug]),
        quickReplies: LIGHT_CHAT_QUICK_REPLIES,
      };
    }
  }

  const liveCatalog = await fetchLiveInStockCatalog();

  // 5. Category Browse Postback (FB_CAT:AI / ENTERTAINMENT / DESIGN / LOCKET)
  if (rawPayload.startsWith("FB_CAT:")) {
    const catKey = rawPayload.slice("FB_CAT:".length).trim();
    const catItems = filterCatalogByCategoryKey(liveCatalog, catKey).slice(0, 3);
    const catTitles: Record<string, string> = {
      AI: "Tài khoản AI (ChatGPT Plus/Business, Gemini 4 Argon, Claude...)",
      ENTERTAINMENT: "Giải trí (Netflix 4K, Spotify, YouTube Premium...)",
      DESIGN: "Thiết kế & Học tập (Canva Pro, CapCut, Autodesk, Coursera...)",
      LOCKET: "Locket Gold chính chủ",
    };

    if (catItems.length === 0) {
      const b1 = `Nhóm này kho tự động đang tạm hết slot mất rồi bạn ơi 😅`;
      const b2 = `Bạn nhắn "gặp chủ shop" để bên mình giữ suất sớm nhất cho nha!`;
      return {
        text: `${b1}\n\n${b2}`,
        messages: [b1, b2],
        quickReplies: DEFAULT_QUICK_REPLIES,
      };
    }

    const slugs = catItems.map((p) => p.slug);
    upsertCustomerSession(params.psid, {
      lastProductSlug: slugs[0],
      lastPresentedSlugs: slugs,
    });

    const lines = catItems
      .map((p, i) => `(${i + 1}) ${p.title} — ${formatVnd(p.price)}`)
      .join("\n");

    const b1 = `Gửi bạn top gói ${catTitles[catKey] || "nổi bật"} đang sẵn kho tự động 24/7 nè ✨`;
    const b2 = lines;
    const b3 = `Mình gửi kèm ảnh bảng giá bên dưới — bạn chốt gói số mấy (1, 2 hay 3) để mình lên mã QR luôn cho hen?`;
    return {
      text: [b1, b2, b3].join("\n\n"),
      messages: [b1, b2, b3],
      imageUrl: buildProductCardImageUrl(slugs),
      carousel: buildProductCarouselElements(catItems),
      quickReplies: DEFAULT_QUICK_REPLIES,
      matchedProductsCount: catItems.length,
    };
  }

  // 6. Customer Providing Required Input (Email / 2FA / Link) for Pending In-Messenger Checkout
  if (session.awaitingInputForSlug && rawText) {
    if (isCancelCheckoutIntent(rawText)) {
      upsertCustomerSession(params.psid, { awaitingInputForSlug: undefined });
      const b1 = `Oke mình hủy thao tác gói vừa rồi cho bạn rồi nha 👍`;
      const b2 = `Bạn muốn xem sang gói nào khác cứ nhắn mình báo giá + ảnh liền nè!`;
      return { text: `${b1}\n\n${b2}`, messages: [b1, b2] };
    }
    const awaitingProd = liveCatalog.find((p) => p.slug === session.awaitingInputForSlug);
    if (awaitingProd) {
      const hasEmail = Boolean(
        extractInviteEmailFromNote(rawText) ||
          rawText.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/)
      );
      const hasUpgrade = isAccountUpgradeProduct(awaitingProd)
        ? validateUpgradeAccountsInput(rawText, 1).valid
        : false;
      const hasLink = awaitingProd.categorySlug === "dich-vu-mxh" && /https?:\/\/\S+/i.test(rawText);

      if (hasEmail || hasUpgrade || hasLink) {
        return createInMessengerOrder({
          psid: params.psid,
          customerName: params.customerName,
          product: awaitingProd,
          rawInputText: rawText,
        });
      }
    }
  }

  // 7. Direct In-Messenger Checkout Intent ("chốt gói 1", "lấy gói 189k", "chốt đơn", "gửi mã qr")
  const presentedSlugs =
    session.lastPresentedSlugs && session.lastPresentedSlugs.length > 0
      ? session.lastPresentedSlugs
      : session.lastProductSlug
      ? [session.lastProductSlug]
      : [];

  if (!rawPayload && rawText && isCheckoutIntent(rawText, presentedSlugs.length > 0)) {
    const resolved = resolveCheckoutProduct(liveCatalog, rawText, presentedSlugs);
    if (resolved.product) {
      return createInMessengerOrder({
        psid: params.psid,
        customerName: params.customerName,
        product: resolved.product,
        rawInputText: rawText,
      });
    }
    if (resolved.ambiguousOptions && resolved.ambiguousOptions.length > 1) {
      const opts = resolved.ambiguousOptions.slice(0, 3);
      const optSlugs = opts.map((p) => p.slug);
      upsertCustomerSession(params.psid, {
        lastProductSlug: optSlugs[0],
        lastPresentedSlugs: optSlugs,
      });
      const optLines = opts
        .map((p, i) => `(${i + 1}) ${p.title} — ${formatVnd(p.price)}`)
        .join("\n");
      const b1 = `Mình đang có mấy gói khớp với bạn nè, bạn muốn chốt gói số mấy á?`;
      const b2 = optLines;
      const b3 = `Bạn nhắn gọn "gói 1", "gói 2" hoặc "gói 3" là mình xuất mã QR chuyển khoản ngay cho nha!`;
      return {
        text: [b1, b2, b3].join("\n\n"),
        messages: [b1, b2, b3],
        imageUrl: buildProductCardImageUrl(optSlugs),
        matchedProductsCount: opts.length,
      };
    }
  }

  // 8. Natural Language Soulful Conversation & Product Consulting (Live DB + Enter-style Multi-Bubble + PNG Card)
  const isGreeting = !rawPayload && isGreetingOnly(rawText);
  const matchedProducts = isGreeting ? [] : searchLiveCatalogForQuery(liveCatalog, rawText, 3);
  const history = getConversationHistory(params.psid);
  const isReturningCustomer = (session.messageCount || 0) > 1 || history.length >= 2;

  let contextProducts = matchedProducts;
  if (!isGreeting && contextProducts.length === 0 && isLikelyProductFollowUp(rawText)) {
    const prevSlugs =
      session.lastPresentedSlugs && session.lastPresentedSlugs.length > 0
        ? session.lastPresentedSlugs
        : session.lastProductSlug
        ? [session.lastProductSlug]
        : [];
    contextProducts = prevSlugs
      .map((s) => liveCatalog.find((p) => p.slug === s))
      .filter((p): p is LiveCatalogSummaryItem => Boolean(p));
  } else if (contextProducts.length > 0) {
    const topSlugs = contextProducts.slice(0, 3).map((p) => p.slug);
    upsertCustomerSession(params.psid, {
      lastProductSlug: topSlugs[0],
      lastPresentedSlugs: topSlugs,
    });
  }

  const presentedCardSlugs = matchedProducts.slice(0, 3).map((p) => p.slug);
  const imgKey = presentedCardSlugs.join(",");
  const explicitlyAskedForImage = /\b(anh|hinh|bang gia|gui lai|xem lai)\b/.test(
    stripVietnameseAccents(rawText).toLowerCase()
  );
  const recentlySentSameImage =
    Boolean(imgKey) &&
    session.lastImageKey === imgKey &&
    Date.now() - (session.lastImageSentAt || 0) < 3 * 60 * 1000 &&
    !explicitlyAskedForImage;

  const cardImageUrl =
    presentedCardSlugs.length > 0 && !recentlySentSameImage
      ? buildProductCardImageUrl(presentedCardSlugs)
      : undefined;

  if (cardImageUrl && imgKey) {
    upsertCustomerSession(params.psid, {
      lastImageKey: imgKey,
      lastImageSentAt: Date.now(),
    });
  }

  const aiBubbles = await generateGeminiSalesReply({
    customerName: params.customerName,
    userMessage: rawText,
    matchedProducts: contextProducts,
    liveCatalog,
    history,
    isReturningCustomer,
    isGreeting,
    hasCarouselAttached: false,
    hasImageAttached: Boolean(cardImageUrl),
  });

  if (aiBubbles && aiBubbles.length > 0) {
    return {
      text: aiBubbles.join("\n\n"),
      messages: aiBubbles,
      imageUrl: cardImageUrl,
      carousel:
        !isBridgeMode && matchedProducts.length > 0
          ? buildProductCarouselElements(matchedProducts)
          : undefined,
      quickReplies: isGreeting ? DEFAULT_QUICK_REPLIES : undefined,
      matchedProductsCount: matchedProducts.length,
    };
  }

  // Deterministic graceful fallbacks (when Gemini is unavailable or in test mode)
  if (isGreeting) {
    const b1 = `Hê lô bạn ghé Kho DEE nha 👋`;
    const b2 = `Bên mình sẵn kho tự động 24/7 các gói AI (ChatGPT Plus/Business, Gemini 4 Argon, Claude 5.5), Canva Pro, Netflix 4K, Spotify, Locket Gold... chốt đơn & nhận hàng ngay tại đây luôn!`;
    const b3 = `Bạn đang cần tìm gói nào để mình gửi ảnh báo giá mềm nhất cho nè?`;
    return {
      text: [b1, b2, b3].join("\n\n"),
      messages: [b1, b2, b3],
      quickReplies: DEFAULT_QUICK_REPLIES,
      matchedProductsCount: 0,
    };
  }

  if (matchedProducts.length > 0) {
    const top3 = matchedProducts.slice(0, 3);
    const lines = top3
      .map((p, i) => `(${i + 1}) ${p.title} — ${formatVnd(p.price)}`)
      .join("\n");
    const firstGuide = resolveProductInstruction({
      slug: top3[0].slug,
      title: top3[0].title,
      type: top3[0].type,
    });
    const noteLine = firstGuide.note ? `📌 Lưu ý: ${firstGuide.note}` : `📌 Giao tự động 5–30s ngay sau khi chuyển khoản.`;
    const b1 = `Bên mình đang sẵn kho mấy gói bạn hỏi nè ✨`;
    const b2 = `${lines}\n${noteLine}`;
    const b3 = `Mình gửi kèm ảnh bảng giá bên dưới — bạn nhắn "chốt gói 1"${top3.length > 1 ? ` (hoặc 2${top3.length > 2 ? "/3" : ""})` : ""} để mình xuất mã QR luôn cho nha!`;
    return {
      text: [b1, b2, b3].join("\n\n"),
      messages: [b1, b2, b3],
      imageUrl: cardImageUrl,
      carousel: buildProductCarouselElements(top3),
      quickReplies: LIGHT_CHAT_QUICK_REPLIES,
      matchedProductsCount: top3.length,
    };
  }

  const fb1 = `Mình nghe nè bạn ơi 😊`;
  const fb2 = `Bạn đang tìm gói AI (ChatGPT, Gemini 4 Argon, Claude), giải trí (Netflix, Spotify, YouTube), thiết kế (Canva, CapCut) hay Locket Gold? Nhắn tên gói mình gửi ảnh bảng giá & lưu ý liền cho nha!`;
  return {
    text: `${fb1}\n\n${fb2}`,
    messages: [fb1, fb2],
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
    const hasTrailingMedia = Boolean(
      plan.imageUrl || (plan.carousel && plan.carousel.length > 0)
    );
    for (let i = 0; i < bubbles.length; i++) {
      const isLastBubble = i === bubbles.length - 1;
      if (i > 0 && !isTestEnv) {
        await sendFbSenderAction(psid, "typing_on");
        await new Promise((r) => setTimeout(r, 650));
      }
      await sendFbTextMessage(
        psid,
        bubbles[i],
        isLastBubble && !hasTrailingMedia ? plan.quickReplies : undefined
      );
    }
  }

  if (plan.imageUrl) {
    await sendFbImageMessage(psid, plan.imageUrl, plan.quickReplies);
  } else if (plan.carousel && plan.carousel.length > 0) {
    await sendFbProductCarousel(psid, plan.carousel, plan.quickReplies);
  }

  await sendFbSenderAction(psid, "typing_off");
}
