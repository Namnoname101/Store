import { describe, it, expect } from "vitest";
import {
  buildSlotInviteNote,
  isSlotEmailInviteProduct,
  extractInviteEmailFromNote,
} from "@/lib/slot-invite";
import { isAccountUpgradeProduct } from "@/lib/account-upgrade";
import { resolveProductInstruction } from "@/lib/product-guides";
import {
  isDisallowedShortTermApiPackage,
  isApiProduct,
  resolveProductThumbnail,
  extractVariantLabel,
} from "@/lib/catalog-grouping";
import { matchProductBrand } from "@/lib/brand-matching";
import { CanbosoAdapter } from "@/services/suppliers/adapters/canboso.adapter";
import { DbotAdapter } from "@/services/suppliers/adapters/dbot.adapter";

describe("Slot Email Invite & Batch 1 Guide Regression Tests", () => {
  it("correctly identifies Canboso & Gemini email-invite slot products without matching multi-slot admin or password-upgrade products", () => {
    expect(
      isSlotEmailInviteProduct({
        slug: "gemini-pro-5tb-1-nam-slot-chinh-chu",
        title: "Slot Gemini Pro & Google One 5TB Hạn 1 Năm (Nâng Mail Chính Chủ) - BH 3 Tháng",
      })
    ).toBe(true);
    expect(
      isAccountUpgradeProduct({
        slug: "gemini-pro-5tb-1-nam-slot-chinh-chu",
        title: "Slot Gemini Pro & Google One 5TB Hạn 1 Năm (Nâng Mail Chính Chủ) - BH 3 Tháng",
      })
    ).toBe(false);
    expect(
      isSlotEmailInviteProduct({
        slug: "tai-khoan-gemini-pro-argon-4-chu-family-3-thang",
        title: "Tài Khoản Gemini Pro 5TB, Argon 4 (Chủ Family Mời 5 Gmail) 3 Tháng - BH 1 Tuần",
      })
    ).toBe(false);
    expect(
      isSlotEmailInviteProduct({
        slug: "up-gemini-pro-5tb-12-thang-chinh-chu-kbh",
        title: "Nâng Cấp Gemini Pro & Google One 5TB 12 Tháng Chính Chủ (Gói KBH)",
      })
    ).toBe(false);
    expect(
      isSlotEmailInviteProduct({
        slug: "canva-pro-12-thang-slot",
        title: "Slot Canva Pro 12 Tháng Chính Chủ - BHF",
      })
    ).toBe(true);
    expect(
      isSlotEmailInviteProduct({
        slug: "adobe-all-apps-slot-1-thang",
        title: "Slot Adobe All Apps 1 Tháng Chính Chủ - BHF",
      })
    ).toBe(true);
    expect(
      isSlotEmailInviteProduct({
        slug: "slot-icloud-2tb-3-thang-bhf",
        title: "Slot iCloud+ 2TB Chính Chủ 3 Tháng (Family Sharing · BHF)",
      })
    ).toBe(true);

    expect(
      isSlotEmailInviteProduct({
        slug: "canva-pro-admin-100-slots-1-thang",
        title: "Tài Khoản Canva Pro Admin Business (100 Slots)",
      })
    ).toBe(false);
    expect(
      isSlotEmailInviteProduct({
        slug: "adobe-full-apps-1-thang",
        title: "Tài Khoản Adobe Full Apps 1 Tháng (Giao Ngay)",
      })
    ).toBe(false);
  });

  it("extracts customer email cleanly from invite notes (including combined cart notes) and falls back safely", () => {
    expect(
      extractInviteEmailFromNote(buildSlotInviteNote("buyer@gmail.com"), "acct@example.com")
    ).toBe("buyer@gmail.com");
    expect(
      extractInviteEmailFromNote(
        "Ghi chú: contact@other.com | SLOT_EMAIL_INVITE\ntarget-upgrade@gmail.com",
        "acct@example.com"
      )
    ).toBe("target-upgrade@gmail.com");
    expect(
      extractInviteEmailFromNote("YOUTUBE_FAMILY_INVITE\nytuser@gmail.com", "acct@example.com")
    ).toBe("ytuser@gmail.com");
    expect(extractInviteEmailFromNote("plainuser@domain.com", null)).toBe(
      "plainuser@domain.com"
    );
    expect(extractInviteEmailFromNote("acct@mail.com|pass123|2FAKEY", "fallback@gmail.com")).toBe(
      "fallback@gmail.com"
    );
  });

  it("never confuses wink slugs with windows keyword guides", () => {
    const winkFallback = resolveProductInstruction({
      slug: "wink-vip-plus-unknown",
      title: "Wink VIP+ Gói Mới",
    });
    expect(winkFallback.title.toLowerCase()).not.toContain("windows");

    const winGuide = resolveProductInstruction({
      slug: "key-windows-10-11-pro",
      title: "Key Windows 10 / 11 Pro Bản Quyền Retail Vĩnh Viễn",
    });
    expect(winGuide.title).toContain("Windows 10 / 11 Pro");

    const capcut6M = resolveProductInstruction({
      slug: "capcut-pro-6-thang",
      title: "Tài khoản CapCut Pro 6 Tháng",
    });
    expect(capcut6M.title).toContain("6 Tháng");

    expect(
      isDisallowedShortTermApiPackage({
        slug: "key-windows-10-11-pro",
        title: "Key Windows 10 / 11 Pro Bản Quyền Retail Vĩnh Viễn",
        description: "Bảo hành kích hoạt thành công trong 7 ngày đầu",
        category: { slug: "software" },
      })
    ).toBe(false);
  });

  it("handles Batch 2 brand matching, thumbnails, API classification, short-term filter, and guides without collisions", () => {
    // 1. Higgsfield never collides with Instagram regex or default SVG
    expect(
      matchProductBrand(
        { title: "Tài Khoản Higgsfield AI Genjutsu Video 1 Tháng", slug: "higgsfield-genjutsu-1-thang" },
        "higgsfield"
      )
    ).toBe(true);
    expect(
      matchProductBrand(
        { title: "Tài Khoản Higgsfield AI Genjutsu Video 1 Tháng", slug: "higgsfield-genjutsu-1-thang" },
        "instagram"
      )
    ).toBe(false);
    expect(
      resolveProductThumbnail(
        "Tài Khoản Higgsfield AI Genjutsu Video 1 Tháng",
        "higgsfield-genjutsu-1-thang",
        null,
        "ai-tool"
      )
    ).toBe("/images/brands/higgsfield.svg");

    // 2. Voice credit packs stay non-API in ai-tool while DeepSeek/Grok stay API in ai-api
    expect(
      isApiProduct({
        title: "Code ElevenLabs Redeem 100K Credit (GenVoice.pro)",
        slug: "elevenlabs-redeem-100k-credit",
        description: "Hỗ trợ ElevenLabs, MiniMax, không giới hạn ngày hết hạn",
        category: { slug: "ai-tool" },
      })
    ).toBe(false);
    expect(
      isApiProduct({
        title: "Code MiniMax Redeem 100K Credit (GenVoice.pro)",
        slug: "minimax-redeem-100k-credit",
        description: "Hỗ trợ MiniMax Speech và ElevenLabs credit",
        category: { slug: "ai-tool" },
      })
    ).toBe(false);
    expect(
      isApiProduct({
        title: "API DeepSeek Credit $10 (1 Tháng - BHF)",
        slug: "api-deepseek-10-1-thang-bhf",
        description: "$1 ~ 1-2M token DeepSeek V4.1 Flash",
        category: { slug: "ai-api" },
      })
    ).toBe(true);
    expect(
      isApiProduct({
        title: "API Grok xAI Credit $50 (1 Tháng - BHF)",
        slug: "api-grok-50-1-thang-bhf",
        description: "grok-4.3, grok-4.7, endpoint vibi.top",
        category: { slug: "ai-api" },
      })
    ).toBe(true);

    // 3. Variant extraction preserves $10/$100/$50/$100 from title before "$1" in description
    expect(extractVariantLabel("API DeepSeek Credit $10 (1 Tháng - BHF)", "Ước tính $1 ~ 1-2M token")).toBe("$10");
    expect(extractVariantLabel("API DeepSeek Credit $100 (1 Tháng - BHF)", "Ước tính $1 ~ 1-2M token")).toBe("$100");
    expect(extractVariantLabel("API Grok xAI Credit $50 (1 Tháng - BHF)", "$50 credit 1 tháng")).toBe("$50");
    expect(extractVariantLabel("API Grok xAI Credit $100 (1 Tháng - BHF)", "$100 credit 1 tháng")).toBe("$100");

    // 4. Zoom Pro 28 ngày and all Batch 2 slugs bypass disallowed short-term filter
    const batch2Candidates = [
      { slug: "elevenlabs-redeem-100k-credit", title: "Code ElevenLabs Redeem 100K Credit", description: "GenVoice.pro", cat: "ai-tool" },
      { slug: "elevenlabs-redeem-131k-credit", title: "Code ElevenLabs Redeem 131K Credit", description: "vibi.pro", cat: "ai-tool" },
      { slug: "elevenlabs-redeem-300k-credit", title: "Code ElevenLabs Redeem 300K Credit", description: "vibi.pro", cat: "ai-tool" },
      { slug: "elevenlabs-redeem-1m-credit", title: "Code ElevenLabs Redeem 1M Credit", description: "vibi.pro", cat: "ai-tool" },
      { slug: "minimax-redeem-100k-credit", title: "Code MiniMax Redeem 100K Credit", description: "GenVoice.pro", cat: "ai-tool" },
      { slug: "higgsfield-genjutsu-1-thang", title: "Tài Khoản Higgsfield AI Genjutsu 1 Tháng", description: "BH 24h", cat: "ai-tool" },
      { slug: "zoom-pro-28-ngay-bhf", title: "Tài Khoản Zoom Pro 28 Ngày (100 Thành Viên - BHF)", description: "BHF 28 ngày", cat: "hoc-tap-phan-mem" },
      { slug: "ilovepdf-premium-1-nam", title: "Tài Khoản iLovePDF Premium 1 Năm", description: "PDF Tools", cat: "hoc-tap-phan-mem" },
      { slug: "grammarly-ai-pro-1-thang-bhf", title: "Tài Khoản Grammarly AI Pro 1 Tháng (BHF)", description: "Grammarly AI", cat: "hoc-tap-phan-mem" },
      { slug: "api-deepseek-10-1-thang-bhf", title: "API DeepSeek Credit $10 (1 Tháng - BHF)", description: "vibi.top", cat: "ai-api" },
      { slug: "api-deepseek-100-1-thang-bhf", title: "API DeepSeek Credit $100 (1 Tháng - BHF)", description: "vibi.top", cat: "ai-api" },
      { slug: "api-grok-50-1-thang-bhf", title: "API Grok xAI Credit $50 (1 Tháng - BHF)", description: "vibi.top", cat: "ai-api" },
      { slug: "api-grok-100-1-thang-bhf", title: "API Grok xAI Credit $100 (1 Tháng - BHF)", description: "vibi.top", cat: "ai-api" },
    ];
    for (const item of batch2Candidates) {
      expect(
        isDisallowedShortTermApiPackage({
          slug: item.slug,
          title: item.title,
          description: item.description,
          category: { slug: item.cat },
        })
      ).toBe(false);
    }

    // 5. Dedicated guides resolve cleanly even on fallback keywords containing "bhf"
    expect(resolveProductInstruction({ slug: "zoom-pro-bhf-variant", title: "Zoom Pro 28 Ngày BHF" }).title).toContain("Zoom Pro");
    expect(resolveProductInstruction({ slug: "grammarly-bhf-variant", title: "Grammarly AI Pro BHF" }).title).toContain("Grammarly");
    expect(resolveProductInstruction({ slug: "deepseek-api-bhf-variant", title: "API DeepSeek $10 BHF" }).title).toContain("DeepSeek");
    expect(resolveProductInstruction({ slug: "grok-api-bhf-variant", title: "API Grok $50 BHF" }).title).toContain("Grok");
    expect(resolveProductInstruction({ slug: "grok-premium-cursor-ai", title: "Combo Grok Premium" }).title).toContain("Grok Premium");
    expect(resolveProductInstruction({ slug: "elevenlabs-redeem-custom", title: "ElevenLabs 100K Credit" }).title).toContain("GenVoice");
    expect(resolveProductInstruction({ slug: "minimax-redeem-custom", title: "MiniMax 100K Credit" }).title).toContain("MiniMax");
    expect(resolveProductInstruction({ slug: "higgsfield-genjutsu-1-thang", title: "Higgsfield Genjutsu" }).title).toContain("Higgsfield");
    expect(resolveProductInstruction({ slug: "ilovepdf-premium-1-nam", title: "iLovePDF Premium" }).title).toContain("iLovePDF");
  });

  it("validates Batch 3 curated delivery flows, Autodesk/Canva Edu email slots, Canboso Idempotency-Key, and all 9 dedicated guides", () => {
    // 1. Autodesk & Canva Edu require customer email on checkout; instant-delivery items do not
    expect(isSlotEmailInviteProduct({ slug: "autodesk-1-app-3-nam", title: "Bản Quyền Autodesk 3 Năm Chính Chủ" })).toBe(true);
    expect(isSlotEmailInviteProduct({ slug: "canva-pro-edu-1-nam-slot", title: "Slot Canva Pro Edu 1 Năm Chính Chủ" })).toBe(true);
    expect(isSlotEmailInviteProduct({ slug: "spotify-premium-3-thang-bhf", title: "Tài Khoản Spotify Premium 3 Tháng Cấp Sẵn" })).toBe(false);
    expect(isSlotEmailInviteProduct({ slug: "coursera-premium-12-thang", title: "Tài Khoản Coursera Premium 12 Tháng" })).toBe(false);

    // 2. Canboso generates deterministic 36-char UUID Idempotency-Key (required 8-128 chars by Canboso v2 API)
    const canboso = new CanbosoAdapter();
    const k1 = canboso.generateIdempotencyKey("ORD999111_1234_1");
    const k2 = canboso.generateIdempotencyKey("ORD999111_1234_1");
    expect(k1).toBe(k2);
    expect(k1.length).toBeGreaterThanOrEqual(8);
    expect(k1.length).toBeLessThanOrEqual(128);

    // 3. Dedicated guides resolve accurately for all 9 Batch 3 products & never misroute BHF products to ChatGPT
    expect(resolveProductInstruction({ slug: "spotify-premium-3-thang-bhf", title: "Spotify Premium 3 Tháng BHF" }).title).toContain("Spotify Premium 3 Tháng");
    expect(resolveProductInstruction({ slug: "spotify-premium-3-thang-link", title: "Link Spotify 3 Tháng" }).title).toContain("VPN Mexico");
    expect(resolveProductInstruction({ slug: "grok-plus-1-thang", title: "Grok Plus 1 Tháng" }).title).toContain("Grok Plus");
    expect(resolveProductInstruction({ slug: "gemini-pro-3-thang-chinh-chu", title: "Gemini Pro 3 Tháng" }).docsUrl).toContain("serviceactivation.in");
    expect(resolveProductInstruction({ slug: "canva-pro-edu-1-nam-slot", title: "Slot Canva Pro Edu 1 Năm BHF" }).title).toContain("Canva Pro Edu");
    expect(resolveProductInstruction({ slug: "linkedin-premium-career-3-thang", title: "LinkedIn Career 3 Tháng" }).title).toContain("LinkedIn");
    expect(resolveProductInstruction({ slug: "autodesk-1-app-3-nam", title: "Autodesk 3 Năm" }).docsUrl).toContain("manage.autodesk.com");
    expect(resolveProductInstruction({ slug: "coursera-premium-12-thang", title: "Coursera Premium 12 Tháng" }).title).toContain("Coursera");
    expect(resolveProductInstruction({ slug: "zoom-pro-14-ngay-bhf", title: "Zoom Pro 14 Ngày BHF" }).title).toContain("Zoom Pro 14 Ngày");
    expect(resolveProductInstruction({ slug: "unknown-product-bhf", title: "Gói Khác Bảo Hành Full", type: "ACCOUNT" }).title).not.toContain("ChatGPT");

    // 4. DbotAdapter extracts full Netflix credential from delivered_data (preserving PIN/login mode + verify tool, stripping warehouse index & instruction prose) and rejects pending_manual
    const dbot = new DbotAdapter();
    expect(
      dbot.extractRealAccounts({
        status: "processing",
        accounts: [{ email: "pending_manual", password: "", note: "" }],
        delivered_data: "pending_manual",
      })
    ).toEqual([]);

    const nfExtracted = dbot.extractRealAccounts({
      status: "paid",
      accounts: [
        { email: "13/ user@gnote.icu ", password: " 324879 ", note: " slot 1" },
        { email: "ĐỌC KỸ HƯỚNG DẪN ĐĂNG NHẬP...", password: "", note: "" },
        { email: "Bước 1: Nhấn Sign in (Đăng nhập).", password: "", note: "" },
      ],
      delivered_data:
        "13/ user@gnote.icu | 324879 | slot 1|pin 7410|login pass\n\nĐỌC KỸ HƯỚNG DẪN ĐĂNG NHẬP\nTool verify: https://tools.hellosir.site/\nBước 1: Nhấn Sign in (Đăng nhập).",
    });
    expect(nfExtracted).toEqual([
      "user@gnote.icu|324879|slot 1 | pin 7410 | login pass | Tool lấy mã: https://tools.hellosir.site/",
    ]);
  });

  it("validates ChatGPT 6-tier lineup email-slot detection and dedicated guides", () => {
    // Business individual slots MUST require customer email; Plus & Admin 5-Slot accounts must NOT
    expect(isSlotEmailInviteProduct({ slug: "slot-chatgpt-business-1-thang", title: "Slot ChatGPT Business X2 Quota Chính Chủ 1 Tháng (Bảo Hành Full 30 Ngày)" })).toBe(true);
    expect(isSlotEmailInviteProduct({ slug: "slot-chatgpt-business-1-thang-bh24h", title: "Slot ChatGPT Business X2 Quota Chính Chủ 1 Tháng (Tiết Kiệm - BH 24H)" })).toBe(true);
    expect(isSlotEmailInviteProduct({ slug: "chatgpt-business-admin-5-slot-1-thang", title: "Tài Khoản Admin ChatGPT Business 5 Slot X2 Quota 1 Tháng (BH 24H)" })).toBe(false);
    expect(isSlotEmailInviteProduct({ slug: "chatgpt-plus-1-thang", title: "Tài Khoản ChatGPT Plus 1 Tháng Riêng Tư (Tiết Kiệm - BH 24H)" })).toBe(false);
    expect(isSlotEmailInviteProduct({ slug: "chatgpt-plus-1-thang-bh7d", title: "Tài Khoản ChatGPT Plus 1 Tháng Riêng Tư (Bảo Hành 7 Ngày)" })).toBe(false);
    expect(isSlotEmailInviteProduct({ slug: "chatgpt-plus-1-thang-bhf", title: "Tài Khoản ChatGPT Plus Apple Pay 1 Tháng Riêng Tư (Bảo Hành Full 30 Ngày)" })).toBe(false);

    // Dedicated guides resolve accurately for every ChatGPT tier
    expect(resolveProductInstruction({ slug: "slot-chatgpt-business-1-thang", title: "Slot ChatGPT Business BHF" }).title).toContain("Chính Chủ (BHF 30 Ngày)");
    expect(resolveProductInstruction({ slug: "slot-chatgpt-business-1-thang-bh24h", title: "Slot ChatGPT Business BH 24H" }).title).toContain("Chính Chủ (Tiết Kiệm - BH 24H)");
    expect(resolveProductInstruction({ slug: "chatgpt-business-admin-5-slot-1-thang", title: "Admin ChatGPT Business 5 Slot" }).title).toContain("Admin ChatGPT Business 5 Slot");
    expect(resolveProductInstruction({ slug: "chatgpt-plus-1-thang-bh7d", title: "ChatGPT Plus BH 7 Ngày" }).title).toContain("Bảo Hành 7 Ngày");
    expect(resolveProductInstruction({ slug: "chatgpt-plus-1-thang-bhf", title: "ChatGPT Plus Apple Pay BHF" }).title).toContain("Bảo Hành Full 30 Ngày");
    expect(resolveProductInstruction({ slug: "chatgpt-plus-1-thang", title: "ChatGPT Plus BH 24H" }).title).toContain("BH 24H");
  });
});
