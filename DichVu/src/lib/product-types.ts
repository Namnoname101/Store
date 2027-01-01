import { KeyRound, UserCheck, GraduationCap, Share2 } from "lucide-react";

export function formatVND(amount: number): string {
  return new Intl.NumberFormat("vi-VN").format(amount) + " đ";
}

export function getSmmUnitLabel(title?: string | null): string {
  const lower = (title || "").toLowerCase();
  if (lower.includes("mắt") || lower.includes("mat live")) {
    return "mắt";
  }
  if (lower.includes("pk battle") || lower.includes("điểm pk")) {
    return "điểm";
  }
  if (lower.includes("cảm xúc") || lower.includes("reaction")) {
    return "cảm xúc";
  }
  if (lower.includes("thành viên") || lower.includes("member")) {
    return "thành viên";
  }
  if (lower.includes("view") || lower.includes("story")) {
    if (lower.includes("tim") || lower.includes("like")) {
      return lower.includes("tim") ? "tim" : "like";
    }
    return "view";
  }
  if (lower.includes("fanpage") || (lower.includes("like") && lower.includes("follow"))) {
    return "lượt";
  }
  if (lower.includes("follow")) {
    return "follow";
  }
  if (lower.includes("tim")) {
    return "tim";
  }
  if (lower.includes("like")) {
    return "like";
  }
  return "lượt";
}

export type SmmPlatform =
  | "tiktok"
  | "facebook"
  | "instagram"
  | "telegram"
  | "youtube"
  | "shopee"
  | "other";

export function isSmmServiceTitleOrSlug(context?: {
  categorySlug?: string | null;
  title?: string | null;
  slug?: string | null;
}): boolean {
  const cat = (context?.categorySlug || "").toLowerCase();
  const title = (context?.title || "").toLowerCase();
  const slug = (context?.slug || "").toLowerCase();

  return (
    cat === "dich-vu-mxh" ||
    cat === "mxh" ||
    cat === "tiktok" ||
    cat === "facebook" ||
    cat === "instagram" ||
    cat === "shopee" ||
    slug.startsWith("tang-") ||
    slug.includes("tang-tim") ||
    slug.includes("tang-like") ||
    slug.includes("tang-follow") ||
    slug.includes("tang-view") ||
    slug.includes("tang-yeu-thich") ||
    slug.includes("tang-chia-se") ||
    slug.includes("tang-member") ||
    title.includes("tiktok") ||
    title.includes("facebook") ||
    title.includes("instagram") ||
    title.includes("shopee") ||
    title.includes("like bài viết") ||
    title.includes("tăng follower") ||
    title.includes("tăng follow") ||
    title.includes("tăng tim") ||
    title.includes("tăng like") ||
    title.includes("tăng view") ||
    title.includes("tăng lưu") ||
    title.includes("tăng chia sẻ") ||
    title.includes("tăng thành viên") ||
    title.includes("mắt live") ||
    title.includes("mắt xem live") ||
    title.includes("pk battle") ||
    title.includes("bot start") ||
    title.includes("reaction") ||
    title.includes("cảm xúc") ||
    title.includes("member telegram") ||
    title.includes("member channel")
  );
}

export function getSmmPlatform(
  title?: string | null,
  categorySlug?: string | null,
  slug?: string | null
): SmmPlatform {
  const lower = `${title || ""} ${slug || ""}`.toLowerCase();
  const catLower = (categorySlug || "").toLowerCase();
  if (lower.includes("tiktok") || lower.includes("douyin") || catLower === "tiktok") {
    return "tiktok";
  }
  if (lower.includes("facebook") || /\bfb\b/.test(lower) || catLower === "facebook") {
    return "facebook";
  }
  if (lower.includes("instagram") || catLower === "instagram") {
    return "instagram";
  }
  if (lower.includes("telegram") || catLower === "telegram") {
    return "telegram";
  }
  if (lower.includes("youtube") || catLower === "youtube") {
    return "youtube";
  }
  if (lower.includes("shopee") || catLower === "shopee") {
    return "shopee";
  }
  return "other";
}

