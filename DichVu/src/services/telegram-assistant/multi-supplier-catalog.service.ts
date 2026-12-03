import crypto from "crypto";
import { prisma, FulfillmentType, MarkupType, ProductType } from "@/lib/prisma";
import { normalizeThumbnailUrl, resolveProductThumbnail } from "@/lib/catalog-grouping";
import { getSmmPlatform, isSmmServiceTitleOrSlug } from "@/lib/product-types";
import { getProductCommissionRate } from "@/services/affiliate.service";
import { getSupplierAdapter } from "@/services/suppliers/adapter.registry";
import { XOAINON_KNOWN_PRODUCTS } from "@/services/suppliers/adapters/telegram-bot.adapter";

export interface SupplierCatalogEntry {
  supplierId: string;
  supplierCode: string;
  supplierName: string;
  supplierType: string;
  supplierProductCode: string;
  rawName: string;
  categoryName?: string;
  costVnd: number;
  inStock: number;
  isSmm: boolean;
  minQuantity?: number;
  maxQuantity?: number;
  refill?: boolean;
  cancel?: boolean;
  rawRateUsd?: number;
  fxRate?: number;
  alreadyOnWeb?: {
    id: string;
    slug: string;
    title: string;
    price: number;
    isActive: boolean;
  } | null;
}

export interface ProfitSafeguardAnalysis {
  retailPrice: number;
  originalPrice: number;
  supplierCost: number;
  markupValue: number;
  grossMarginPct: number;
  ctvRatePct: number;
  ctvCommissionVnd: number;
  referralDiscountVnd: number;
  shopNetProfitVnd: number;
  isSafeMargin: boolean;
  isSafeCtv: boolean;
  recommendedMinRetail: number;
  warnings: string[];
}

export interface ProductDraftPayload {
  draftId: string;
  mode: "SUPPLIER" | "MANUAL";
  supplierId?: string | null;
  supplierCode: string;
  supplierName: string;
  supplierType: string;
  supplierProductCode?: string | null;
  rawSupplierName?: string | null;
  title: string;
  slug: string;
  description: string;
  price: number;
  originalPrice: number;
  minQuantity: number;
  maxQuantity: number | null;
  categorySlug: string;
  categoryName: string;
  productType: string;
  fulfillmentType: string;
  thumbnailUrl: string;
  isSmm: boolean;
  inStock: number;
  refill?: boolean;
  cancel?: boolean;
  analysis: ProfitSafeguardAnalysis;
  existingProductId?: string | null;
  existingProductSlug?: string | null;
  createdAt: string;
}

interface CatalogCacheEntry {
  timestamp: number;
  items: SupplierCatalogEntry[];
}

const catalogCache = new Map<string, CatalogCacheEntry>();
const inFlightCatalogs = new Map<string, Promise<SupplierCatalogEntry[]>>();
const CATALOG_TTL_MS = 60 * 1000;

export function clearMultiSupplierCatalogCache(): void {
  catalogCache.clear();
  inFlightCatalogs.clear();
}

export function stripVietnameseAccents(input: string): string {
  return (input || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D");
}

export function slugifyVietnamese(text: string): string {
  return stripVietnameseAccents(text)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)+/g, "");
}

const SUPPLIER_BRAND_REGEXES: Array<[RegExp, string]> = [
  [/\b(?:ncc\s*)?(?:hacktim|hack\s*tim)\b/gi, ""],
  [/\b(?:ncc\s*)?(?:hacklike17|hack\s*like\s*17)\b/gi, ""],
  [/\b(?:ncc\s*)?(?:dkeyshop|dkey|d-key)\b/gi, "Hệ Thống"],
  [/\b(?:ncc\s*|shop\s*)?(?:xoài\s*non|xoainon)\b/gi, "Hệ Thống"],
  [/\b(?:ncc\s*)?(?:kho\s*mmo|khommo)\b/gi, "Hệ Thống"],
  [/\b(?:ncc\s*)?(?:genzshop|genz\s*shop)\b/gi, "Hệ Thống"],
  [/\b(?:ncc\s*)?(?:canboso|can\s*bo\s*so)\b/gi, "Hệ Thống"],
  [/\b(?:ncc\s*)?(?:nghiện\s*trick|nghientrick)\b/gi, "Hệ Thống"],
  [/\b(?:ncc\s*)?(?:caidat\.xyz|caidat)\b/gi, "Hệ Thống"],
  [/\b(?:ncc\s*)?(?:chợ\s*đầu\s*mối|chodaumoi|dbot)\b/gi, "Hệ Thống"],
  [/\b(?:ncc\s*)?(?:d-shop|dshop|shophxn|hxn|toki|hihistore)\b/gi, "Hệ Thống"],
  [/\(chuẩn\s*ncc[^)]*\)/gi, ""],
  [/\bchuẩn\s*ncc\b/gi, "chuẩn hệ thống"],
  [/\btừ\s*nhà\s*cung\s*cấp\b/gi, "từ hệ thống"],
  [/\bnhà\s*cung\s*cấp\b/gi, "hệ thống"],
  [/\bncc\b/gi, "Hệ Thống"],
  [/\bbhf\b/gi, "Bảo Hành Full"],
];

