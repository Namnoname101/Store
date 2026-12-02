import { getSmmPlatform, type SmmPlatform } from "@/lib/product-types";

export interface BuffPlatformConfig {
  id: Exclude<SmmPlatform, "other">;
  name: string;
  shortDesc: string;
  badgeText: string;
  accentBorder: string;
  accentBg: string;
  accentText: string;
  sidebarGroupTitle: string;
}

export const BUFF_PLATFORMS: BuffPlatformConfig[] = [
  {
    id: "tiktok",
    name: "TikTok",
    shortDesc: "Tim • Follow • View • Live • PK • Story",
    badgeText: "Hot",
    accentBorder: "border-cyan-500/40",
    accentBg: "bg-cyan-500/10",
    accentText: "text-cyan-600 dark:text-cyan-400",
    sidebarGroupTitle: "TikTok Buff",
  },
  {
    id: "facebook",
    name: "Facebook",
    shortDesc: "Like • Cảm xúc • Follow • Story • Live",
    badgeText: "Đa server",
    accentBorder: "border-blue-500/40",
    accentBg: "bg-blue-500/10",
    accentText: "text-blue-600 dark:text-blue-400",
    sidebarGroupTitle: "Facebook Buff",
  },
  {
    id: "instagram",
    name: "Instagram",
    shortDesc: "Follow • Like • Reels • Story • Share",
    badgeText: "Auto",
    accentBorder: "border-pink-500/40",
    accentBg: "bg-pink-500/10",
    accentText: "text-pink-600 dark:text-pink-400",
    sidebarGroupTitle: "Instagram Buff",
  },
  {
    id: "telegram",
    name: "Telegram",
    shortDesc: "Member • View • Reaction • Share • Bot",
    badgeText: "BH 30D",
    accentBorder: "border-sky-500/40",
    accentBg: "bg-sky-500/10",
    accentText: "text-sky-600 dark:text-sky-400",
    sidebarGroupTitle: "Telegram Buff",
  },
  {
    id: "youtube",
    name: "YouTube",
    shortDesc: "View SEO • Like Video • Mắt Live",
    badgeText: "SEO & Live",
    accentBorder: "border-red-500/40",
    accentBg: "bg-red-500/10",
    accentText: "text-red-600 dark:text-red-400",
    sidebarGroupTitle: "YouTube Buff",
  },
  {
    id: "shopee",
    name: "Shopee",
    shortDesc: "Follow Shop • Mắt Shopee Live",
    badgeText: "Live & Shop",
    accentBorder: "border-orange-500/40",
    accentBg: "bg-orange-500/10",
    accentText: "text-orange-600 dark:text-orange-400",
    sidebarGroupTitle: "Shopee Buff",
  },
];

export type BuffServiceTypeKey =
  | "tim"
  | "like"
  | "follow"
  | "view"
  | "live"
  | "live_interact"
  | "story"
  | "reaction"
  | "comment"
  | "share"
  | "save"
  | "page"
  | "group"
  | "member"
  | "pk"
  | "bot"
  | "other";

export interface BuffServiceTypeMeta {
  key: BuffServiceTypeKey;
  label: string;
}

export function getBuffServiceType(title?: string | null, slug?: string | null): BuffServiceTypeMeta {
  const lower = `${title || ""} ${slug || ""}`.toLowerCase();

  if (lower.includes("pk battle") || lower.includes("điểm pk") || lower.includes("tang-pk-")) {
    return { key: "pk", label: "Điểm Đấu PK" };
  }
  if (lower.includes("bot start") || lower.includes("tang-bot-")) {
    return { key: "bot", label: "Bot Start" };
  }
  if (lower.includes("mắt") || lower.includes("mat-live") || lower.includes("tang-mat-")) {
    return { key: "live", label: "Mắt Livestream" };
  }
  if (lower.includes("livestream") && (lower.includes("tim") || lower.includes("share"))) {
    return { key: "live_interact", label: "Tim / Share Live" };
  }
  if (lower.includes("story") || lower.includes("tang-story-")) {
    return { key: "story", label: "Story (View & Tim)" };
  }
  if (lower.includes("bình luận") || lower.includes("comment") || lower.includes("binh-luan")) {
    return { key: "comment", label: "Tim / Like Bình luận" };
  }
  if (lower.includes("fanpage") || lower.includes("tang-like-page")) {
    return { key: "page", label: "Like + Follow Page" };
  }
  if (lower.includes("group") || lower.includes("nhóm")) {
    return { key: "group", label: "Member Group" };
  }
  if (lower.includes("member") || lower.includes("thành viên")) {
    return { key: "member", label: "Tăng Member" };
  }
  if (lower.includes("cảm xúc") || lower.includes("reaction") || lower.includes("cam-xuc")) {
    return { key: "reaction", label: "Thả Cảm Xúc" };
  }
  if (lower.includes("lưu") || lower.includes("yêu thích") || lower.includes("yeu-thich")) {
    return { key: "save", label: "Lưu / Yêu thích" };
  }
  if (lower.includes("chia sẻ") || lower.includes("share") || lower.includes("chia-se")) {
    return { key: "share", label: "Chia sẻ (Share)" };
  }
  if (lower.includes("tim") || lower.includes("tang-tim")) {
    return { key: "tim", label: "Tăng Tim" };
  }
  if (lower.includes("follow") || lower.includes("theo dõi")) {
    return { key: "follow", label: "Tăng Follow" };
  }
  if (lower.includes("view") || lower.includes("lượt xem")) {
    return { key: "view", label: "Tăng View" };
  }
  if (lower.includes("like")) {
    return { key: "like", label: "Tăng Like" };
  }
  return { key: "other", label: "Tương tác khác" };
}