export function getSmmLinkMeta(
  title?: string | null,
  categorySlug?: string | null
): {
  platform: SmmPlatform;
  isTikTok: boolean;
  isFacebook: boolean;
  isInstagram: boolean;
  isTelegram: boolean;
  isYoutube: boolean;
  isShopee: boolean;
  label: string;
  placeholder: string;
} {
  const lower = (title || "").toLowerCase();
  const platform = getSmmPlatform(title, categorySlug);

  const isTikTok = platform === "tiktok";
  const isFacebook = platform === "facebook";
  const isInstagram = platform === "instagram";
  const isTelegram = platform === "telegram";
  const isYoutube = platform === "youtube";
  const isShopee = platform === "shopee";

  const isGroup = lower.includes("group") || lower.includes("nhóm") || lower.includes("channel") || lower.includes("kênh");
  const isPage = lower.includes("fanpage") || lower.includes("page");
  const isLive = lower.includes("mắt") || lower.includes("livestream") || lower.includes("pk battle") || lower.includes("điểm pk");
  const isStory = lower.includes("story");
  const isComment = lower.includes("bình luận") || lower.includes("comment");
  const isBot = lower.includes("bot start");
  const isView = lower.includes("view") || lower.includes("reel") || lower.includes("video");
  const isFollower =
    lower.includes("follow") ||
    lower.includes("kênh") ||
    lower.includes("trang") ||
    lower.includes("shop") ||
    isPage;

  if (isTikTok) {
    if (isLive) {
      return {
        platform,
        isTikTok,
        isFacebook,
        isInstagram,
        isTelegram,
        isYoutube,
        isShopee,
        label: "Link phiên Livestream TikTok đang phát",
        placeholder: "https://www.tiktok.com/@username/live",
      };
    }
    if (isComment) {
      return {
        platform,
        isTikTok,
        isFacebook,
        isInstagram,
        isTelegram,
        isYoutube,
        isShopee,
        label: "Link video có bình luận cần tăng tim",
        placeholder: "https://www.tiktok.com/@username/video/...",
      };
    }
    if (isStory) {
      return {
        platform,
        isTikTok,
        isFacebook,
        isInstagram,
        isTelegram,
        isYoutube,
        isShopee,
        label: "Link Story TikTok cần tăng tim",
        placeholder: "https://www.tiktok.com/@username/video/...",
      };
    }
    return isFollower
      ? {
          platform,
          isTikTok,
          isFacebook,
          isInstagram,
          isTelegram,
          isYoutube,
          isShopee,
          label: "Link kênh TikTok nhận Follow",
          placeholder: "https://www.tiktok.com/@username",
        }
      : {
          platform,
          isTikTok,
          isFacebook,
          isInstagram,
          isTelegram,
          isYoutube,
          isShopee,
          label: "Link video TikTok cần tăng tương tác",
          placeholder: "https://www.tiktok.com/@username/video/...",
        };
  }

  if (isFacebook) {
    if (isLive) {
      return {
        platform,
        isTikTok,
        isFacebook,
        isInstagram,
        isTelegram,
        isYoutube,
        isShopee,
        label: "Link Livestream Facebook đang phát",
        placeholder: "https://www.facebook.com/username/videos/...",
      };
    }
    if (isStory) {
      return {
        platform,
        isTikTok,
        isFacebook,
        isInstagram,
        isTelegram,
        isYoutube,
        isShopee,
        label: "Link Story Facebook công khai",
        placeholder: "https://www.facebook.com/stories/...",
      };
    }
    if (isGroup) {
      return {
        platform,
        isTikTok,
        isFacebook,
        isInstagram,
        isTelegram,
        isYoutube,
        isShopee,
        label: "Link Nhóm (Group) Facebook",
        placeholder: "https://www.facebook.com/groups/...",
      };
    }
    if (isPage && lower.includes("like")) {
      return {
        platform,
        isTikTok,
        isFacebook,
        isInstagram,
        isTelegram,
        isYoutube,
        isShopee,
        label: "Link Fanpage Facebook",
        placeholder: "https://www.facebook.com/fanpage",
      };
    }
    if (isFollower) {
      return {
        platform,
        isTikTok,
        isFacebook,
        isInstagram,
        isTelegram,
        isYoutube,
        isShopee,
        label: "Link Facebook nhận Follow",
        placeholder: "https://www.facebook.com/username",
      };
    }
    if (isView) {
      return {
        platform,
        isTikTok,
        isFacebook,
        isInstagram,
        isTelegram,
        isYoutube,
        isShopee,
        label: "Link Video / Reels Facebook",
        placeholder: "https://www.facebook.com/reel/...",
      };
    }
    if (lower.includes("chia sẻ") || lower.includes("share")) {
      return {
        platform,
        isTikTok,
        isFacebook,
        isInstagram,
        isTelegram,
        isYoutube,
        isShopee,
        label: "Link bài viết / Video Facebook cần chia sẻ",
        placeholder: "https://www.facebook.com/username/posts/...",
      };
    }
    return {
      platform,
      isTikTok,
      isFacebook,
      isInstagram,
      isTelegram,
      isYoutube,
      isShopee,
      label: "Link bài viết Facebook nhận tương tác",
      placeholder: "https://www.facebook.com/username/posts/...",
    };
  }

  if (isInstagram) {
    if (isStory) {
      return {
        platform,
        isTikTok,
        isFacebook,
        isInstagram,
        isTelegram,
        isYoutube,
        isShopee,
        label: "Link trang cá nhân Instagram có Story",
        placeholder: "https://www.instagram.com/username/",
      };
    }
    if (isComment) {
      return {
        platform,
        isTikTok,
        isFacebook,
        isInstagram,
        isTelegram,
        isYoutube,
        isShopee,
        label: "Link bình luận Instagram cần tăng Like",
        placeholder: "https://www.instagram.com/p/.../c/...",
      };
    }
    if (lower.includes("follow")) {
      return {
        platform,
        isTikTok,
        isFacebook,
        isInstagram,
        isTelegram,
        isYoutube,
        isShopee,
        label: "Link trang cá nhân Instagram nhận Follow",
        placeholder: "https://www.instagram.com/username/",
      };
    }
    if (isView) {
      return {
        platform,
        isTikTok,
        isFacebook,
        isInstagram,
        isTelegram,
        isYoutube,
        isShopee,
        label: "Link Video / Reels Instagram",
        placeholder: "https://www.instagram.com/reel/...",
      };
    }
    return {
      platform,
      isTikTok,
      isFacebook,
      isInstagram,
      isTelegram,
      isYoutube,
      isShopee,
      label: "Link bài viết / Reels Instagram",
      placeholder: "https://www.instagram.com/p/...",
    };
  }

  if (isTelegram) {
    if (isBot) {
      return {
        platform,
        isTikTok,
        isFacebook,
        isInstagram,
        isTelegram,
        isYoutube,
        isShopee,
        label: "Link Bot Telegram cần tăng lượt Start",
        placeholder: "https://t.me/your_bot",
      };
    }
    if (lower.includes("member") || lower.includes("thành viên") || lower.includes("channel") || lower.includes("group")) {
      return {
        platform,
        isTikTok,
        isFacebook,
        isInstagram,
        isTelegram,
        isYoutube,
        isShopee,
        label: "Link Channel / Group Telegram công khai",
        placeholder: "https://t.me/channel_username",
      };
    }
    return {
      platform,
      isTikTok,
      isFacebook,
      isInstagram,
      isTelegram,
      isYoutube,
      isShopee,
      label: "Link bài viết Kênh Telegram",
      placeholder: "https://t.me/channel_username/123",
    };
  }

  if (isYoutube) {
    if (isLive) {
      return {
        platform,
        isTikTok,
        isFacebook,
        isInstagram,
        isTelegram,
        isYoutube,
        isShopee,
        label: "Link buổi Livestream YouTube đang phát",
        placeholder: "https://www.youtube.com/watch?v=...",
      };
    }
    return lower.includes("like")
      ? {
          platform,
          isTikTok,
          isFacebook,
          isInstagram,
          isTelegram,
          isYoutube,
          isShopee,
          label: "Link video YouTube cần tăng Like",
          placeholder: "https://www.youtube.com/watch?v=...",
        }
      : {
          platform,
          isTikTok,
          isFacebook,
          isInstagram,
          isTelegram,
          isYoutube,
          isShopee,
          label: "Link video / Shorts YouTube cần tăng View",
          placeholder: "https://www.youtube.com/watch?v=...",
        };
  }

  if (isShopee) {
    if (isLive) {
      return {
        platform,
        isTikTok,
        isFacebook,
        isInstagram,
        isTelegram,
        isYoutube,
        isShopee,
        label: "Link phiên Shopee Live cần tăng mắt",
        placeholder: "https://live.shopee.vn/share?from=live&session=...",
      };
    }
    return {
      platform,
      isTikTok,
      isFacebook,
      isInstagram,
      isTelegram,
      isYoutube,
      isShopee,
      label: "Link gian hàng Shop Shopee",
      placeholder: "https://shopee.vn/shop_username",
    };
  }

  return {
    platform,
    isTikTok,
    isFacebook,
    isInstagram,
    isTelegram,
    isYoutube,
    isShopee,
    label: "Đường link cần tăng tương tác",
    placeholder: "https://...",
  };
}