export function sanitizeWhiteLabelText(raw: string): string {
  let out = String(raw || "");
  for (const [pattern, replacement] of SUPPLIER_BRAND_REGEXES) {
    out = out.replace(pattern, replacement);
  }
  return out
    .replace(/[🔥⛔⚡🚨💥🌎🕵🌍🇻🇳🛡️💎🐃💸🔔👍❤️🤗😂😮😢😡]+/gu, " ")
    .replace(/\s*\|\s*/g, " · ")
    .replace(/cập\s*nhật\s*\d{1,2}\/\d{1,2}/gi, "")
    .replace(/độc\s*quyền/gi, "")
    .replace(/\(\s*\)/g, "")
    .replace(/\s*·\s*·\s*/g, " · ")
    .replace(/(^\s*·\s*|\s*·\s*$)/g, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function normalizeSmmTitle(rawName: string, entry: SupplierCatalogEntry): string {
  let clean = sanitizeWhiteLabelText(rawName);
  clean = clean
    .replace(/\bavartar\b/gi, "Avatar")
    .replace(/\bkhong\s+tut\b/gi, "Không Tụt")
    .replace(/\bhiem\s+tut\b/gi, "Hiếm Tụt");

  // Remove supplier ID prefixes like "2516-"
  clean = clean.replace(/^\d{3,6}\s*-\s*/, "").trim();

  const lower = clean.toLowerCase();
  const platform = getSmmPlatform(clean, entry.categoryName || "");

  // Ensure Vietnamese service action prefix for SMM Hub grouping & unit detection
  const hasActionPrefix =
    lower.startsWith("tăng ") ||
    lower.startsWith("chia sẻ") ||
    lower.startsWith("thả ") ||
    lower.startsWith("buff ");

  if (!hasActionPrefix) {
    const isFollower = lower.includes("follow") || lower.includes("theo dõi");
    const isHeart = lower.includes("tim") || (platform === "tiktok" && lower.includes("like"));
    const isLike = lower.includes("like");
    const isView = lower.includes("view") || lower.includes("xem");
    const isShare = lower.includes("share") || lower.includes("chia sẻ");
    const isComment = lower.includes("comment") || lower.includes("bình luận");
    const isMember = lower.includes("member") || lower.includes("thành viên");
    const isLive = lower.includes("live") || lower.includes("mắt");

    const action = isFollower
      ? "Tăng Follower"
      : isHeart
      ? "Tăng Tim"
      : isLive
      ? "Tăng Mắt Live"
      : isView
      ? "Tăng View"
      : isShare
      ? "Tăng Chia Sẻ"
      : isComment
      ? "Tăng Bình Luận"
      : isMember
      ? "Tăng Member"
      : isLike
      ? "Tăng Like"
      : "Tăng Tương Tác";

    const strippedLead = clean
      .replace(/^(?:tiktok|tik\s*tok|facebook|instagram|telegram|youtube|shopee)\s+/i, "")
      .replace(/^(?:followers?|likes?|hearts?|views?|shares?|comments?|members?)\s*(?:·|-)?\s*/i, "")
      .trim();

    const platformLabel =
      platform === "tiktok"
        ? "TikTok"
        : platform === "facebook"
        ? "Facebook"
        : platform === "instagram"
        ? "Instagram"
        : platform === "telegram"
        ? "Telegram"
        : platform === "youtube"
        ? "YouTube"
        : platform === "shopee"
        ? "Shopee"
        : "";

    clean = [action, platformLabel, strippedLead ? `(${strippedLead})` : ""]
      .filter(Boolean)
      .join(" ");
  }

  return clean.replace(/\s*\(\s*\)/g, "").replace(/\s{2,}/g, " ").trim();
}

function inferCategoryAndType(
  title: string,
  slug: string,
  isSmm: boolean,
  rawCategory?: string
): { categorySlug: string; categoryName: string; productType: string } {
  const lower = `${title} ${slug} ${rawCategory || ""}`.toLowerCase();

  if (isSmm || isSmmServiceTitleOrSlug({ title, slug })) {
    return {
      categorySlug: "dich-vu-mxh",
      categoryName: "Dịch Vụ MXH",
      productType: ProductType.COURSE_LINK,
    };
  }

  if (
    lower.includes("api ") ||
    lower.includes("credit") ||
    lower.includes("codex") ||
    lower.includes("claude") ||
    lower.includes("deepseek") ||
    lower.includes("openrouter")
  ) {
    return {
      categorySlug: lower.includes("codex") ? "codex-credit" : "ai-api",
      categoryName: lower.includes("codex")
        ? "Codex Credit"
        : "API & Key AI (Claude, Codex, Cursor)",
      productType: ProductType.LICENSE_KEY,
    };
  }

  if (
    lower.includes("chatgpt") ||
    lower.includes("gemini") ||
    lower.includes("grok") ||
    lower.includes("cursor") ||
    lower.includes("suno") ||
    lower.includes("kling") ||
    lower.includes("muse") ||
    lower.includes("elevenlabs") ||
    lower.includes("minimax") ||
    lower.includes("higgsfield")
  ) {
    return {
      categorySlug: "ai-tool",
      categoryName: "Tài Khoản AI",
      productType: lower.includes("nâng") || lower.includes("slot") ? ProductType.COURSE_LINK : ProductType.ACCOUNT,
    };
  }

  if (
    lower.includes("capcut") ||
    lower.includes("canva") ||
    lower.includes("figma") ||
    lower.includes("adobe") ||
    lower.includes("meitu") ||
    lower.includes("wink") ||
    lower.includes("xingtu") ||
    lower.includes("photoroom") ||
    lower.includes("duolingo") ||
    lower.includes("quizlet") ||
    lower.includes("grammarly") ||
    lower.includes("ilovepdf")
  ) {
    return {
      categorySlug: "hoc-tap-phan-mem",
      categoryName: "Học tập & Thiết kế",
      productType: lower.includes("nâng") ? ProductType.COURSE_LINK : ProductType.ACCOUNT,
    };
  }

  if (lower.includes("netflix") || lower.includes("youtube") || lower.includes("spotify")) {
    return {
      categorySlug: "giai-tri",
      categoryName: "Giải Trí & Phim Ảnh",
      productType: lower.includes("youtube") ? ProductType.COURSE_LINK : ProductType.ACCOUNT,
    };
  }

  return {
    categorySlug: "software",
    categoryName: "Phần mềm & Bản quyền",
    productType:
      lower.includes("key") || lower.includes("code") || lower.includes("windows")
        ? ProductType.LICENSE_KEY
        : ProductType.ACCOUNT,
  };
}

function pickAuthenticThumbnail(title: string, slug: string, categorySlug: string): string {
  const lower = `${title} ${slug} ${categorySlug}`.toLowerCase();

  // Specific SMM product SVGs present in public/images/products
  if (lower.includes("tiktok")) {
    if (lower.includes("follow")) return "/images/products/tiktok-follow-intl.svg";
    if (lower.includes("tim")) return "/images/products/tiktok-tim-intl.svg";
    if (lower.includes("view")) return "/images/products/tiktok-view.svg";
    if (lower.includes("live") || lower.includes("mắt")) return "/images/products/tiktok-live.svg";
    if (lower.includes("story")) return "/images/products/tiktok-story.svg";
    if (lower.includes("share") || lower.includes("chia sẻ")) return "/images/products/tiktok-share.svg";
    if (lower.includes("pk")) return "/images/products/tiktok-pk.svg";
    return "/images/brands/tiktok.svg";
  }
  if (lower.includes("facebook") || /\bfb\b/.test(lower)) {
    if (lower.includes("follow")) return "/images/products/facebook-follow-bh.svg";
    if (lower.includes("group")) return "/images/products/facebook-group.svg";
    if (lower.includes("live") || lower.includes("mắt")) return "/images/products/facebook-live.svg";
    if (lower.includes("page")) return "/images/products/facebook-page-like.svg";
    if (lower.includes("cảm xúc") || lower.includes("reaction")) return "/images/products/facebook-reaction.svg";
    if (lower.includes("share") || lower.includes("chia sẻ")) return "/images/products/facebook-share.svg";
    if (lower.includes("story")) return "/images/products/facebook-story.svg";
    if (lower.includes("view")) return "/images/products/facebook-view.svg";
    return "/images/brands/facebook.svg";
  }
  if (lower.includes("instagram") || /\big\b/.test(lower)) {
    if (lower.includes("follow")) return "/images/products/instagram-follow.svg";
    if (lower.includes("like") || lower.includes("tim")) return "/images/products/instagram-like.svg";
    if (lower.includes("view")) return "/images/products/instagram-view.svg";
    if (lower.includes("comment")) return "/images/products/instagram-comment.svg";
    if (lower.includes("share")) return "/images/products/instagram-share.svg";
    if (lower.includes("story")) return "/images/products/instagram-story.svg";
    return "/images/brands/instagram.svg";
  }
  if (lower.includes("telegram")) {
    if (lower.includes("member") || lower.includes("thành viên")) return "/images/products/telegram-member.svg";
    if (lower.includes("reaction") || lower.includes("cảm xúc")) return "/images/products/telegram-reaction.svg";
    if (lower.includes("view")) return "/images/products/telegram-view.svg";
    if (lower.includes("bot")) return "/images/products/telegram-bot.svg";
    return "/images/brands/telegram.svg";
  }
  if (lower.includes("youtube")) {
    if (lower.includes("live") || lower.includes("mắt")) return "/images/products/youtube-live.svg";
    if (lower.includes("view") && categorySlug === "dich-vu-mxh") return "/images/products/youtube-view-buff.svg";
    if ((lower.includes("like") || lower.includes("tim")) && categorySlug === "dich-vu-mxh") {
      return "/images/products/youtube-like-buff.svg";
    }
    return "/images/brands/youtube.svg";
  }
  if (lower.includes("shopee")) {
    if (lower.includes("follow")) return "/images/products/shopee-follow.svg";
    if (lower.includes("live") || lower.includes("mắt")) return "/images/products/shopee-live.svg";
    return "/images/brands/shopee.svg";
  }
  if (lower.includes("locket")) return "/images/products/locket-gold.svg";
  if (lower.includes("capcut")) return "/images/products/capcut-pro.svg";
  if (lower.includes("canva")) return "/images/products/canva-pro.svg";
  if (lower.includes("chatgpt") || lower.includes("gpt")) return "/images/products/chatgpt-plus.svg";
  if (lower.includes("gemini")) return "/images/products/gemini-pro.svg";
  if (lower.includes("claude")) return "/images/products/claude-api.svg";
  if (lower.includes("grok") && lower.includes("cursor")) return "/images/products/grok-cursor.svg";
  if (lower.includes("grok")) return "/images/products/grok-api.svg";
  if (lower.includes("wink")) return "/images/products/wink-vip.svg";
  if (lower.includes("xingtu")) return "/images/products/xingtu-vip.svg";
  if (lower.includes("photoroom")) return "/images/products/photoroom-pro.svg";
  if (lower.includes("figma")) return "/images/products/figma-pro.svg";
  if (lower.includes("duolingo")) return "/images/products/duolingo-super.svg";
  if (lower.includes("netflix")) return "/images/products/netflix-4k.svg";
  if (lower.includes("suno")) return "/images/products/suno-ai.svg";

  return normalizeThumbnailUrl(resolveProductThumbnail(title, slug, undefined, categorySlug)) || "/images/brands/default.svg";
}

function pickCharmDigitalPrice(targetPrice: number): number {
  const presets = [
    9000, 12000, 15000, 19000, 25000, 29000, 35000, 39000, 45000, 49000,
    59000, 69000, 79000, 89000, 99000, 119000, 129000, 149000, 169000,
    189000, 199000, 229000, 249000, 279000, 299000, 349000, 399000, 449000, 499000,
  ];
  for (const p of presets) {
    if (p >= targetPrice) return p;
  }
  const tenK = Math.ceil(targetPrice / 10000) * 10000;
  return tenK - 1000 >= targetPrice ? tenK - 1000 : tenK + 9000;
}

function pickCleanSmmUnitPrice(targetPrice: number): number {
  if (targetPrice <= 3) return Math.max(3, Math.ceil(targetPrice));
  if (targetPrice <= 10) return Math.ceil(targetPrice);
  const steps = [12, 15, 19, 25, 29, 35, 39, 45, 49, 55, 59, 65, 69, 75, 79, 89, 99];
  for (const s of steps) {
    if (s >= targetPrice) return s;
  }
  return Math.ceil(targetPrice / 5) * 5;
}

export function computeProfitSafeguardAnalysis(params: {
  supplierCost: number;
  isSmm: boolean;
  categoryName: string;
  slug: string;
  customPrice?: number;
  customOriginalPrice?: number;
}): ProfitSafeguardAnalysis {
  const cost = Math.max(0, Math.round(params.supplierCost));
  const ctvRatePct = getProductCommissionRate(params.categoryName, 10.0, params.slug);
  const ctvDec = ctvRatePct / 100;
  // Shop Net Profit = retail * 0.95 - cost - retail * ctvDec > retail * ctvDec
  // => retail * (0.95 - 2 * ctvDec) > cost
  const denominator = Math.max(0.15, 0.95 - 2 * ctvDec);
  const ctvSafeFloor = cost > 0 ? Math.floor(cost / denominator) + 1 : 0;
  const minMarginFloor = cost * 2;
  const recommendedMinRetail = Math.max(ctvSafeFloor, minMarginFloor);

  let retailPrice: number;
  if (params.customPrice !== undefined && params.customPrice > 0) {
    retailPrice = Math.round(params.customPrice);
  } else if (cost === 0) {
    retailPrice = params.isSmm ? 29 : 49000;
  } else if (params.isSmm && cost < 2000) {
    const target = Math.max(recommendedMinRetail, Math.ceil(cost * 2.15));
    retailPrice = pickCleanSmmUnitPrice(target);
  } else {
    const target = Math.max(recommendedMinRetail, Math.ceil(cost * 2.1));
    retailPrice = pickCharmDigitalPrice(target);
  }

  let originalPrice =
    params.customOriginalPrice && params.customOriginalPrice > retailPrice
      ? Math.round(params.customOriginalPrice)
      : params.isSmm && retailPrice < 2000
      ? Math.max(retailPrice + 5, Math.ceil((retailPrice * 1.65) / 5) * 5)
      : Math.ceil((retailPrice * 1.65) / 10000) * 10000 - 1000;

  if (originalPrice <= retailPrice) {
    originalPrice = params.isSmm && retailPrice < 2000 ? retailPrice + 10 : retailPrice + 20000;
  }

  const markupValue = retailPrice - cost;
  const grossMarginPct = retailPrice > 0 ? Math.round(((retailPrice - cost) / retailPrice) * 1000) / 10 : 0;
  const referralDiscountVnd = Math.round(retailPrice * 0.05 * 100) / 100;
  const ctvCommissionVnd = Math.round(retailPrice * ctvDec * 100) / 100;
  const shopNetProfitVnd =
    Math.round((retailPrice - cost - referralDiscountVnd - ctvCommissionVnd) * 100) / 100;

  const isSafeMargin = cost === 0 || grossMarginPct >= 50;
  const isSafeCtv = shopNetProfitVnd > ctvCommissionVnd && shopNetProfitVnd > 0;

  const warnings: string[] = [];
  if (cost > 0 && retailPrice <= cost) {
    warnings.push(`BÁN LỖ VỐN: Giá bán (${retailPrice.toLocaleString("vi-VN")}đ) <= Giá nhập (${cost.toLocaleString("vi-VN")}đ).`);
  } else if (!isSafeMargin) {
    warnings.push(
      `Biên lợi nhuận gộp ${grossMarginPct}% < 50% (Giá tối thiểu chuẩn >= ${minMarginFloor.toLocaleString("vi-VN")}đ).`
    );
  }
  if (!isSafeCtv) {
    warnings.push(
      `CTV Safeguard cảnh báo: Lãi ròng sau giảm 5% + CTV ${ctvRatePct}% (${shopNetProfitVnd.toLocaleString("vi-VN")}đ) <= hoa hồng CTV (${ctvCommissionVnd.toLocaleString("vi-VN")}đ). Đề xuất >= ${ctvSafeFloor.toLocaleString("vi-VN")}đ.`
    );
  }

  return {
    retailPrice,
    originalPrice,
    supplierCost: cost,
    markupValue,
    grossMarginPct,
    ctvRatePct,
    ctvCommissionVnd,
    referralDiscountVnd,
    shopNetProfitVnd,
    isSafeMargin,
    isSafeCtv,
    recommendedMinRetail,
    warnings,
  };
}

function buildWhiteLabelDescription(entry: SupplierCatalogEntry | null, cleanTitle: string, isSmm: boolean, minQty: number, maxQty: number | null): string {
  if (isSmm && entry) {
    const unitHint = cleanTitle.toLowerCase().includes("follow")
      ? "follow"
      : cleanTitle.toLowerCase().includes("tim")
      ? "tim"
      : cleanTitle.toLowerCase().includes("view")
      ? "view"
      : "lượt";
    const warrantyLine = entry.refill
      ? "• Chính sách bảo hành: Hỗ trợ bảo hành bù tụt tự động theo server."
      : entry.cancel
      ? "• Chính sách bảo hành: Gói không áp dụng nút bảo hành tự động; có hỗ trợ hủy hoàn nếu đơn bị treo trước khi chạy."
      : "• Chính sách bảo hành: Gói không áp dụng nút bảo hành tự động sau khi hoàn tất.";
    const limitLine = `• Giới hạn đơn: Nhận tối thiểu ${minQty.toLocaleString("vi-VN")} ${unitHint}${
      maxQty ? `, tối đa ${maxQty.toLocaleString("vi-VN")} ${unitHint}/đơn` : ""
    }.`;
    const speedMatch = entry.rawName.match(/(\d+\s*K\s*\/\s*Ngày)/i);
    const speedLine = speedMatch
      ? `• Tốc độ tham chiếu: Khoảng ${speedMatch[1].replace(/\s+/g, "")} (tự động xử lý 24/7).`
      : "• Tốc độ xử lý: Hệ thống tự động đẩy đơn 24/7 ngay sau khi thanh toán.";
    return [
      `• Hình thức chạy: Dán đúng link cần tăng (${cleanTitle}) và chọn số lượng muốn chạy.`,
      speedLine,
      limitLine,
      warrantyLine,
      "• Lưu ý: Tài khoản/bài viết phải để Công khai (Public), không đổi username và không đặt chồng đơn khi đang chạy.",
    ].join("\n");
  }

  return [
    `• Sản phẩm: ${cleanTitle} — kích hoạt và bàn giao tự động 24/7 ngay sau thanh toán.`,
    "• Hướng dẫn sử dụng: Sau khi thanh toán VietQR / Ví thành công, thông tin nhận hàng hiển thị trực tiếp tại trang Đơn hàng.",
    "• Lưu ý bảo mật: Vui lòng đọc kỹ hướng dẫn kèm theo đơn và liên hệ Hỗ trợ Telegram nếu cần kiểm tra nhanh.",
  ].join("\n");
}

function formatHackTimBaseUrl(baseUrl?: string | null): string {
  const trimmed = (baseUrl || "https://hacktim.com/api/v2").trim().replace(/\/+$/, "");
  return trimmed.endsWith("/api/v2") ? trimmed : `${trimmed}/api/v2`;
}

async function fetchCatalogUncached(sup: {
  id: string;
  code: string;
  name: string;
  type: string;
  baseUrl: string;
  apiKey: string;
  apiSecret: string | null;
}): Promise<SupplierCatalogEntry[]> {
  const normType = (sup.type || "").toUpperCase();

  if (normType === "HACKTIM" || normType === "HACKLIKE17" || normType === "HACKLIKE17_API") {
    const url = formatHackTimBaseUrl(sup.baseUrl);
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ key: sup.apiKey.trim(), action: "services" }),
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) throw new Error(`${sup.code} services HTTP ${res.status}`);
    const data = await res.json();
    if (!Array.isArray(data)) throw new Error(`${sup.code} invalid services payload`);
    const fxRate = Number(sup.apiSecret) || (normType.includes("HACKLIKE17") ? 27500 : 27000);
    return data.map((s: any) => {
      const rateUsd = Number(s.rate || 0);
      const costVnd = Math.max(1, Math.ceil((rateUsd * fxRate) / 1000));
      return {
        supplierId: sup.id,
        supplierCode: sup.code,
        supplierName: sup.name,
        supplierType: sup.type,
        supplierProductCode: String(s.service),
        rawName: String(s.name || ""),
        categoryName: String(s.category || s.platform || ""),
        costVnd,
        inStock: 999999,
        isSmm: true,
        minQuantity: Number(s.min) > 0 ? Number(s.min) : 10,
        maxQuantity: Number(s.max) > 0 ? Number(s.max) : 100000,
        refill: Boolean(s.refill),
        cancel: Boolean(s.cancel),
        rawRateUsd: rateUsd,
        fxRate,
      };
    });
  }

  if (normType === "CANBOSO_BUYER" || normType === "DKEY" || normType === "HXN") {
    const baseUrl = (sup.baseUrl || "https://canboso.com").replace(/\/+$/, "");
    const res = await fetch(
      `${baseUrl}/api/v2/telegram-buyer/products?key=${encodeURIComponent(sup.apiKey)}`,
      {
        headers: { "x-buyer-key": sup.apiKey, Accept: "application/json" },
        signal: AbortSignal.timeout(10000),
      }
    );
    const data = await res.json().catch(() => null);
    if (!res.ok || data?.success === false) {
      throw new Error(`${sup.code} HTTP ${res.status}: ${data?.message || data?.error || "failed"}`);
    }
    const products: any[] = Array.isArray(data?.products) ? data.products : [];
    return products.map((p) => ({
      supplierId: sup.id,
      supplierCode: sup.code,
      supplierName: sup.name,
      supplierType: sup.type,
      supplierProductCode: String(p.productId),
      rawName: String(p.name || ""),
      costVnd: Math.round(Number(p.price?.amount ?? p.price ?? 0)),
      inStock: Math.max(0, Number(p.availability?.available ?? p.available ?? 0)),
      isSmm: false,
    }));
  }

  if (normType === "KHOMMO_API" || normType === "KHOMMO") {
    const baseUrl = (sup.baseUrl || "https://api.khommo.vn/api/partner/v1").replace(/\/+$/, "");
    const res = await fetch(`${baseUrl}/products?limit=500`, {
      headers: { Authorization: `Bearer ${sup.apiKey}`, Accept: "application/json" },
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) throw new Error(`${sup.code} HTTP ${res.status}`);
    const json = await res.json();
    const products: any[] = Array.isArray(json?.data) ? json.data : Array.isArray(json) ? json : [];
    return products.map((p) => ({
      supplierId: sup.id,
      supplierCode: sup.code,
      supplierName: sup.name,
      supplierType: sup.type,
      supplierProductCode: String(p.id),
      rawName: String(p.name || ""),
      costVnd: Math.round(Number(p.priceVnd ?? p.price ?? 0)),
      inStock: p.inStock ? Math.max(1, Number(p.stock || 1)) : 0,
      isSmm: false,
    }));
  }

  if (normType === "XOAINON_API" || normType === "XOAINON") {
    const baseUrl = (sup.baseUrl || "https://shopxoainon.online/api/v1").replace(/\/+$/, "");
    const res = await fetch(`${baseUrl}/products?limit=200`, {
      headers: { "Content-Type": "application/json", "x-api-key": sup.apiKey.trim() },
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) throw new Error(`${sup.code} HTTP ${res.status}`);
    const json = await res.json();
    const products: any[] = Array.isArray(json?.data) ? json.data : [];
    return products.map((p) => {
      const variant = p.variants?.[0] || {};
      const costVnd = Math.round(
        Number(variant.prices?.vnd ?? p.price_vnd ?? p.price ?? 0)
      );
      const stockQty = Number(
        variant.available_quantity ?? p.available_quantity ?? p.stock ?? (p.in_stock ? 1 : 0)
      );
      const inStock = p.in_stock === false || stockQty <= 0 ? 0 : Math.max(0, stockQty);
      return {
        supplierId: sup.id,
        supplierCode: sup.code,
        supplierName: sup.name,
        supplierType: sup.type,
        supplierProductCode: String(p.id),
        rawName: String(p.title || p.name || p.id),
        costVnd,
        inStock,
        isSmm: false,
      };
    });
  }

  if (normType === "GENZSHOP") {
    const clean = sup.baseUrl.trim().replace(/\/+$/, "");
    const baseUrl = clean.includes("/api/partner/v1") ? clean : `${clean}/api/partner/v1`;
    const res = await fetch(`${baseUrl}/products.php`, {
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        "X-API-Key": sup.apiKey,
        Authorization: `Bearer ${sup.apiKey}`,
      },
      signal: AbortSignal.timeout(10000),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok || data?.success === false) {
      throw new Error(`${sup.code} failed: ${data?.detail || data?.message || res.status}`);
    }
    const products: any[] = Array.isArray(data?.products) ? data.products : [];
    return products.map((p) => ({
      supplierId: sup.id,
      supplierCode: sup.code,
      supplierName: sup.name,
      supplierType: sup.type,
      supplierProductCode: String(p.product_id),
      rawName: String(p.name || ""),
      costVnd: Math.round(Number(p.walletPricing ?? p.price ?? 0)),
      inStock: Math.max(0, Number(p.available ?? p.stock ?? p.inStock ?? 0)),
      isSmm: false,
    }));
  }

  if (normType === "LOCKET_VN" || normType === "NGHIENTRICK_API" || normType === "NGHIENTRICK") {
    const baseUrl = sup.baseUrl.replace(/\/+$/, "");
    const res = await fetch(`${baseUrl}/shop/products`, {
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${sup.apiKey.trim()}` },
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) throw new Error(`${sup.code} HTTP ${res.status}`);
    const data = await res.json();
    const products: any[] = Array.isArray(data?.products) ? data.products : [];
    return products.map((p) => ({
      supplierId: sup.id,
      supplierCode: sup.code,
      supplierName: sup.name,
      supplierType: sup.type,
      supplierProductCode: String(p.id),
      rawName: String(p.name || ""),
      costVnd: Math.round(Number(p.price_vnd ?? p.price ?? 0)),
      inStock: Math.max(0, Number(p.stock ?? 0)),
      isSmm: false,
    }));
  }

  if (normType === "CAIDAT_LOCKET_API" || normType === "CAIDAT_LOCKET" || normType === "CAIDAT") {
    const baseUrl = (sup.baseUrl || "https://caidat.xyz/api/v1").replace(/\/+$/, "");
    const res = await fetch(`${baseUrl}/plans`, {
      headers: { Authorization: `Bearer ${sup.apiKey.trim()}`, Accept: "application/json" },
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) throw new Error(`${sup.code} HTTP ${res.status}`);
    const data = await res.json();
    const plans: any[] = Array.isArray(data?.plans) ? data.plans : [];
    return plans.map((p) => {
      const rawPlanName = String(p.name || p.id);
      const qualifiedName = rawPlanName.toLowerCase().includes("locket")
        ? rawPlanName
        : `Locket Gold iOS DNS (${rawPlanName})`;
      return {
        supplierId: sup.id,
        supplierCode: sup.code,
        supplierName: sup.name,
        supplierType: sup.type,
        supplierProductCode: String(p.id),
        rawName: qualifiedName,
        costVnd: Math.round(Number(p.amount ?? 0)),
        inStock: p.id === "vv" ? (data?.lifetime_available === false ? 0 : 99) : 99,
        isSmm: false,
      };
    });
  }

  if (normType === "DBOT_API" || normType === "CHODAUMOI") {
    const baseUrl = (sup.baseUrl || "https://dbot.pro.vn").replace(/\/+$/, "");
    const res = await fetch(`${baseUrl}/public-api/v1/products`, {
      headers: { "X-API-Key": sup.apiKey, Accept: "application/json" },
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) throw new Error(`${sup.code} HTTP ${res.status}`);
    const data = await res.json();
    const products: any[] = Array.isArray(data?.products) ? data.products : Array.isArray(data) ? data : [];
    return products.map((p) => ({
      supplierId: sup.id,
      supplierCode: sup.code,
      supplierName: sup.name,
      supplierType: sup.type,
      supplierProductCode: String(p.id),
      rawName: String(p.name || ""),
      costVnd: Math.round(Number(p.discount_price ?? p.price ?? 0)),
      inStock: Math.max(0, Number(p.stock ?? 0)),
      isSmm: false,
    }));
  }

  if (normType === "TELEGRAM_BOT" && sup.baseUrl.toLowerCase().includes("xoainon")) {
    return Object.entries(XOAINON_KNOWN_PRODUCTS).map(([code, meta]) => ({
      supplierId: sup.id,
      supplierCode: sup.code,
      supplierName: sup.name,
      supplierType: sup.type,
      supplierProductCode: code,
      rawName: meta.name,
      costVnd: meta.price,
      inStock: meta.inStock,
      isSmm: false,
    }));
  }

  return [];
}

export async function fetchSupplierCatalogItems(sup: {
  id: string;
  code: string;
  name: string;
  type: string;
  baseUrl: string;
  apiKey: string;
  apiSecret: string | null;
}): Promise<SupplierCatalogEntry[]> {
  const now = Date.now();
  const cached = catalogCache.get(sup.id);
  if (cached && now - cached.timestamp < CATALOG_TTL_MS) {
    return cached.items;
  }

  const inflight = inFlightCatalogs.get(sup.id);
  if (inflight) return inflight;

  const promise = fetchCatalogUncached(sup)
    .then((items) => {
      catalogCache.set(sup.id, { timestamp: Date.now(), items });
      return items;
    })
    .finally(() => {
      inFlightCatalogs.delete(sup.id);
    });

  inFlightCatalogs.set(sup.id, promise);
  return promise;
}

export function matchSupplierFilter(
  supplier: { code: string; name: string; type: string; baseUrl: string },
  supplierQuery?: string
): boolean {
  if (!supplierQuery || !supplierQuery.trim()) return true;
  const q = stripVietnameseAccents(supplierQuery).toLowerCase().trim();
  const hay = stripVietnameseAccents(
    `${supplier.code} ${supplier.name} ${supplier.type} ${supplier.baseUrl}`
  ).toLowerCase();
  if (hay.includes(q)) return true;

  const aliases: Record<string, string[]> = {
    hacktim: ["hacktim", "hack tim"],
    hacklike17: ["hacklike17", "hacklike", "hl17"],
    dkey: ["dkey", "canboso"],
    khommo: ["khommo", "kho mmo"],
    xoainon: ["xoainon", "xoai non"],
    nghientrick: ["nghientrick", "nghien trick", "locket_vn", "locket vn"],
    caidat: ["caidat", "caidat_locket"],
    genzshop: ["genz", "genzshop"],
    chodaumoi: ["chodaumoi", "cho dau moi", "dbot"],
    shophxn: ["shophxn", "hxn"],
  };
  for (const words of Object.values(aliases)) {
    if (words.some((w) => w === q || q.replace(/[\s_-]+/g, "") === w.replace(/[\s_-]+/g, ""))) {
      if (words.some((w) => hay.includes(w))) return true;
    }
  }
  return false;
}

function parseCatalogSearchTokens(rawQuery: string): {
  exactIdToken: string | null;
  tokens: string[];
} {
  const cleaned = stripVietnameseAccents(rawQuery || "")
    .toLowerCase()
    .replace(/\|/g, " ")
    .replace(/[^\w\s-]/g, " ")
    .trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  const first = parts[0] || "";
  const exactIdToken = /^\d{1,8}$/.test(first) || /^(local_\d+|cla-\d+|cdx-\d+|year|vv)$/i.test(first) ? first : null;
  const tokens = parts.filter((t) => t.length >= 2 || /^\d+$/.test(t));
  return { exactIdToken, tokens };
}

export async function searchMultiSupplierCatalog(params: {
  query?: string;
  supplierQuery?: string;
  limit?: number;
  onlyInStock?: boolean;
}): Promise<{
  items: SupplierCatalogEntry[];
  matchedSuppliers: Array<{ code: string; name: string; type: string; count: number }>;
  supplierErrors: Array<{ code: string; error: string }>;
}> {
  const activeSuppliers = await prisma.supplier.findMany({
    where: { isActive: true },
    orderBy: { code: "asc" },
  });

  const targetSuppliers = activeSuppliers.filter((s) =>
    matchSupplierFilter(s, params.supplierQuery)
  );

  // Exclude interactive Telegram userbots unless specifically matched to avoid slow MTProto stalls during catalog search
  const catalogSuppliers = targetSuppliers.filter(
    (s) =>
      s.type !== "TELEGRAM_BOT" ||
      (params.supplierQuery && matchSupplierFilter(s, params.supplierQuery) && s.baseUrl.toLowerCase().includes("xoainon"))
  );

  const mappings = await prisma.supplierProductMapping.findMany({
    where: { supplierId: { in: catalogSuppliers.map((s) => s.id) } },
    include: {
      product: { select: { id: true, slug: true, title: true, price: true, isActive: true } },
    },
  });
  const mapLookup = new Map(
    mappings.map((m) => [`${m.supplierId}::${m.supplierProductCode.toLowerCase()}`, m.product])
  );

  const settled = await Promise.allSettled(
    catalogSuppliers.map(async (sup) => {
      const items = await fetchSupplierCatalogItems(sup);
      return { sup, items };
    })
  );

  const supplierErrors: Array<{ code: string; error: string }> = [];
  const matchedSuppliers: Array<{ code: string; name: string; type: string; count: number }> = [];
  let allItems: SupplierCatalogEntry[] = [];

  for (let i = 0; i < settled.length; i++) {
    const res = settled[i];
    const sup = catalogSuppliers[i];
    if (res.status === "rejected") {
      supplierErrors.push({ code: sup.code, error: res.reason?.message || "Lỗi kết nối catalog" });
      continue;
    }
    const annotated = res.value.items.map((item) => ({
      ...item,
      alreadyOnWeb:
        mapLookup.get(`${sup.id}::${item.supplierProductCode.toLowerCase()}`) || null,
    }));
    matchedSuppliers.push({
      code: sup.code,
      name: sup.name,
      type: sup.type,
      count: annotated.length,
    });
    allItems.push(...annotated);
  }

  if (params.onlyInStock) {
    allItems = allItems.filter((i) => i.inStock > 0);
  }

  const query = (params.query || "").trim();
  const { exactIdToken, tokens } = parseCatalogSearchTokens(query);

  if (tokens.length > 0) {
    allItems = allItems.filter((item) => {
      const codeLower = item.supplierProductCode.toLowerCase();
      if (exactIdToken && codeLower === exactIdToken) {
        return true;
      }
      const haystack = stripVietnameseAccents(
        `${item.supplierProductCode} ${item.rawName} ${item.categoryName || ""} ${item.supplierCode}`
      ).toLowerCase();
      return tokens.every((tok) => haystack.includes(tok));
    });
  }

  allItems.sort((a, b) => {
    const aExact = exactIdToken && a.supplierProductCode.toLowerCase() === exactIdToken ? 1 : 0;
    const bExact = exactIdToken && b.supplierProductCode.toLowerCase() === exactIdToken ? 1 : 0;
    if (aExact !== bExact) return bExact - aExact;

    const aStock = a.inStock > 0 ? 1 : 0;
    const bStock = b.inStock > 0 ? 1 : 0;
    if (aStock !== bStock) return bStock - aStock;

    return a.costVnd - b.costVnd;
  });

  const limit = Math.min(Math.max(1, params.limit || 12), 25);
  return {
    items: allItems.slice(0, limit),
    matchedSuppliers,
    supplierErrors,
  };
}

export async function inspectSupplierItem(params: {
  supplierQuery: string;
  supplierProductCode: string;
}): Promise<{ supplier: any; entry: SupplierCatalogEntry }> {
  const suppliers = await prisma.supplier.findMany({
    where: { isActive: true },
    orderBy: { code: "asc" },
  });

  const matched = suppliers.filter((s) => matchSupplierFilter(s, params.supplierQuery));
  if (matched.length === 0) {
    throw new Error(
      `Không tìm thấy nhà cung cấp đang hoạt động khớp "${params.supplierQuery}".`
    );
  }

  // Prefer exact code match first, then REST API supplier over Telegram Bot
  const qNorm = stripVietnameseAccents(params.supplierQuery).toLowerCase().trim();
  const scoreSupplier = (s: { code: string; name: string; type: string }) => {
    const codeLower = stripVietnameseAccents(s.code).toLowerCase();
    const nameLower = stripVietnameseAccents(s.name).toLowerCase();
    let score = s.type === "TELEGRAM_BOT" ? 0 : 10;
    if (codeLower === qNorm) score += 1000;
    else if (codeLower.startsWith(qNorm)) score += 200;
    else if (nameLower.includes(qNorm)) score += 50;
    return score;
  };
  const sortedMatched = [...matched].sort((a, b) => scoreSupplier(b) - scoreSupplier(a));

  const targetCode = String(params.supplierProductCode).trim();
  const sup = sortedMatched[0];

  const catalog = await fetchSupplierCatalogItems(sup).catch(() => []);
  const catalogMatch = catalog.find(
    (c) =>
      c.supplierProductCode.toLowerCase() === targetCode.toLowerCase() ||
      (sup.type === "XOAINON_API" && c.supplierProductCode.toLowerCase() === `local_${targetCode.toLowerCase()}`)
  );
  if (catalogMatch) {
    return { supplier: sup, entry: catalogMatch };
  }

  // Direct adapter fallback (works for Telegram Bot suppliers and any registered adapter)
  const adapter = getSupplierAdapter(sup.type);
  const info = await adapter.fetchProductInfo(
    {
      baseUrl: sup.baseUrl,
      apiKey: sup.apiKey,
      apiSecret: sup.apiSecret,
    },
    targetCode
  );
  if (!info || info.name === "Sản phẩm không tìm thấy" || (info.price === 0 && info.inStock === 0)) {
    throw new Error(`Không tìm thấy mã "${targetCode}" trên nguồn ${sup.code}.`);
  }

  const isSmm =
    sup.type === "HACKTIM" ||
    sup.type === "HACKLIKE17" ||
    sup.type === "HACKLIKE17_API" ||
    isSmmServiceTitleOrSlug({ title: info.name });

  return {
    supplier: sup,
    entry: {
      supplierId: sup.id,
      supplierCode: sup.code,
      supplierName: sup.name,
      supplierType: sup.type,
      supplierProductCode: String(info.supplierProductCode || targetCode),
      rawName: info.name || targetCode,
      costVnd: Math.max(0, Math.round(info.price || 0)),
      inStock: Math.max(0, Number(info.inStock || 0)),
      isSmm,
    },
  };
}

export async function createProductDraft(params: {
  supplierQuery?: string;
  supplierProductCode?: string;
  customTitle?: string;
  customSlug?: string;
  customDescription?: string;
  customPrice?: number;
  customOriginalPrice?: number;
  minQuantity?: number;
  maxQuantity?: number;
  categorySlug?: string;
  productType?: string;
  costVnd?: number;
}): Promise<ProductDraftPayload> {
  const isManual =
    !params.supplierQuery ||
    params.supplierQuery.toLowerCase().trim() === "manual" ||
    !params.supplierProductCode;

  let entry: SupplierCatalogEntry | null = null;
  let supplier: any = null;

  if (!isManual) {
    const inspected = await inspectSupplierItem({
      supplierQuery: params.supplierQuery!,
      supplierProductCode: params.supplierProductCode!,
    });
    supplier = inspected.supplier;
    entry = inspected.entry;
  }

  const rawTitle = params.customTitle?.trim() || entry?.rawName || "Sản phẩm mới";
  const isSmm = entry
    ? entry.isSmm
    : isSmmServiceTitleOrSlug({ title: rawTitle, slug: params.customSlug, categorySlug: params.categorySlug });

  const cleanTitle = params.customTitle?.trim()
    ? sanitizeWhiteLabelText(params.customTitle.trim())
    : isSmm && entry
    ? normalizeSmmTitle(rawTitle, entry)
    : sanitizeWhiteLabelText(rawTitle);

  const baseSlug = params.customSlug?.trim()
    ? slugifyVietnamese(params.customSlug)
    : slugifyVietnamese(cleanTitle) || `sp-${Date.now()}`;

  const inferred = inferCategoryAndType(
    cleanTitle,
    baseSlug,
    isSmm,
    entry?.categoryName
  );
  const categorySlug = params.categorySlug?.trim() || inferred.categorySlug;
  const dbCat = await prisma.category.findUnique({ where: { slug: categorySlug } });
  const categoryName = dbCat?.name || inferred.categoryName;

  const supplierCost = entry ? entry.costVnd : Math.max(0, Math.round(params.costVnd || 0));

  const analysis = computeProfitSafeguardAnalysis({
    supplierCost,
    isSmm,
    categoryName,
    slug: baseSlug,
    customPrice: params.customPrice,
    customOriginalPrice: params.customOriginalPrice,
  });

  const upstreamMin = entry?.minQuantity || 1;
  const minQty = params.minQuantity
    ? Math.max(upstreamMin, Math.round(params.minQuantity))
    : isSmm
    ? Math.max(
        upstreamMin,
        Math.ceil(1000 / Math.max(1, analysis.retailPrice)) <= 10
          ? 10
          : Math.ceil(1000 / Math.max(1, analysis.retailPrice)) <= 20
          ? 20
          : Math.ceil(1000 / Math.max(1, analysis.retailPrice)) <= 50
          ? 50
          : Math.ceil(Math.ceil(1000 / Math.max(1, analysis.retailPrice)) / 50) * 50
      )
    : 1;

  const rawMax = params.maxQuantity ?? entry?.maxQuantity ?? null;
  const maxQuantity = rawMax !== null ? Math.max(minQty, Math.round(rawMax)) : null;

  // Check if this exact supplier product is already mapped to an existing web Product
  let existingProd: { id: string; slug: string } | null = null;
  if (supplier && entry) {
    const existingMap = await prisma.supplierProductMapping.findFirst({
      where: {
        supplierId: supplier.id,
        supplierProductCode: entry.supplierProductCode,
      },
      include: { product: { select: { id: true, slug: true } } },
    });
    if (existingMap?.product) {
      existingProd = existingMap.product;
    }
  }

  let finalSlug = existingProd?.slug || baseSlug;
  if (!existingProd) {
    const slugCollision = await prisma.product.findUnique({
      where: { slug: finalSlug },
      select: { id: true },
    });
    if (slugCollision) {
      finalSlug = `${finalSlug}-${(entry?.supplierProductCode || Date.now().toString().slice(-4)).toLowerCase()}`;
    }
  }

  const description = params.customDescription?.trim()
    ? sanitizeWhiteLabelText(params.customDescription.trim())
    : buildWhiteLabelDescription(entry, cleanTitle, isSmm, minQty, maxQuantity);

  const thumbnailUrl = pickAuthenticThumbnail(cleanTitle, finalSlug, categorySlug);

  const draftId = crypto.randomBytes(4).toString("hex").toUpperCase();
  const draft: ProductDraftPayload = {
    draftId,
    mode: isManual ? "MANUAL" : "SUPPLIER",
    supplierId: supplier?.id || null,
    supplierCode: supplier?.code || "MANUAL",
    supplierName: supplier?.name || "Kho Tự Tạo (Local Stock)",
    supplierType: supplier?.type || "LOCAL_STOCK",
    supplierProductCode: entry?.supplierProductCode || null,
    rawSupplierName: entry?.rawName || null,
    title: cleanTitle,
    slug: finalSlug,
    description,
    price: analysis.retailPrice,
    originalPrice: analysis.originalPrice,
    minQuantity: minQty,
    maxQuantity,
    categorySlug,
    categoryName,
    productType:
      params.productType && Object.values(ProductType).includes(params.productType as any)
        ? params.productType
        : inferred.productType,
    fulfillmentType: isManual ? FulfillmentType.LOCAL_STOCK : FulfillmentType.API_DROPSHIP,
    thumbnailUrl,
    isSmm,
    inStock: entry ? entry.inStock : 0,
    refill: entry?.refill,
    cancel: entry?.cancel,
    analysis,
    existingProductId: existingProd?.id || null,
    existingProductSlug: existingProd?.slug || null,
    createdAt: new Date().toISOString(),
  };

  await prisma.auditLog.create({
    data: {
      action: "TELEGRAM_PRODUCT_DRAFT",
      entityType: "DRAFT",
      entityId: draftId,
      details: JSON.stringify(draft),
      performedBy: "TELEGRAM_ADMIN",
    },
  });

  return draft;
}

export async function getProductDraft(draftId: string): Promise<ProductDraftPayload | null> {
  const row = await prisma.auditLog.findFirst({
    where: {
      action: "TELEGRAM_PRODUCT_DRAFT",
      entityId: draftId.trim().toUpperCase(),
    },
    orderBy: { createdAt: "desc" },
  });
  if (!row?.details) return null;
  try {
    return JSON.parse(row.details) as ProductDraftPayload;
  } catch {
    return null;
  }
}

export async function updateProductDraft(
  draftId: string,
  patch: {
    price?: number;
    originalPrice?: number;
    title?: string;
    description?: string;
    minQuantity?: number;
    maxQuantity?: number | null;
  }
): Promise<ProductDraftPayload> {
  const existing = await getProductDraft(draftId);
  if (!existing) {
    throw new Error(`Bản nháp #${draftId} không tồn tại hoặc đã hết hạn.`);
  }

  const nextTitle = patch.title ? sanitizeWhiteLabelText(patch.title) : existing.title;
  const nextSlug =
    patch.title && !existing.existingProductId
      ? slugifyVietnamese(nextTitle) || existing.slug
      : existing.slug;

  const analysis = computeProfitSafeguardAnalysis({
    supplierCost: existing.analysis.supplierCost,
    isSmm: existing.isSmm,
    categoryName: existing.categoryName,
    slug: nextSlug,
    customPrice: patch.price !== undefined ? patch.price : existing.price,
    customOriginalPrice:
      patch.originalPrice !== undefined ? patch.originalPrice : existing.originalPrice,
  });

  const updated: ProductDraftPayload = {
    ...existing,
    title: nextTitle,
    slug: nextSlug,
    description: patch.description
      ? sanitizeWhiteLabelText(patch.description)
      : existing.description,
    price: analysis.retailPrice,
    originalPrice: analysis.originalPrice,
    minQuantity: patch.minQuantity ?? existing.minQuantity,
    maxQuantity: patch.maxQuantity !== undefined ? patch.maxQuantity : existing.maxQuantity,
    thumbnailUrl: pickAuthenticThumbnail(nextTitle, nextSlug, existing.categorySlug),
    analysis,
  };

  await prisma.auditLog.updateMany({
    where: { action: "TELEGRAM_PRODUCT_DRAFT", entityId: existing.draftId },
    data: { details: JSON.stringify(updated) },
  });

  return updated;
}

export async function deleteProductDraft(draftId: string): Promise<void> {
  await prisma.auditLog.deleteMany({
    where: {
      action: "TELEGRAM_PRODUCT_DRAFT",
      entityId: draftId.trim().toUpperCase(),
    },
  });
}

export async function publishProductDraft(draftId: string): Promise<{
  product: any;
  mapping: any | null;
  isUpdate: boolean;
}> {
  const draft = await getProductDraft(draftId);
  if (!draft) {
    throw new Error(`Không tìm thấy bản nháp #${draftId} (có thể đã được đăng hoặc đã hủy).`);
  }

  const category = await prisma.category.upsert({
    where: { slug: draft.categorySlug },
    update: {},
    create: {
      slug: draft.categorySlug,
      name: draft.categoryName,
      description: `Danh mục ${draft.categoryName}`,
    },
  });

  const isUpdate = Boolean(draft.existingProductId);
  let finalSlug = draft.slug;
  if (!isUpdate) {
    const taken = await prisma.product.findUnique({ where: { slug: finalSlug }, select: { id: true } });
    if (taken) {
      finalSlug = `${finalSlug}-${Date.now().toString().slice(-4)}`;
    }
  }

  const productData = {
    title: draft.title,
    slug: finalSlug,
    description: draft.description,
    price: draft.price,
    originalPrice: draft.originalPrice,
    type: draft.productType,
    thumbnailUrl: draft.thumbnailUrl,
    isActive: true,
    fulfillmentType: draft.fulfillmentType,
    minQuantity: draft.minQuantity,
    maxQuantity: draft.maxQuantity,
    categoryId: category.id,
  };

  const product = isUpdate
    ? await prisma.product.update({
        where: { id: draft.existingProductId! },
        data: productData,
      })
    : await prisma.product.create({
        data: productData,
      });

  let mapping: any = null;
  if (draft.mode === "SUPPLIER" && draft.supplierId && draft.supplierProductCode) {
    const markupValue = draft.price - draft.analysis.supplierCost;
    mapping = await prisma.supplierProductMapping.upsert({
      where: { productId: product.id },
      update: {
        supplierId: draft.supplierId,
        supplierProductCode: draft.supplierProductCode,
        supplierPrice: draft.analysis.supplierCost,
        supplierStock: draft.inStock,
        markupType: MarkupType.FIXED_AMOUNT,
        markupValue,
        isAutoSync: true,
        lastSyncAt: new Date(),
        customConfig: JSON.stringify({
          supplierCost: draft.analysis.supplierCost,
          retailPrice: draft.price,
          addedVia: "TELEGRAM_ASSISTANT",
        }),
      },
      create: {
        productId: product.id,
        supplierId: draft.supplierId,
        supplierProductCode: draft.supplierProductCode,
        supplierPrice: draft.analysis.supplierCost,
        supplierStock: draft.inStock,
        markupType: MarkupType.FIXED_AMOUNT,
        markupValue,
        isAutoSync: true,
        lastSyncAt: new Date(),
        customConfig: JSON.stringify({
          supplierCost: draft.analysis.supplierCost,
          retailPrice: draft.price,
          addedVia: "TELEGRAM_ASSISTANT",
        }),
      },
      include: { supplier: { select: { code: true, name: true } } },
    });
  }

  await prisma.auditLog.create({
    data: {
      action: "TELEGRAM_PUBLISH_PRODUCT",
      entityType: "PRODUCT",
      entityId: product.id,
      details: JSON.stringify({
        draftId: draft.draftId,
        slug: product.slug,
        price: product.price,
        supplierCode: draft.supplierCode,
        supplierProductCode: draft.supplierProductCode,
      }),
      performedBy: "TELEGRAM_ADMIN",
    },
  });

  await deleteProductDraft(draft.draftId);

  return { product, mapping, isUpdate };
}
