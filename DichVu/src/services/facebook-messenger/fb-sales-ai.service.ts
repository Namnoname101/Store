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
  FbOwnerStyleSample,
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
const RACE_GEMINI_MODELS = Array.from(
  new Set(
    [
      FB_PRIMARY_GEMINI_MODEL,
      "gemini-3-flash-preview",
    ].filter(Boolean)
  )
);

export function getPersonaDisplayLabel(style: FbPersonaStyle): string {
  switch (style) {
    case "playful":
      return "🎯 Giọng Chủ Shop (Clone - Mặc định)";
    case "professional":
      return "💼 Chuyên nghiệp & Tinh tế";
    case "soulful":
    default:
      return "✨ Gần gũi & Có hồn";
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

export type FbButtonMode =
  | "menu"
  | "pick_1"
  | "pick_2"
  | "pick_3"
  | "payment"
  | "oos"
  | "none";

export interface FbReplyPlan {
  text: string;
  messages?: string[];
  imageUrl?: string;
  buttonMode?: FbButtonMode;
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

export interface VariantStockGap {
  type: "variant_oos" | "brand_oos";
  requestedVariantLabel: string;
  shortSubject: string;
  outOfStockItems: LiveCatalogSummaryItem[];
  alternatives: LiveCatalogSummaryItem[];
}

function compactProductNote(rawNote: string, maxLen: number = 90): string {
  const clean = String(rawNote || "").replace(/\s+/g, " ").trim();
  if (!clean) return "";
  const firstSentence = clean.split(/(?<=[.!?])\s+/)[0] || clean;
  if (firstSentence.length <= maxLen) return firstSentence;
  const sliced = firstSentence.slice(0, maxLen);
  const lastSpace = sliced.lastIndexOf(" ");
  return `${(lastSpace > 40 ? sliced.slice(0, lastSpace) : sliced).trim()}…`;
}

function isGreetingOnly(text: string): boolean {
  const clean = stripVietnameseAccents(text)
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!clean || clean.length > 32) return false;
  return /^(h+i+|h+e+s*\s*l+o+o*|h+e+y+|a+l+o+|h+u+(\s+h+u+)?|h+u+\s+(shop|ad|em|bro|oi|ban|sep)|e+|e+\s+(m|shop|ad|bro|oi|cu|ban)|yo+|bro|ad|ad oi|admin oi|shop|shop oi|co ai khong|co ai ko|co do khong|co do ko|chao|xin chao|chao shop|chao ban|chao ad|chao em|hi shop|hello shop|he lo shop|alo shop|bat dau|start|menu)$/i.test(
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

async function fetchLiveCatalogSplit(): Promise<{
  inStock: LiveCatalogSummaryItem[];
  outOfStock: LiveCatalogSummaryItem[];
}> {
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

  const inStock: LiveCatalogSummaryItem[] = [];
  const outOfStock: LiveCatalogSummaryItem[] = [];

  for (const p of products) {
    const localStock = p.items.length;
    const supStock = Math.max(0, p.supplierMapping?.supplierStock || 0);
    const manualAllowed = isAllowManualFulfillmentProduct(p);
    const stockCount = manualAllowed
      ? Math.max(localStock + supStock, 99)
      : localStock + supStock;

    const item: LiveCatalogSummaryItem = {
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
    };

    if (stockCount > 0) {
      inStock.push(item);
    } else {
      outOfStock.push(item);
    }
  }
  return { inStock, outOfStock };
}

interface VariantMatcherSpec {
  id: string;
  label: string;
  queryRegex: RegExp;
  productMatcher: (normTitleSlug: string) => boolean;
}

const VARIANT_SPECS: VariantMatcherSpec[] = [
  {
    id: "slot",
    label: "gói slot",
    queryRegex: /\b(slot|moi nhom|add mail|add email|dung chung|family)\b/,
    productMatcher: (norm) => /\b(slot|family|dung chung|moi nhom|add email|add mail)\b/.test(norm),
  },
  {
    id: "account",
    label: "tài khoản riêng",
    queryRegex: /\b(tai khoan|acc|cap san|acc rieng|dung rieng|nguyen acc)\b/,
    productMatcher: (norm) =>
      /\b(tai khoan|dung rieng|rieng tu|cap san|full mail)\b/.test(norm) && !/^slot\b/.test(norm),
  },
  {
    id: "code",
    label: "mã code/key",
    queryRegex: /\b(code|key|redeem|cdk|voucher)\b/,
    productMatcher: (norm) => /\b(code|redeem|key|cdk)\b/.test(norm),
  },
  {
    id: "upgrade",
    label: "gói nâng cấp chính chủ",
    queryRegex: /\b(chinh chu|nang cap|mail chinh chu|gmail chinh chu)\b/,
    productMatcher: (norm) => /\b(chinh chu|nang cap|add email|add mail)\b/.test(norm),
  },
  {
    id: "year",
    label: "gói 1 năm",
    queryRegex: /\b(1 nam|12 thang|mot nam)\b/,
    productMatcher: (norm) => /\b(1 nam|12 thang)\b/.test(norm),
  },
  {
    id: "lifetime",
    label: "gói vĩnh viễn",
    queryRegex: /\b(vinh vien|tron doi|lifetime)\b/,
    productMatcher: (norm) => /\b(vinh vien|tron doi|lifetime)\b/.test(norm),
  },
];

function extractShortBrandLabel(rawQuery: string, fallbackItems: LiveCatalogSummaryItem[]): string {
  const norm = stripVietnameseAccents(rawQuery).toLowerCase();
  const knownBrands: Array<[RegExp, string]> = [
    [/\bgemini\b/, "Gemini"],
    [/\bchatgpt\b|\bgpt\b/, "ChatGPT"],
    [/\bclaude\b/, "Claude"],
    [/\bcanva\b/, "Canva"],
    [/\bcapcut\b/, "CapCut"],
    [/\bnetflix\b/, "Netflix"],
    [/\bspotify\b/, "Spotify"],
    [/\byoutube\b|\bytb\b/, "YouTube"],
    [/\badobe\b|\bphotoshop\b/, "Adobe"],
    [/\blocket\b/, "Locket Gold"],
    [/\bcursor\b/, "Cursor"],
    [/\bgrok\b/, "Grok"],
    [/\bcoursera\b/, "Coursera"],
    [/\bduolingo\b/, "Duolingo"],
    [/\bquizlet\b/, "Quizlet"],
    [/\bzoom\b/, "Zoom"],
  ];
  for (const [rx, label] of knownBrands) {
    if (rx.test(norm)) return label;
  }
  const first = fallbackItems[0];
  if (first) {
    return first.title.replace(/\([^)]*\)/g, "").trim().slice(0, 42);
  }
  return "";
}

/**
 * Detects when a customer specifically asks for a product format/variant (e.g. "slot Gemini",
 * "tài khoản riêng Canva", "gói 1 năm") or a brand that is currently out of stock, and returns
 * structured honest-stock guidance + prioritized in-stock alternatives.
 */
export function detectVariantAndStockGap(params: {
  rawQuery: string;
  inStockMatches: LiveCatalogSummaryItem[];
  outOfStockCatalog: LiveCatalogSummaryItem[];
}): {
  prioritizedMatches: LiveCatalogSummaryItem[];
  variantGap?: VariantStockGap;
} {
  const { rawQuery, inStockMatches, outOfStockCatalog } = params;
  const normQuery = stripVietnameseAccents(rawQuery).toLowerCase();
  const oosMatches = searchLiveCatalogForQuery(outOfStockCatalog, rawQuery, 4);

  // Case 1: Brand / product asked is completely out of stock (0 in-stock, >=1 active OOS)
  if (inStockMatches.length === 0 && oosMatches.length > 0) {
    const brand = extractShortBrandLabel(rawQuery, oosMatches);
    const shortSubject = brand ? `các gói ${brand}` : oosMatches[0].title;
    return {
      prioritizedMatches: [],
      variantGap: {
        type: "brand_oos",
        requestedVariantLabel: shortSubject,
        shortSubject,
        outOfStockItems: oosMatches.slice(0, 3),
        alternatives: [],
      },
    };
  }

  // Case 2: Check whether customer requested a specific variant/format (slot, tài khoản riêng, 1 năm, vĩnh viễn...)
  const requestedSpecs = VARIANT_SPECS.filter((spec) => spec.queryRegex.test(normQuery));
  if (requestedSpecs.length === 0 || inStockMatches.length === 0) {
    return { prioritizedMatches: inStockMatches };
  }

  // Prioritize in-stock matches that DO satisfy the requested variant(s)
  const prioritizedMatches = [...inStockMatches].sort((a, b) => {
    const aNorm = stripVietnameseAccents(`${a.title} ${a.slug}`).toLowerCase();
    const bNorm = stripVietnameseAccents(`${b.title} ${b.slug}`).toLowerCase();
    const aHits = requestedSpecs.filter((s) => s.productMatcher(aNorm)).length;
    const bHits = requestedSpecs.filter((s) => s.productMatcher(bNorm)).length;
    if (aHits !== bHits) return bHits - aHits;
    return a.price - b.price;
  });

  // Check if any requested variant has ZERO matching in-stock items (e.g. asked "slot gemini" while only Code Redeem is in stock)
  const missingSpec = requestedSpecs.find(
    (spec) =>
      !inStockMatches.some((p) =>
        spec.productMatcher(stripVietnameseAccents(`${p.title} ${p.slug}`).toLowerCase())
      )
  );

  if (!missingSpec) {
    return { prioritizedMatches };
  }

  const matchingOos = oosMatches.filter((p) =>
    missingSpec.productMatcher(stripVietnameseAccents(`${p.title} ${p.slug}`).toLowerCase())
  );
  const brand = extractShortBrandLabel(rawQuery, [...matchingOos, ...inStockMatches]);
  const shortSubject = brand
    ? missingSpec.id === "slot"
      ? `slot ${brand}`
      : `${missingSpec.label} ${brand}`
    : missingSpec.label;

  return {
    prioritizedMatches,
    variantGap: {
      type: "variant_oos",
      requestedVariantLabel: missingSpec.label,
      shortSubject,
      outOfStockItems: matchingOos.slice(0, 2),
      alternatives: prioritizedMatches.slice(0, 3),
    },
  };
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

function splitSingleLongBubble(text: string, maxBubbleLen: number = 120): string[] {
  const trimmed = text.trim();
  if (trimmed.length <= maxBubbleLen) return [trimmed];

  const byPara = trimmed
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (byPara.length >= 2) return byPara;

  const byLine = trimmed
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (byLine.length >= 2 && byLine.length <= 3) return byLine;

  const sentences = trimmed
    .split(/(?<=[.!?…])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (sentences.length >= 2) {
    const grouped: string[] = [];
    for (const s of sentences) {
      const last = grouped[grouped.length - 1];
      if (last && last.length + s.length < maxBubbleLen && grouped.length < 3) {
        grouped[grouped.length - 1] = `${last} ${s}`;
      } else {
        grouped.push(s);
      }
    }
    return grouped;
  }

  return [trimmed];
}

const AI_TELL_EMOJI_REGEX =
  /[👋🔥😅✨🙌👀🎉👍😍🤩🥳😎😊😄😁🫡🫶💖💯🚀⚡🌟🎯📌🛡️🎁✅🤖🎨🎬📸🔔💸❌📦🔍📖]+/gu;

export function splitSoulfulMessengerBubbles(
  rawText: string,
  options?: { stripAiEmojis?: boolean }
): string[] {
  let cleaned = String(rawText || "")
    .replace(/\*\*/g, "")
    .replace(/__+/g, "")
    .replace(/https?:\/\/daitruongstore\.fly\.dev\S*/gi, "")
    .replace(/\s+\n/g, "\n")
    .trim();
  if (options?.stripAiEmojis) {
    cleaned = cleaned
      .replace(AI_TELL_EMOJI_REGEX, "")
      .replace(/[ \t]{2,}/g, " ")
      .replace(/\s+\n/g, "\n")
      .trim();
  }
  if (!cleaned) return [];

  let parts = cleaned
    .split(/\s*\|\|\s*/)
    .map((p) => p.trim())
    .filter(Boolean);

  // If the AI returned a single paragraph >120 chars without ||, split naturally into Enter-style bubbles
  if (parts.length === 1 && parts[0].length > 120) {
    parts = splitSingleLongBubble(parts[0], 120);
  } else if (parts.length === 2) {
    // If one of the 2 bubbles is still a long wall (>155 chars), break it into 2 crisp bubbles (total 3)
    const expanded: string[] = [];
    for (const p of parts) {
      if (expanded.length < 2 && p.length > 155) {
        expanded.push(...splitSingleLongBubble(p, 130));
      } else {
        expanded.push(p);
      }
    }
    parts = expanded;
  }

  if (options?.stripAiEmojis) {
    parts = parts
      .map((p) =>
        p
          .replace(/[ \t]{2,}/g, " ")
          .replace(/(?<!\.)\s*\.\s*$/u, "")
          .trim()
      )
      .filter(Boolean);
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
    .map((p) => {
      const orig =
        p.originalPrice && p.originalPrice > p.price
          ? ` (giá gốc ${formatVnd(p.originalPrice)})`
          : "";
      return `- ${p.title}: ${formatVnd(p.price)}${orig}`;
    })
    .join("\n");
}

function isPaymentCheckIntent(text: string): boolean {
  const norm = stripVietnameseAccents(text).toLowerCase().trim();
  return /\b(da chuyen|da ck|ck roi|ck r|chuyen roi|chuyen r|chuyen xong|chuyen tien roi|xong roi|xong r|thanh toan roi|tt roi|da tt|check don|check lai|kiem tra don|nhan hang|giao hang|tien vao chua|nhan duoc tien chua)\b/.test(
    norm
  );
}

function isCancelCheckoutIntent(text: string): boolean {
  const norm = stripVietnameseAccents(text)
    .toLowerCase()
    .replace(/[^a-z0-9\s/]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return /^(huy|huy don|huy \/ doi goi|huy doi goi|thoi|khong mua nua|ko mua nua|doi goi|chon lai|cancel)$/i.test(
    norm
  );
}

function resolveQuickButtonShortcut(
  rawText: string
): { type: "category"; catKey: string } | { type: "menu" } | { type: "notify_restock" } | null {
  const clean = stripVietnameseAccents(rawText)
    .toLowerCase()
    .replace(/[^a-z0-9\s/]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!clean || clean.length > 42) return null;
  if (/^(ai\s*\(?chatgpt\s*\/\s*gemini\)?|chatgpt\s*\/\s*ai|xem goi ai|xem goi ai khac|goi ai)$/.test(clean)) {
    return { type: "category", catKey: "AI" };
  }
  if (/^(canva\s*\/\s*capcut|canva\s*\/\s*thiet ke|thiet ke|canva capcut)$/.test(clean)) {
    return { type: "category", catKey: "DESIGN" };
  }
  if (/^(netflix\s*\/\s*spotify|netflix\s*\/\s*nhac|giai tri\s*\/\s*phim|giai tri)$/.test(clean)) {
    return { type: "category", catKey: "ENTERTAINMENT" };
  }
  if (/^(locket gold|locket)$/.test(clean)) {
    return { type: "category", catKey: "LOCKET" };
  }
  if (/^(xem goi khac|menu|xem menu|danh muc|xem tat ca)$/.test(clean)) {
    return { type: "menu" };
  }
  if (/^(bao khi ve hang|nhac khi ve hang|bao hang ve)$/.test(clean)) {
    return { type: "notify_restock" };
  }
  return null;
}

function pickModeForCount(count: number): FbButtonMode {
  if (count <= 0) return "none";
  if (count === 1) return "pick_1";
  if (count === 2) return "pick_2";
  return "pick_3";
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

    const b1 = `oke sếp e lên đơn ${created.orderCode} gói ${product.title} (${formatVnd(created.totalAmount)}) vs gửi mã qr sếp nha`;
    const b2 = `sếp quét mã dưới nha nhớ giữ nguyên nội dung ${created.orderCode} để hệ thống tự duyệt`;
    const b3 = `ck xong tầm 10-30s sếp bấm Đã chuyển khoản hoặc nhắn e check là e giao luôn nha`;

    return {
      text: [b1, b2, b3].join("\n\n"),
      messages: [b1, b2, b3],
      imageUrl: qrPngUrl,
      buttonMode: "payment",
      createdOrderCode: created.orderCode,
      matchedOrderCode: created.orderCode,
      matchedProductsCount: 1,
    };
  } catch (err: any) {
    const errMsg = String(err?.message || "");
    const b1 = `gói ${product.title} vừa hết hàng kho tự động r sếp ơi`;
    const b2 = errMsg.includes("Email") || errMsg.includes("2FA")
      ? errMsg
      : `sếp xem sang gói khác hay bấm gặp chủ shop để e giữ suất cho sếp nha`;
    return {
      text: `${b1}\n\n${b2}`,
      messages: [b1, b2],
      buttonMode: "oos",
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
    const b1 = `e tìm k thấy đơn ${orderCode} trên hệ thống sếp ơi`;
    const b2 = `sếp ngó lại mã đơn hoặc nhắn tên gói e lên lại mã qr mới cho nha`;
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
      const warrantyLine = guide?.note ? `\nLưu ý: ${compactProductNote(guide.note, 110)}` : "";

      const b1 = `e nhận đc tiền đơn ${orderCode} rồi nha cảm ơn sếp nhiều`;
      const b2 = `thông tin bàn giao của sếp đây nha:\n${itemsBlock}`;
      const b3 = topSteps
        ? `hướng dẫn nhanh:\n${topSteps}${warrantyLine}\nnào cần j sếp cứ hú em nha eheheh`
        : `oke sếp nào cần j cứ hú em nha eheheh`;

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
      const b1 = `e nhận đc tiền đơn ${orderCode} rồi nha sếp`;
      const b2 = `đơn nâng cấp chính chủ e đẩy sang kỹ thuật làm luôn rồi tầm 5-15 phút xong e nhắn báo sếp liền nha`;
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

    const b1 = `e thấy tiền đơn ${orderCode} về rồi nha sếp`;
    const b2 = `kho tự động đang hơi nghẽn xíu nên e báo chủ shop gửi hàng tay cho sếp trong 2-3 phút nữa nha đợi e xíu`;
    return {
      text: `${b1}\n\n${b2}`,
      messages: [b1, b2],
      matchedOrderCode: orderCode,
    };
  }

  if (details.status === OrderStatus.EXPIRED || details.status === OrderStatus.CANCELLED) {
    upsertCustomerSession(psid, { pendingOrderCode: undefined });
    const b1 = `đơn ${orderCode} quá 10 phút nên mã qr cũ tự hủy rồi sếp ơi`;
    const b2 = `chưa ck thì sếp nhắn tên gói e lên mã mới nha còn lỡ ck rồi thì bấm gặp chủ shop gửi bill e cấp bù liền`;
    return {
      text: `${b1}\n\n${b2}`,
      messages: [b1, b2],
      matchedOrderCode: orderCode,
    };
  }

  // Still PENDING
  const b1 = `oke đợi e check nha sếp`;
  const b2 = `e mới xem sao kê chưa thấy đơn ${orderCode} nổi á, ngân hàng hay trễ 10-30s sếp đợi xíu r bấm Đã chuyển khoản check lại nha`;
  const b3 = `sếp ngó lại giúp e xem đúng ${formatVnd(details.totalAmount)} vs nội dung ${orderCode} chưa nha, có bill sếp bấm gặp chủ shop e xử lý liền`;
  return {
    text: [b1, b2, b3].join("\n\n"),
    messages: [b1, b2, b3],
    buttonMode: "payment",
    matchedOrderCode: orderCode,
  };
}

const DEFAULT_OWNER_STYLE_SAMPLES: FbOwnerStyleSample[] = [
  { customer: "hú / alo shop", reply: "nghe sếp || sếp đang tìm gói nào á nhắn e check cho nha" },
  {
    customer: "chatgpt plus giá sao",
    reply:
      "dạ plus còn 3 gói || (1) 189k BH 24h\n(2) 249k BH 7 ngày\n(3) 369k full 30 ngày || e gửi kèm ảnh dưới sếp xem ưng gói nào nhắn e lên đơn nha",
  },
  {
    customer: "có slot gemini k (slot đang hết hàng, còn gói code chính chủ 3 tháng 99k)",
    reply:
      "slot chưa có hàng sếp ơi || bên e đang có gói (1) nâng cấp Gemini Pro & 2TB 3 tháng code chính chủ 99k á sếp tham khảo thử nha",
  },
  {
    customer: "slot th à k có tài khoản riêng hả (khi acc riêng hết hàng)",
    reply: "acc riêng thì chưa có hàng sếp ơi || đang cập nhật hàng có e nhắn lại sếp nhé",
  },
  {
    customer: "sao đắt v chỗ kia rẻ hơn (gói BHF 369k, giá gốc hãng 550k)",
    reply:
      "kkk BHF thì giá vậy thôi sếp còn gói rẻ thì giá khác ạ || chứ gói gốc hãng tận 550k lận á sếp cân nhắc xem nha",
  },
  { customer: "để suy nghĩ đã", reply: "dạ oke sếp || có j cần cứ nhắn lại em nha" },
  {
    customer: "dùng bị lỗi thì sao (nếu gói là KBH)",
    reply: "dạ gói này kbh sếp ơi dùng nào hư thì thôi kkk || còn muốn yên tâm hơn thì sếp lấy gói có bh nha",
  },
  {
    customer: "oke nhận đc r cảm ơn shop",
    reply: "oke sếp || nào cần j cứ hú em nha eheheh",
  },
];

export function buildSoulfulSystemPrompt(params: {
  personaStyle: FbPersonaStyle;
  customPersonaPrompt?: string;
  ownerStyleSamples?: FbOwnerStyleSample[];
  customerName: string;
  isReturningCustomer: boolean;
  isGreeting: boolean;
  hasCarouselAttached: boolean;
  hasImageAttached?: boolean;
  matchedProducts: LiveCatalogSummaryItem[];
  variantGap?: VariantStockGap;
  storeHighlightsBlock: string;
}): string {
  const { hour, periodLabel } = getVietnamTimeContext();
  const isOwnerClone = params.personaStyle === "playful";

  const personaGuide: Record<FbPersonaStyle, string> = {
    playful: [
      "VOICE DNA CHỦ SHOP (CLONE 100% ĐIỆU NHẮN NGƯỜI THẬT — VUI VẺ & LẦY NHẸ GEN Z):",
      "- Xưng 'e' hoặc 'em', gọi khách là 'sếp' (mở câu tự nhiên bằng 'nghe sếp', 'dạ', 'oke sếp' tùy ngữ cảnh — KHÔNG chào kiểu tổng đài hay lặp họ tên đầy đủ của khách).",
      "- CỰC KỲ NGẮN GỌN, NHƯ NGƯỜI THẬT GÕ MESSENGER BẰNG ĐIỆN THOẠI: bong bóng 1 nhiều khi chỉ 2–8 chữ (VD: 'nghe sếp', 'dạ plus còn 3 gói', 'slot chưa có hàng sếp ơi'). Không viết hoa cứng nhắc đầu câu, KHÔNG chấm dấu chấm `.` cuối tin nhắn.",
      "- Viết tắt tự nhiên đúng điệu chủ shop vừa phải: 'e', 'k', 'j', 'vs', 'r', 'đc', 'oke', 'bh', 'bhf', 'kbh', 'acc' — vẫn dễ đọc, không biến thành teencode rối mắt.",
      "- TUYỆT ĐỐI KHÔNG DÙNG EMOJI (0 emoji — CẤM sạch 👋 🔥 😅 ✨ 🙌 👀 🎉 👍 🤖 📌). Khi đùa hoặc thoải mái mới dùng cười bằng chữ như 'kkk', 'eheheh', '=))' — dùng tiết chế đúng lúc, KHÔNG tin nào cũng kkk.",
      "- ANTI-AI BLACKLIST (CẤM TUYỆT ĐỐI KHÔNG BAO GIỜ VIẾT): 'hụt chân nhẹ', 'nóng hổi', 'mất tiêu', 'cực mượt', 'bao mượt', 'liền tay', 'nghía thử', 'xịn sò', 'hạt dẻ', 'siêu ổn định', 'tậu món', 'cháy hàng', 'đồng hành', 'tận tâm', 'quý khách'.",
      "- KHI KHÁCH CHÊ ĐẮT / SO GIÁ: lôi đúng GIÁ GỐC HÃNG (originalPrice) thật trong danh sách kho LIVE ra so sánh khéo + phân biệt gói bảo hành (BHF/BH) với gói rẻ/KBH — TUYỆT ĐỐI không bịa giá gốc!",
      "- KHI HỎI BẢO HÀNH / LỖI: kiểm tra đúng Loại BH của gói đó trong danh sách LIVE (nếu gói là KBH thì nói thật kiểu 'gói này kbh sếp ơi dùng nào hư thì thôi kkk', còn gói có BH 24h / 7 ngày / 30 ngày / BHF thì báo đúng chính sách bảo hành thật — KHÔNG nhầm!).",
      "- QUY TẮC HỌC MẪU (CỰC QUAN TRỌNG): Chỉ học ĐIỆU NÓI, ĐỘ NGẮN, NHỊP NGẮT ENTER và THÁI ĐỘ THẲNG THẮN từ bộ mẫu bên dưới — TUYỆT ĐỐI KHÔNG copy y nguyên câu mẫu một cách rập khuôn máy móc!",
    ].join("\n"),
    soulful: [
      "TÍNH CÁCH & CHẤT GIỌNG (GẦN GŨI & CÓ HỒN):",
      "- Bạn là người trẻ trực page Kho DEE cực kỳ có tâm, am hiểu công nghệ/AI, nói chuyện tự nhiên, ấm áp và duyên dáng như bạn bè nhắn Messenger — KHÔNG phải tổng đài tự động.",
      "- Xưng hô tự nhiên 'mình - bạn' (linh hoạt theo khách: nếu khách xưng anh/chị/em/sếp/bro thì đáp lại vừa vặn). Không lặp tên đầy đủ kiểu robot.",
      "- Dùng từ đệm tiếng Việt tự nhiên vừa đủ ('nha', 'nè', 'á', 'hen', 'oke luôn') và tối đa 1–2 emoji tinh tế — tuyệt đối không spam icon.",
    ].join("\n"),
    professional: [
      "TÍNH CÁCH & CHẤT GIỌNG (CHUYÊN NGHIỆP & TINH TẾ):",
      "- Bạn là chuyên viên tư vấn công nghệ ấm áp, điềm đạm, rõ ràng và tận tâm của Kho DEE.",
      "- Xưng 'em - anh/chị' hoặc 'mình - bạn', câu chữ gọn gàng, lịch sự mà vẫn mềm mại như người thật.",
    ].join("\n"),
  };

  const matchedBlock =
    params.matchedProducts.length > 0
      ? params.matchedProducts
          .slice(0, 3)
          .map((p, idx) => {
            const guide = resolveProductInstruction({ slug: p.slug, title: p.title, type: p.type });
            const keyNote = compactProductNote(guide.note || p.description, 100);
            const origPart =
              p.originalPrice && p.originalPrice > p.price
                ? ` | Giá gốc hãng: ${formatVnd(p.originalPrice)}`
                : "";
            const normInfo = stripVietnameseAccents(`${p.title} ${keyNote}`).toLowerCase();
            const warrantyTag = /\b(kbh|khong bao hanh)\b/.test(normInfo)
              ? " | Loại BH: KBH (không bảo hành)"
              : /\b(bhf|bao hanh full|full 30|full 12)\b/.test(normInfo)
              ? " | Loại BH: BHF (bảo hành full)"
              : "";
            return `Gói (${idx + 1}): ${p.title} | Giá bán: ${formatVnd(p.price)}${origPart}${warrantyTag} | Sẵn kho (${p.stockCount})\n   Lưu ý ngắn: ${keyNote}`;
          })
          .join("\n")
      : "(Chưa khớp tên gói cụ thể — rep siêu ngắn đúng giọng, hỏi gọn khách đang cần gói nào)";

  const variantGapBlock = params.variantGap
    ? params.variantGap.type === "variant_oos"
      ? [
          "=== TÌNH TRẠNG KHO CHO ĐÚNG LOẠI KHÁCH HỎI (BẮT BUỘC NÓI THẬT TRƯỚC TIÊN!) ===",
          `- Khách đang hỏi cụ thể: "${params.variantGap.shortSubject}"${
            params.variantGap.outOfStockItems.length > 0
              ? ` (gói đang HẾT HÀNG trong kho: ${params.variantGap.outOfStockItems.map((o) => o.title).join("; ")})`
              : " (hiện KHÔNG CÓ sẵn loại này trong kho)"
          }.`,
          `- BẮT BUỘC ở Bong bóng 1: Báo THẬT thật ngắn đúng giọng chủ shop là ${params.variantGap.shortSubject} hiện chưa có hàng / đang hết (TUYỆT ĐỐI KHÔNG nói "đang sẵn mấy gói bạn hỏi"!).`,
          `- Sau đó ở Bong bóng 2: Gợi nhẹ sang gói CÒN HÀNG của cùng hãng bên dưới để khách tham khảo (tên gói theo số (1), giá bán, lưu ý 1 dòng thật gọn).`,
          params.hasImageAttached
            ? `- Bong bóng 3: Nhắn gọn 1 câu kiểu e gửi ảnh dưới sếp xem ưng gói nào nhắn e lên đơn gửi mã qr nha.`
            : `- Bong bóng 3 (nếu cần): Nhắc nhẹ đang cập nhật thêm hàng, có e nhắn lại sếp.`,
        ].join("\n")
      : [
          "=== TÌNH TRẠNG KHO CHO ĐÚNG LOẠI KHÁCH HỎI (BẮT BUỘC NÓI THẬT!) ===",
          `- Các gói khách vừa hỏi (${params.variantGap.outOfStockItems.map((o) => o.title).join("; ")}) hiện ĐỀU ĐANG HẾT HÀNG.`,
          `- BẮT BUỘC ở Bong bóng 1: Báo thật siêu ngắn kiểu 'mấy gói đó hiện chưa có hàng sếp ơi'.`,
          `- Bong bóng 2: Nhắn gọn là đang cập nhật lại hàng, sếp bấm báo khi về hàng có e nhắn lại sếp nhé (hoặc gợi xem gói khác).`,
        ].join("\n")
    : "";

  const combinedStyleSamples = [
    ...DEFAULT_OWNER_STYLE_SAMPLES,
    ...(params.ownerStyleSamples || []),
  ].slice(-14);

  const styleExamplesBlock = isOwnerClone
    ? [
        "=== MẪU GIỌNG THẬT CỦA CHỦ SHOP (CHỈ HỌC ĐIỆU NHẮN & ĐỘ NGẮN — KHÔNG COPY RẬP KHUÔN!) ===",
        ...combinedStyleSamples.map((s) => `- Khách: "${s.customer}" -> Chủ shop: "${s.reply}"`),
      ].join("\n")
    : [
        "VÍ DỤ NHỊP NHẮN ENTER NGẮN GỌN:",
        "- Khách: 'alo' -> 'Mình nghe đây bạn ơi || Bạn đang cần tìm gói nào để mình check kho cho nha?'",
      ].join("\n");

  const lines = [
    `Bạn đang bán hàng & tư vấn TRỰC TIẾP 100% NGAY TRONG FACEBOOK MESSENGER của Fanpage Kho DEE.`,
    `Bối cảnh hiện tại: ${hour}h giờ Việt Nam (${periodLabel}). Tên khách: "${params.customerName}". Trạng thái: ${params.isReturningCustomer ? "Đang nhắn tiếp (KHÔNG chào giới thiệu lại cả shop!)" : "Tin nhắn mới mở đầu"}.`,
    "",
    personaGuide[params.personaStyle] || personaGuide.playful,
    "",
    "QUY TẮC NHẮN ENTER TỪNG BONG BÓNG SIÊU NGẮN NHƯ NGƯỜI THẬT (CỰC QUAN TRỌNG):",
    "- LUÔN tách câu trả lời thành 2 hoặc 3 bong bóng SIÊU NGẮN bằng ký tự `||` (mỗi bong bóng CHỈ 1 câu ngắn 2–20 chữ như người thật bấm Enter trên điện thoại — TUYỆT ĐỐI KHÔNG viết 1 đoạn dài!).",
    "- CẤM TUYỆT ĐỐI liệt kê danh mục dài trong ngoặc đơn kiểu 'AI (ChatGPT, Gemini, Claude), giải trí (Netflix, Spotify)...'.",
    "- Khi giới thiệu sản phẩm mới (có gửi kèm ảnh):",
    "  + Bong bóng 1: 1 câu siêu ngắn báo tình trạng kho / số lượng gói.",
    "  + Bong bóng 2: Liệt kê siêu gọn từng gói theo số (1), (2), (3) kèm giá (VD: 189k BH 24h) + 1 ý lưu ý cần thiết nhất nếu có (KHÔNG copy nguyên đoạn quy định dài).",
    params.hasImageAttached
      ? "  + Bong bóng 3: 1 câu siêu ngắn nhắc có gửi kèm ảnh bên dưới, ưng gói nào nhắn e lên đơn gửi mã qr."
      : "  + Lượt này KHÔNG gửi ảnh mới — CHỈ trả lời 2 bong bóng thật ngắn đúng trọng tâm câu hỏi, KHÔNG đọc lặp lại bảng giá cũ và KHÔNG nói 'e gửi ảnh bên dưới'!",
    "- TUYỆT ĐỐI CẤM: KHÔNG BAO GIỜ nhắc website hay dán link web (KHÔNG nhắc daitruongstore.fly.dev, KHÔNG bảo vào web đặt). Mua, quét QR, xác nhận và nhận hàng 100% TRỰC TIẾP TRONG MESSENGER!",
    "- TUYỆT ĐỐI KHÔNG dùng Markdown (**bold**, #) hay HTML.",
    "",
    "NGUYÊN TẮC CHÍNH XÁC (BẮT BUỘC):",
    "1. CHỈ báo đúng sản phẩm, đúng giá bán, đúng giá gốc hãng và đúng bảo hành có trong danh sách LIVE bên dưới. TUYỆT ĐỐI KHÔNG bịa giá.",
    "2. 100% White-Label: KHÔNG BAO GIỜ nhắc tên nguồn cung (DKey, Xoài Non, KhoMMO, Canboso, DBot, HackTim...) hay giá nhập.",
    "3. Đúng tên thế hệ AI từng hãng: Google = Gemini 4 Argon / Gemini 3.8 Flash; OpenAI/ChatGPT = GPT-6 / GPT-5 / o3; Anthropic = Claude 5.5/5.6.",
    params.isGreeting
      ? "4. Đây là câu chào ngắn: trả lời cực gọn 2 bong bóng đúng giọng chủ shop (VD: 'nghe sếp || sếp đang tìm gói nào á nhắn e check cho nha' — biến tấu tự nhiên, không rập khuôn!)."
      : "",
    "",
    styleExamplesBlock,
    "",
    variantGapBlock,
    "=== SẢN PHẨM ĐANG SẴN KHO KHỚP VỚI TIN NHẮN ===",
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

async function callSingleGeminiModel(params: {
  modelName: string;
  systemPrompt: string;
  contents: Array<{ role: string; parts: Array<{ text: string }> }>;
  temperature: number;
  stripAiEmojis: boolean;
  signal: AbortSignal;
}): Promise<string[]> {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(params.modelName)}:generateContent?key=${encodeURIComponent(GEMINI_API_KEY)}`;
  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      system_instruction: { parts: [{ text: params.systemPrompt }] },
      contents: params.contents,
      generationConfig: {
        temperature: params.temperature,
        topP: 0.92,
        // Thinking models count internal thought tokens toward maxOutputTokens; 2048 prevents mid-sentence truncation with zero latency penalty.
        maxOutputTokens: 2048,
      },
    }),
    signal: params.signal,
  });

  if (!res.ok) {
    throw new Error(`${params.modelName}:HTTP_${res.status}`);
  }
  const data = await res.json();
  const finishReason = String(data?.candidates?.[0]?.finishReason || "").toUpperCase();
  if (finishReason === "MAX_TOKENS") {
    throw new Error(`${params.modelName}:TRUNCATED_MAX_TOKENS`);
  }
  const parts = data?.candidates?.[0]?.content?.parts;
  const reply = Array.isArray(parts)
    ? parts
        .filter((p: any) => typeof p?.text === "string" && !p?.thought)
        .map((p: any) => p.text)
        .join("")
    : "";
  const bubbles = splitSoulfulMessengerBubbles(reply, {
    stripAiEmojis: params.stripAiEmojis,
  });
  const joinedLen = bubbles.join(" ").length;
  const lastBubble = bubbles[bubbles.length - 1] || "";
  const looksMidSentenceCut = /\(\d*$|,\s*$|:\s*$/.test(lastBubble);
  // Allow crisp real human greetings like "nghe sếp" (8 chars) while still rejecting truncated 1-word cuts like "Dạ" or "Còn gói (1"
  if (bubbles.length === 0 || joinedLen < 5 || looksMidSentenceCut) {
    throw new Error(`${params.modelName}:TRUNCATED_OR_EMPTY_REPLY`);
  }
  return bubbles;
}

async function generateGeminiSalesReply(params: {
  customerName: string;
  userMessage: string;
  matchedProducts: LiveCatalogSummaryItem[];
  variantGap?: VariantStockGap;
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
  const stripAiEmojis = cfg.personaStyle === "playful";
  const systemPrompt = buildSoulfulSystemPrompt({
    personaStyle: cfg.personaStyle,
    customPersonaPrompt: cfg.customPersonaPrompt,
    ownerStyleSamples: cfg.ownerStyleSamples,
    customerName: params.customerName,
    isReturningCustomer: params.isReturningCustomer,
    isGreeting: params.isGreeting,
    hasCarouselAttached: params.hasCarouselAttached,
    hasImageAttached: params.hasImageAttached,
    matchedProducts: params.matchedProducts,
    variantGap: params.variantGap,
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

  const temperature = cfg.personaStyle === "professional" ? 0.65 : 0.82;
  const startedAt = Date.now();
  const hardDeadline = startedAt + 8000;

  // Hedged parallel race: launch gemini-3.5-flash-lite + gemini-3-flash-preview simultaneously.
  // First valid response wins immediately (~0.6s–2.2s) and aborts the slower sibling so sporadic 7s stalls never trigger robotic fallbacks.
  const raceController = new AbortController();
  const raceTimer = setTimeout(() => raceController.abort(), 6200);
  try {
    const winner = await Promise.any(
      RACE_GEMINI_MODELS.map((modelName) =>
        callSingleGeminiModel({
          modelName,
          systemPrompt,
          contents,
          temperature,
          stripAiEmojis,
          signal: raceController.signal,
        })
      )
    );
    clearTimeout(raceTimer);
    raceController.abort();
    return winner;
  } catch (raceErr: any) {
    clearTimeout(raceTimer);
    raceController.abort();

    // If the race failed fast (<4.5s), give gemini-3-flash-preview 1 clean retry inside our 8s Smax.ai budget
    const remaining = hardDeadline - Date.now();
    if (remaining >= 1800) {
      try {
        const retryModel = RACE_GEMINI_MODELS[RACE_GEMINI_MODELS.length - 1];
        return await callSingleGeminiModel({
          modelName: retryModel,
          systemPrompt,
          contents,
          temperature,
          stripAiEmojis,
          signal: AbortSignal.timeout(remaining),
        });
      } catch (retryErr: any) {
        console.warn("[FbSalesAI] Gemini race + retry failed:", retryErr?.message || retryErr);
      }
    } else {
      console.warn(
        "[FbSalesAI] Gemini parallel race failed:",
        Array.isArray(raceErr?.errors)
          ? raceErr.errors.map((e: any) => e?.message || String(e)).join(" | ")
          : raceErr?.message || raceErr
      );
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

    const b1 = `oke sếp e báo chủ shop vào rep sếp liền nha`;
    const b2 = orderCode
      ? `e đính kèm sẵn mã đơn ${orderCode} rồi, chủ shop check cho sếp trong vài phút nữa nha`
      : `sếp cứ để lại mã đơn hoặc ảnh bill ngay đây, chủ shop vào xử lý cho sếp liền nha`;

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
    const b1 = `nghe sếp`;
    const b2 = `sếp đang tìm gói nào bên Kho DEE á bấm chọn dưới hoặc nhắn e check cho nha`;
    return {
      text: [b1, b2].join("\n\n"),
      messages: [b1, b2],
      buttonMode: "menu",
      quickReplies: DEFAULT_QUICK_REPLIES,
    };
  }

  // 3. Payment Confirmation, Cancel Order & Direct In-Messenger Auto-Delivery
  if (rawPayload === "FB_TRACK_PROMPT") {
    const b1 = `sếp nhắn mã đơn (kiểu ORD123456) hoặc nhắn đã chuyển ngay đây để e check vs giao hàng nha`;
    return {
      text: b1,
      messages: [b1],
      buttonMode: "none",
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

  if (session.pendingOrderCode && rawText && isCancelCheckoutIntent(rawText)) {
    upsertCustomerSession(params.psid, {
      pendingOrderCode: undefined,
      awaitingInputForSlug: undefined,
    });
    const b1 = `oke sếp e hủy đơn vừa rồi nha`;
    const b2 = `sếp muốn xem sang gói khác bấm chọn dưới hoặc nhắn e nha`;
    return {
      text: `${b1}\n\n${b2}`,
      messages: [b1, b2],
      buttonMode: "menu",
      quickReplies: DEFAULT_QUICK_REPLIES,
    };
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
      const b1 = `${guide.title} — ${formatVnd(prod.price)}`;
      const b2 = `${stepLines}${guide.note ? `\nLưu ý: ${compactProductNote(guide.note, 110)}` : ""}`;
      const b3 = `ưng gói này thì sếp bấm Chốt gói 1 e lên đơn gửi mã qr luôn nha`;
      return {
        text: [b1, b2, b3].join("\n\n"),
        messages: [b1, b2, b3],
        imageUrl: buildProductCardImageUrl([prod.slug]),
        buttonMode: "pick_1",
        quickReplies: LIGHT_CHAT_QUICK_REPLIES,
      };
    }
  }

  const { inStock: liveCatalog, outOfStock: outOfStockCatalog } = await fetchLiveCatalogSplit();

  // 5. Category Browse Postback OR Quick Reply Shortcut Tap
  const shortcut = !rawPayload && rawText ? resolveQuickButtonShortcut(rawText) : null;
  if (shortcut?.type === "menu") {
    const b1 = `dạ bên e có đủ mấy nhóm dưới nha sếp`;
    const b2 = `sếp bấm chọn nhóm hoặc nhắn tên gói e check giá cho nha`;
    return {
      text: `${b1}\n\n${b2}`,
      messages: [b1, b2],
      buttonMode: "menu",
      quickReplies: DEFAULT_QUICK_REPLIES,
      matchedProductsCount: 0,
    };
  }
  if (shortcut?.type === "notify_restock") {
    await notifyFacebookCustomerEscalation({
      psid: params.psid,
      customerName: params.customerName,
      messageText: `Khách bấm nút [🔔 Báo khi về hàng] (tin trước: ${session.lastProductSlug || "N/A"})`,
    }).catch(() => {});
    const b1 = `oke sếp e note lại rồi đang cập nhật hàng có e nhắn lại sếp nhé`;
    const b2 = `lúc chờ sếp muốn xem thử mấy nhóm khác k bấm chọn dưới nha`;
    return {
      text: `${b1}\n\n${b2}`,
      messages: [b1, b2],
      buttonMode: "menu",
      quickReplies: DEFAULT_QUICK_REPLIES,
      matchedProductsCount: 0,
    };
  }

  const activeCatKey = rawPayload.startsWith("FB_CAT:")
    ? rawPayload.slice("FB_CAT:".length).trim()
    : shortcut?.type === "category"
    ? shortcut.catKey
    : null;

  if (activeCatKey) {
    const catItems = filterCatalogByCategoryKey(liveCatalog, activeCatKey).slice(0, 3);
    const catTitles: Record<string, string> = {
      AI: "AI",
      ENTERTAINMENT: "Giải trí",
      DESIGN: "Thiết kế & Học tập",
      LOCKET: "Locket Gold",
    };

    if (catItems.length === 0) {
      const b1 = `nhóm này hiện chưa có hàng sếp ơi`;
      const b2 = `đang cập nhật lại kho sếp bấm Báo khi về hàng có e nhắn lại sếp nhé`;
      return {
        text: `${b1}\n\n${b2}`,
        messages: [b1, b2],
        buttonMode: "oos",
        quickReplies: DEFAULT_QUICK_REPLIES,
      };
    }

    const slugs = catItems.map((p) => p.slug);
    upsertCustomerSession(params.psid, {
      lastProductSlug: slugs[0],
      lastPresentedSlugs: slugs,
      lastImageKey: slugs.join(","),
      lastImageSentAt: Date.now(),
    });

    const lines = catItems
      .map((p, i) => `(${i + 1}) ${p.title} — ${formatVnd(p.price)}`)
      .join("\n");

    const b1 = `dạ nhóm ${catTitles[activeCatKey] || "này"} bên e đang còn ${catItems.length} gói nè sếp`;
    const b2 = lines;
    const b3 = `e gửi kèm ảnh dưới á sếp ưng gói nào bấm chọn e lên đơn vs gửi mã qr nha`;
    return {
      text: [b1, b2, b3].join("\n\n"),
      messages: [b1, b2, b3],
      imageUrl: buildProductCardImageUrl(slugs),
      buttonMode: pickModeForCount(catItems.length),
      carousel: buildProductCarouselElements(catItems),
      quickReplies: DEFAULT_QUICK_REPLIES,
      matchedProductsCount: catItems.length,
    };
  }

  // 6. Customer Providing Required Input (Email / 2FA / Link) for Pending In-Messenger Checkout
  if (session.awaitingInputForSlug && rawText) {
    if (isCancelCheckoutIntent(rawText)) {
      upsertCustomerSession(params.psid, { awaitingInputForSlug: undefined });
      const b1 = `oke sếp e hủy gói vừa rồi nha`;
      const b2 = `sếp muốn xem gói khác bấm chọn dưới hoặc nhắn e nha`;
      return {
        text: `${b1}\n\n${b2}`,
        messages: [b1, b2],
        buttonMode: "menu",
      };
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
      const b1 = `dạ bên e còn mấy gói này sếp chốt gói số mấy á`;
      const b2 = optLines;
      const b3 = `sếp bấm chọn dưới hoặc nhắn gói 1 / 2 e lên đơn gửi mã qr nha`;
      return {
        text: [b1, b2, b3].join("\n\n"),
        messages: [b1, b2, b3],
        imageUrl: buildProductCardImageUrl(optSlugs),
        buttonMode: pickModeForCount(opts.length),
        matchedProductsCount: opts.length,
      };
    }
  }

  // 8. Natural Language Gen Z / Soulful Consulting (Live In-Stock + Out-of-Stock Variant Awareness + Multi-Bubble + PNG Card)
  const isGreeting = !rawPayload && isGreetingOnly(rawText);
  const rawMatchedProducts = isGreeting ? [] : searchLiveCatalogForQuery(liveCatalog, rawText, 4);
  const { prioritizedMatches, variantGap: directVariantGap } = isGreeting
    ? { prioritizedMatches: [] as LiveCatalogSummaryItem[], variantGap: undefined }
    : detectVariantAndStockGap({
        rawQuery: rawText,
        inStockMatches: rawMatchedProducts,
        outOfStockCatalog,
      });

  const matchedProducts = prioritizedMatches.slice(0, 3);
  const history = getConversationHistory(params.psid);
  const isReturningCustomer = (session.messageCount || 0) > 1 || history.length >= 2;

  let contextProducts = matchedProducts;
  let variantGap = directVariantGap;
  if (!isGreeting && contextProducts.length === 0 && !variantGap && isLikelyProductFollowUp(rawText)) {
    const prevSlugs =
      session.lastPresentedSlugs && session.lastPresentedSlugs.length > 0
        ? session.lastPresentedSlugs
        : session.lastProductSlug
        ? [session.lastProductSlug]
        : [];
    contextProducts = prevSlugs
      .map((s) => liveCatalog.find((p) => p.slug === s))
      .filter((p): p is LiveCatalogSummaryItem => Boolean(p));

    if (contextProducts.length > 0) {
      const followUpCheck = detectVariantAndStockGap({
        rawQuery: rawText,
        inStockMatches: contextProducts,
        outOfStockCatalog,
      });
      contextProducts = followUpCheck.prioritizedMatches;
      variantGap = followUpCheck.variantGap;
    }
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

  const resolvedButtonMode: FbButtonMode = isGreeting
    ? "menu"
    : variantGap?.type === "brand_oos"
    ? "oos"
    : matchedProducts.length > 0
    ? pickModeForCount(matchedProducts.length)
    : contextProducts.length > 0
    ? pickModeForCount(contextProducts.length)
    : "menu";

  const aiBubbles = await generateGeminiSalesReply({
    customerName: params.customerName,
    userMessage: rawText,
    matchedProducts: contextProducts,
    variantGap,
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
      buttonMode: resolvedButtonMode,
      carousel:
        !isBridgeMode && matchedProducts.length > 0
          ? buildProductCarouselElements(matchedProducts)
          : undefined,
      quickReplies: isGreeting ? DEFAULT_QUICK_REPLIES : undefined,
      matchedProductsCount: matchedProducts.length,
    };
  }

  // Deterministic ultra-short owner-cloned "e - sếp" fallbacks (zero AI-tell emoji spam)
  if (isGreeting) {
    const b1 = `nghe sếp`;
    const b2 = `sếp đang tìm gói nào á bấm chọn dưới hoặc nhắn e check cho nha`;
    return {
      text: [b1, b2].join("\n\n"),
      messages: [b1, b2],
      buttonMode: "menu",
      quickReplies: DEFAULT_QUICK_REPLIES,
      matchedProductsCount: 0,
    };
  }

  if (variantGap?.type === "brand_oos") {
    const b1 = `${variantGap.shortSubject} hiện chưa có hàng sếp ơi`;
    const b2 = `đang cập nhật hàng sếp bấm Báo khi về hàng có e nhắn lại sếp nhé`;
    return {
      text: `${b1}\n\n${b2}`,
      messages: [b1, b2],
      buttonMode: "oos",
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
    const shortNote = compactProductNote(firstGuide.note || "", 88);
    const noteLine = shortNote
      ? `Lưu ý: ${shortNote}`
      : `Giao tự động 5-30s sau khi ck nha sếp`;

    const b1 =
      variantGap?.type === "variant_oos"
        ? `${variantGap.shortSubject} hiện chưa có hàng sếp ơi`
        : `dạ bên e đang còn ${top3.length} gói này nha sếp`;
    const b2 =
      variantGap?.type === "variant_oos"
        ? `còn gói khác sẵn kho sếp tham khảo thử nha\n${lines}\n${noteLine}`
        : `${lines}\n${noteLine}`;
    const b3 = cardImageUrl
      ? `e gửi kèm ảnh dưới á sếp ưng gói nào bấm chọn e lên đơn gửi mã qr nha`
      : `sếp ưng gói nào nhắn e lên đơn gửi mã qr nha`;

    return {
      text: [b1, b2, b3].join("\n\n"),
      messages: [b1, b2, b3],
      imageUrl: cardImageUrl,
      buttonMode: pickModeForCount(top3.length),
      carousel: buildProductCarouselElements(top3),
      quickReplies: LIGHT_CHAT_QUICK_REPLIES,
      matchedProductsCount: top3.length,
    };
  }

  const fb1 = `nghe sếp`;
  const fb2 = `sếp đang tìm gói nào á bấm chọn dưới hoặc nhắn tên gói e check cho nha`;
  return {
    text: [fb1, fb2].join("\n\n"),
    messages: [fb1, fb2],
    buttonMode: "menu",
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