export function validateSmmTargetLink(
  link: string,
  title?: string | null,
  categorySlug?: string | null
): string | null {
  const trimmed = link.trim();
  if (!trimmed) return "Vui lòng dán đường link cần thực hiện.";
  const lower = trimmed.toLowerCase();
  if (!lower.startsWith("http://") && !lower.startsWith("https://")) {
    return "Link phải bắt đầu bằng https:// hoặc http://";
  }

  const meta = getSmmLinkMeta(title, categorySlug);
  let hostname = "";
  try {
    hostname = new URL(trimmed).hostname.toLowerCase();
  } catch {
    return "Đường link không đúng định dạng URL.";
  }
  const hasHost = (...domains: string[]) =>
    domains.some((d) => hostname === d || hostname.endsWith(`.${d}`));

  if (meta.isTikTok && !hasHost("tiktok.com")) {
    return "Vui lòng dán đúng link TikTok (https://www.tiktok.com/...).";
  }
  if (meta.isFacebook && !hasHost("facebook.com", "fb.watch", "fb.com")) {
    return "Vui lòng dán đúng link Facebook.";
  }
  if (meta.isInstagram && !hasHost("instagram.com")) {
    return "Vui lòng dán đúng link Instagram (https://www.instagram.com/...).";
  }
  if (meta.isTelegram && !hasHost("t.me", "telegram.me")) {
    return "Vui lòng dán đúng link Telegram (https://t.me/...).";
  }
  if (meta.isYoutube && !hasHost("youtube.com", "youtu.be")) {
    return "Vui lòng dán đúng link video YouTube.";
  }
  if (meta.isShopee && !hasHost("shopee.vn", "shope.ee", "shp.ee")) {
    return "Vui lòng dán đúng link Shop hoặc Shopee Live.";
  }
  return null;
}

