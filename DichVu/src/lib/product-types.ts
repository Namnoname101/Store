import { KeyRound, UserCheck, GraduationCap, Share2 } from "lucide-react";

export function formatVND(amount: number): string {
  return new Intl.NumberFormat("vi-VN").format(amount) + " đ";
}

export function getSmmUnitLabel(title?: string | null): string {
  const lower = (title || "").toLowerCase();
  if (lower.includes("thành viên") || lower.includes("member")) {
    return "thành viên";
  }
  if (lower.includes("view")) {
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

export function getSmmLinkMeta(
  title?: string | null,
  categorySlug?: string | null
): {
  isTikTok: boolean;
  isFacebook: boolean;
  label: string;
  placeholder: string;
} {
  const lower = (title || "").toLowerCase();
  const catLower = (categorySlug || "").toLowerCase();

  const isTikTok = lower.includes("tiktok") || catLower === "tiktok";
  const isFacebook = lower.includes("facebook") || catLower === "facebook";
  const isGroup = lower.includes("group") || lower.includes("nhóm");
  const isPage = lower.includes("fanpage") || lower.includes("page");
  const isView = lower.includes("view") || lower.includes("reel") || lower.includes("video");
  const isFollower =
    lower.includes("follow") ||
    lower.includes("kênh") ||
    lower.includes("trang") ||
    isPage;

  if (isTikTok) {
    return isFollower
      ? {
          isTikTok,
          isFacebook,
          label: "Link kênh TikTok nhận Follow",
          placeholder: "https://www.tiktok.com/@username",
        }
      : {
          isTikTok,
          isFacebook,
          label: "Link video TikTok cần tăng tương tác",
          placeholder: "https://www.tiktok.com/@username/video/...",
        };
  }

  if (isFacebook) {
    if (isGroup) {
      return {
        isTikTok,
        isFacebook,
        label: "Link Nhóm (Group) Facebook",
        placeholder: "https://www.facebook.com/groups/...",
      };
    }
    if (isPage && lower.includes("like")) {
      return {
        isTikTok,
        isFacebook,
        label: "Link Fanpage Facebook",
        placeholder: "https://www.facebook.com/fanpage",
      };
    }
    if (isFollower) {
      return {
        isTikTok,
        isFacebook,
        label: "Link Facebook nhận Follow",
        placeholder: "https://www.facebook.com/username",
      };
    }
    if (isView) {
      return {
        isTikTok,
        isFacebook,
        label: "Link Video / Reels Facebook",
        placeholder: "https://www.facebook.com/reel/...",
      };
    }
    return {
      isTikTok,
      isFacebook,
      label: "Link bài viết Facebook nhận Like",
      placeholder: "https://www.facebook.com/username/posts/...",
    };
  }

  return {
    isTikTok,
    isFacebook,
    label: "Đường link cần tăng tương tác",
    placeholder: "https://...",
  };
}

export function isSmmServiceTitleOrSlug(context?: {
  categorySlug?: string | null;
  title?: string | null;
  slug?: string | null;
}): boolean {
  const cat = (context?.categorySlug || "").toLowerCase();
  const title = (context?.title || "").toLowerCase();
  const slug = (context?.slug || "").toLowerCase();

  if (
    cat === "dich-vu-mxh" ||
    cat === "mxh" ||
    cat === "mang-xa-hoi" ||
    cat === "tiktok" ||
    cat === "facebook"
  ) {
    return true;
  }

  if (slug.startsWith("tang-") || slug.includes("cam-xuc")) {
    return true;
  }

  return (
    title.includes("tiktok") ||
    title.includes("douyin") ||
    title.includes("facebook") ||
    title.includes("like bài viết") ||
    title.includes("like video") ||
    title.includes("tăng like") ||
    title.includes("cảm xúc") ||
    title.includes("reaction") ||
    title.includes("tăng follower") ||
    title.includes("tăng follow") ||
    title.includes("tăng member") ||
    title.includes("tăng thành viên") ||
    title.includes("tăng tim") ||
    title.includes("thả tim") ||
    title.includes("tăng view") ||
    title.includes("tăng mắt") ||
    title.includes("tăng chia sẻ") ||
    title.includes("tăng share") ||
    title.includes("pk battle") ||
    title.includes("bot start")
  );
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

export function isAllowManualFulfillmentProduct(product?: {
  slug?: string;
  title?: string;
  category?: { slug?: string };
  categorySlug?: string;
}): boolean {
  if (!product) return false;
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