export function extractBuffServerBadges(title?: string | null): string[] {
  const lower = (title || "").toLowerCase();
  const badges: string[] = [];

  if (lower.includes("việt nam") || lower.includes("việt +")) {
    badges.push("Việt Nam");
  } else if (
    lower.includes("quốc tế") ||
    lower.includes("ngoại") ||
    /(?:^|\s)tây(?=\s|$|[·,()])/.test(lower)
  ) {
    badges.push("Quốc Tế");
  }

  if (
    !lower.includes("lên liền") &&
    !lower.includes("2–4 phút") &&
    !lower.includes("2-4 phút") &&
    !/\d\s*[–-]\s*\d+\s*phút/.test(lower)
  ) {
    const durMatch = (title || "").match(/(\d+\s*(?:Phút|Giờ|Tiếng))/i);
    if (durMatch) {
      badges.push(durMatch[1]);
    }
  }

  if (lower.includes("không bảo hành") || lower.includes("không bh") || lower.includes("kbh")) {
    badges.push("Không BH");
  } else if (lower.includes("trọn đời")) {
    badges.push("BH Trọn Đời");
  } else if (lower.includes("60 ngày")) {
    badges.push("BH 60 Ngày");
  } else if (lower.includes("30 ngày")) {
    badges.push("BH 30 Ngày");
  } else if (lower.includes("bảo hành") || lower.includes("refill")) {
    badges.push("Auto Refill");
  }

  if (lower.includes("lên liền")) {
    badges.push("Lên liền ~1 phút");
  } else if (lower.includes("siêu tốc") || lower.includes("tức thì")) {
    badges.push("Tốc độ cao");
  }
  if (lower.includes("bù dư") || lower.includes("chạy dư")) {
    badges.push("Chạy dư +20%");
  }
  if (lower.includes("không tụt") || lower.includes("non-drop")) {
    badges.push("Không tụt");
  } else if (lower.includes("hiếm tụt") || lower.includes("ít tụt")) {
    badges.push("Hiếm tụt");
  }
  const dailySpeedMatch = (title || "").match(/(\d+\s*K\/Ngày)/i);
  if (dailySpeedMatch) {
    badges.push(dailySpeedMatch[1].replace(/\s+/g, "").replace(/k\/ngày/i, "K/Ngày"));
  }
  if (lower.includes("2–4 phút") || lower.includes("2-4 phút")) {
    badges.push("2–4 phút");
  }
  if (lower.includes("avatar đẹp") || lower.includes("profile đẹp")) {
    badges.push("Avatar đẹp");
  }
  if (lower.includes("tiết kiệm") || lower.includes("siêu rẻ") || lower.includes("giá rẻ")) {
    badges.push("Giá rẻ");
  }
  if (lower.includes("người thật") || lower.includes("hiện người")) {
    badges.push("Người thật");
  }

  if (badges.length === 0) {
    badges.push("Ổn định");
  }
  return badges.slice(0, 3);
}

export function getBuffPlatformForProduct(product: {
  title?: string | null;
  slug?: string | null;
  category?: { slug?: string | null } | null;
}): SmmPlatform {
  return getSmmPlatform(product.title, product.category?.slug, product.slug);
}

export function parseBuffDescriptionLines(description?: string | null): string[] {
  if (!description) return [];
  return description
    .split("\n")
    .map((line) => line.replace(/^[•\-*]\s*/, "").trim())
    .filter(Boolean);
}