export function getProductTypeInfo(
  type: string,
  context?: { categorySlug?: string; title?: string; slug?: string }
) {
  const title = context?.title?.toLowerCase() || "";

  if (isSmmServiceTitleOrSlug(context)) {
    return {
      label: "Dịch Vụ MXH",
      shortLabel: "Dịch vụ MXH",
      icon: Share2,
      badgeClass:
        "bg-pink-50 text-pink-700 border-pink-200 dark:bg-pink-500/10 dark:text-pink-400 dark:border-pink-500/20",
    };
  }

  if (title.includes("duolingo")) {
    return {
      label: "Gói Học Tập",
      shortLabel: "Học tập",
      icon: GraduationCap,
      badgeClass:
        "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-400 dark:border-emerald-500/20",
    };
  }

  if (
    title.includes("nâng cấp") ||
    title.includes("up pro") ||
    title.includes("chính chủ")
  ) {
    return {
      label: "Nâng Cấp Chính Chủ",
      shortLabel: "Chính chủ",
      icon: UserCheck,
      badgeClass:
        "bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-500/10 dark:text-purple-400 dark:border-purple-500/20",
    };
  }

  switch (type) {
    case "LICENSE_KEY":
      return {
        label: "Key Bản Quyền",
        shortLabel: "Key",
        icon: KeyRound,
        badgeClass:
          "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-500/10 dark:text-blue-400 dark:border-blue-500/20",
      };
    case "ACCOUNT":
      return {
        label: "Tài Khoản",
        shortLabel: "Tài khoản",
        icon: UserCheck,
        badgeClass:
          "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-500/10 dark:text-indigo-400 dark:border-indigo-500/20",
      };
    case "COURSE_LINK":
      return {
        label: "Khóa Học",
        shortLabel: "Khóa học",
        icon: GraduationCap,
        badgeClass:
          "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-500/10 dark:text-sky-400 dark:border-sky-500/20",
      };
    default:
      return {
        label: "Sản Phẩm Số",
        shortLabel: "Sản phẩm",
        icon: KeyRound,
        badgeClass:
          "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
      };
  }
}

