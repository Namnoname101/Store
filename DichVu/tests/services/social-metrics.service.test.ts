import { describe, it, expect } from "vitest";
import { detectSocialMetricKind } from "@/services/social-metrics.service";

describe("Social Metrics Scanner — Metric Kind Detection", () => {
  it("detects post video views, likes, saves, and shares cleanly", () => {
    expect(detectSocialMetricKind("Tăng View Video TikTok (Không Tụt - Siêu Tốc)", "tang-view-tiktok-1000")).toBe("view");
    expect(detectSocialMetricKind("Tăng Tim / Like TikTok Việt Nam", "tang-tim-tiktok-1000")).toBe("like");
    expect(detectSocialMetricKind("Tăng Lưu / Yêu Thích Video TikTok", "tang-yeu-thich-tiktok-1000")).toBe("save");
    expect(detectSocialMetricKind("Tăng Chia Sẻ (Share) Video TikTok", "tang-chia-se-tiktok-1000")).toBe("share");
    expect(detectSocialMetricKind("Tăng View Video YouTube SEO", "tang-view-youtube-1000")).toBe("view");
    expect(detectSocialMetricKind("Tăng Member Telegram Cao Cấp", "tang-member-telegram-vip")).toBe("member");
  });

  it("ignores livestream eyes, comment hearts, PK battle, stories, and reactions cleanly", () => {
    expect(detectSocialMetricKind("Tăng Mắt Xem Live TikTok Việt Nam - 30 Phút", "tang-mat-live-tiktok-30p")).toBeNull();
    expect(detectSocialMetricKind("Tăng Tim Bình Luận Video TikTok", "tang-tim-binh-luan-tiktok")).toBeNull();
    expect(detectSocialMetricKind("Tăng Điểm PK Battle Live TikTok", "tang-pk-battle-tiktok")).toBeNull();
    expect(detectSocialMetricKind("Tăng Tim Story TikTok", "tang-story-tim-tiktok")).toBeNull();
    expect(detectSocialMetricKind("Thả Cảm Xúc / Reaction Lửa 🔥 Bài Viết Telegram", "tang-reaction-fire-telegram")).toBeNull();
  });
});