export function getProductBadgeLabel(
  product: {
    title?: string;
    description?: string | null;
    category?: { name?: string; slug?: string } | null;
  },
  brandName?: string
): string {
  const title = (product.title || "").toLowerCase();
  const desc = (product.description || "").toLowerCase();
  const catSlug = (product.category?.slug || "").toLowerCase();
  const catName = product.category?.name || "";

  // Check if it's an API product
  const isApi =
    catSlug === "ai-api" ||
    catSlug === "ai-api-keys" ||
    title.startsWith("api ") ||
    title.includes("api ") ||
    title.includes("key api");

  if (isApi) {
    let cleanBrand = "";
    if (brandName) {
      cleanBrand = brandName.replace(/AI$/i, "").trim().toUpperCase();
    } else {
      if (title.includes("codex")) cleanBrand = "CODEX";
      else if (title.includes("claude")) cleanBrand = "CLAUDE";
      else if (title.includes("deepseek")) cleanBrand = "DEEPSEEK";
      else if (title.includes("cursor")) cleanBrand = "CURSOR";
      else if (title.includes("gemini")) cleanBrand = "GEMINI";
      else if (title.includes("grok")) cleanBrand = "GROK";
      else if (title.includes("glm") || title.includes("zhipu")) cleanBrand = "GLM";
      else if (title.includes("kimi")) cleanBrand = "KIMI";
      else cleanBrand = "AI";
    }

    const hasFastSpeed =
      title.includes("tốc độ") ||
      title.includes("nhanh") ||
      desc.includes("tốc độ") ||
      desc.includes("nhanh");

    if (hasFastSpeed) {
      return `API ${cleanBrand} • TỐC ĐỘ CAO`;
    }

    const isMax = title.includes("max") || desc.includes("max");
    if (isMax) {
      return `API ${cleanBrand} • MAX TỐC ĐỘ`;
    }

    return `API ${cleanBrand}`;
  }

  // Non-API products: clean up category name if it contains parentheses
  if (catName.includes("(")) {
    return catName.split("(")[0].trim().toUpperCase();
  }

  return catName.toUpperCase() || "DỊCH VỤ SỐ";
}

export function isCodexCreditTopupProduct(product?: {
  slug?: string | null;
  title?: string | null;
  type?: string | null;
  category?: { slug?: string | null } | null;
} | null): boolean {
  if (!product) return false;
  const slug = (product.slug || "").toLowerCase();
  const title = (product.title || "").toLowerCase();
  const type = product.type || "";
  const catSlug = (product.category?.slug || "").toLowerCase();

  // Third-party API token packages (e.g. api-codex-500m-token-30-ngay) are fixed token keys
  // fulfilled via external suppliers (SHOPHXN_API), not ModelAPI Credit topup/creation.
  if (slug.startsWith("api-codex") || slug.includes("token") || title.includes("token")) {
    return false;
  }
  if (type === "CODEX_CREDIT" || catSlug === "codex-credit" || slug.includes("codex-credit")) {
    return true;
  }
  return slug.includes("codex") || slug.includes("cdx") || title.includes("codex");
}

export function isAllowManualFulfillmentProduct(product?: {
  slug?: string;
  title?: string;
  type?: string | null;
  fulfillmentType?: string | null;
  category?: { slug?: string };
  categorySlug?: string;
}): boolean {
  if (!product) return false;
  if (isCodexCreditTopupProduct(product)) return true;
  // Dropship SKUs must track real supplier stock instead of forcing hardcoded 999 availability
  if (product.fulfillmentType === "API_DROPSHIP") {
    return false;
  }
  const slug = (product.slug || "").toLowerCase();
  const title = (product.title || "").toLowerCase();
  const cat = (product.categorySlug || product.category?.slug || "").toLowerCase();

  return (
    slug.includes("youtube") ||
    title.includes("youtube") ||
    slug.includes("up-gemini") ||
    title.includes("up pro") ||
    slug.includes("claude") ||
    slug.startsWith("cla-") ||
    title.includes("claude") ||
    slug.includes("codex") ||
    title.includes("codex") ||
    slug.includes("api") ||
    title.includes("api") ||
    cat === "ai-api"
  );
}

