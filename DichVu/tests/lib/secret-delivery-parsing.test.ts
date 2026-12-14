import { describe, it, expect } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import SecretDisplay, { parseSecretItem } from "@/components/SecretDisplay";
import { resolveProductInstruction } from "@/lib/product-guides";
import {
  extractDeliveredSecret,
  normalizeDeliveredItemStrings,
} from "@/services/suppliers/secret-parser";
import { sanitizeDeliveredKeys } from "@/services/suppliers/adapters/taphoammo.adapter";

describe("Customer Delivery Credential Parsing & Supplier Normalization", () => {
  it("unwraps XoaiNon delivered_accounts JSON and separates Canva login, mailbox password, OAuth OTP token, and recovery email", () => {
    const rawJson = JSON.stringify({
      delivered_accounts: [
        {
          item_id: "1",
          account:
            "Email: jazlyntnsmiracle@outlook.com  password: canvapro@  Full Mail: jazlyntnsmiracle@outlook.com|Pk2PlKekcg|M.C560_SN1.0.U.MsaArtifacts.-Csu1a!Fhe5T!1mmH20h8PY3ME6*k8!yiQsCn43JIY3k13GoJRxdA|9e5f94bc-e8a4-4e73-b8be-63364c29d753|jazlyntnsmiracleyna@fviainboxes.com",
        },
      ],
    });

    const normalized = normalizeDeliveredItemStrings(rawJson);
    expect(normalized).toEqual([
      "jazlyntnsmiracle@outlook.com|canvapro@|Full Mail: jazlyntnsmiracle@outlook.com|Pk2PlKekcg|M.C560_SN1.0.U.MsaArtifacts.-Csu1a!Fhe5T!1mmH20h8PY3ME6*k8!yiQsCn43JIY3k13GoJRxdA|9e5f94bc-e8a4-4e73-b8be-63364c29d753|jazlyntnsmiracleyna@fviainboxes.com",
    ]);

    for (const input of [rawJson, normalized[0]]) {
      const parsed = parseSecretItem(input);
      expect(parsed.isAccount).toBe(true);
      expect(parsed.username).toBe("jazlyntnsmiracle@outlook.com");
      expect(parsed.password).toBe("canvapro@");
      expect(parsed.mailPassword).toBe("Pk2PlKekcg");
      expect(parsed.fullMailToken).toBe(
        "jazlyntnsmiracle@outlook.com|Pk2PlKekcg|M.C560_SN1.0.U.MsaArtifacts.-Csu1a!Fhe5T!1mmH20h8PY3ME6*k8!yiQsCn43JIY3k13GoJRxdA|9e5f94bc-e8a4-4e73-b8be-63364c29d753"
      );
      expect(parsed.recoveryEmail).toBe("jazlyntnsmiracleyna@fviainboxes.com");
    }
  });

  it("parses unlabeled email + labeled password (e.g. Office 365 `email password: xxx`) without mistaking `password:` as password", () => {
    const raw = "ji45490@mic-365.com password: H^367511645584ox";

    expect(normalizeDeliveredItemStrings(raw)).toEqual(["ji45490@mic-365.com|H^367511645584ox"]);
    expect(sanitizeDeliveredKeys(raw)).toEqual(["ji45490@mic-365.com|H^367511645584ox"]);

    const extracted = extractDeliveredSecret(raw);
    expect(extracted.type).toBe("credentials");
    expect(extracted.deliveredKeys).toEqual(["ji45490@mic-365.com|H^367511645584ox"]);

    const parsed = parseSecretItem(raw);
    expect(parsed.isAccount).toBe(true);
    expect(parsed.username).toBe("ji45490@mic-365.com");
    expect(parsed.password).toBe("H^367511645584ox");
  });

  it("parses pipe-separated 2FA accounts cleanly", () => {
    const raw = "wendipushard+1@gmail.com|Nhincaigi7979|K2WGSW4XVCPBPZUCTYJKKYCJMEZX6FOM";
    const parsed = parseSecretItem(raw);
    expect(parsed.isAccount).toBe(true);
    expect(parsed.username).toBe("wendipushard+1@gmail.com");
    expect(parsed.password).toBe("Nhincaigi7979");
    expect(parsed.twoFactor).toBe("K2WGSW4XVCPBPZUCTYJKKYCJMEZX6FOM");
    expect(parsed.mailPassword).toBeUndefined();
  });

  it("never mistakes Slot / Family / Locket / SMM status notices for username|password", () => {
    const notices = [
      "EMAIL #1: nhq899111@gmail.com | GÓI: YouTube Premium 1 Tháng Chính Chủ | TRẠNG THÁI: Đã gửi lời mời Family thành công 100%!",
      "TÀI KHOẢN #1: ducnam4029@gmail.com | GÓI: Google One 5TB & Gemini Pro 12 Tháng Chính Chủ (KBH) | TRẠNG THÁI: KÍCH HOẠT THÀNH CÔNG 100%",
      "Username Locket: @jang170912\nGói đã kích hoạt: Locket Gold 1 Năm\nLink cài hồ sơ DNS: https://caidat.xyz/test.mobileconfig",
      "✅ Đã nạp thành công $100 vào API Key: sk-GySk...sDty (+50.000.000 quota points).",
    ];

    for (const notice of notices) {
      const parsed = parseSecretItem(notice);
      expect(parsed.isAccount).toBe(false);
    }

    const linkWithPipeNote = parseSecretItem(
      "https://t.me/+InviteLinkTeleVip888 | session_token_xyz999"
    );
    expect(linkWithPipeNote.isAccount).toBe(false);

    const claimWithPipeNote = parseSecretItem(
      "https://families.google.com/join/abc | Ghi chú: Mở đúng Gmail chính chủ",
      "COURSE_LINK"
    );
    expect(claimWithPipeNote.isAccount).toBe(false);
    expect(claimWithPipeNote.deliveryMode).toBe("CLAIM_LINK");
    expect(claimWithPipeNote.claimUrl).toBe("https://families.google.com/join/abc");
  });

  it("parses #ORD221103 Muse AI (`email Web OTP: url Password: pass`) and swapped/multi-line/unlabeled variants accurately without treating 'Web' as password", () => {
    const rawOrder = "milowood838@nyxuex.online Web OTP: https://nyxuex.cyou/ Password: M9brJZ?FlZjs";

    const normalized = normalizeDeliveredItemStrings(rawOrder);
    expect(normalized).toEqual([
      "milowood838@nyxuex.online|M9brJZ?FlZjs|Web OTP: https://nyxuex.cyou/",
    ]);
    expect(extractDeliveredSecret(rawOrder).deliveredKeys).toEqual([
      "milowood838@nyxuex.online|M9brJZ?FlZjs|Web OTP: https://nyxuex.cyou/",
    ]);

    const variants = [
      rawOrder,
      normalized[0],
      "milowood838@nyxuex.online Password: M9brJZ?FlZjs Web OTP: https://nyxuex.cyou/",
      "TK: milowood838@nyxuex.online | Webmail: https://nyxuex.cyou/ | MK: M9brJZ?FlZjs",
      "Email: milowood838@nyxuex.online\nWeb OTP: https://nyxuex.cyou/\nPassword: M9brJZ?FlZjs",
      "milowood838@nyxuex.online https://nyxuex.cyou/ M9brJZ?FlZjs",
    ];

    for (const v of variants) {
      const parsed = parseSecretItem(v, "ACCOUNT");
      expect(parsed.isAccount).toBe(true);
      expect(parsed.username).toBe("milowood838@nyxuex.online");
      expect(parsed.password).toBe("M9brJZ?FlZjs");
      expect(parsed.webOtpUrl).toBe("https://nyxuex.cyou/");
      expect(parsed.deliveryMode).toBe("ACCOUNT_PASSWORD_WEB_OTP");
    }
  });

  it("supports passwordless Web OTP accounts and Profile/PIN/Token structured fields", () => {
    const otpOnly = "milowood838@nyxuex.online Web OTP: https://nyxuex.cyou/";
    const normOtpOnly = normalizeDeliveredItemStrings(otpOnly);
    expect(normOtpOnly).toEqual(["milowood838@nyxuex.online|Web OTP: https://nyxuex.cyou/"]);

    for (const input of [otpOnly, normOtpOnly[0]]) {
      const p = parseSecretItem(input, "ACCOUNT");
      expect(p.isAccount).toBe(true);
      expect(p.username).toBe("milowood838@nyxuex.online");
      expect(p.password).toBeUndefined();
      expect(p.webOtpUrl).toBe("https://nyxuex.cyou/");
      expect(p.deliveryMode).toBe("ACCOUNT_WEB_OTP");
    }

    const netflixPin = parseSecretItem(
      "nf@test.com|PassNetflix1|Profile: Slot 2 | PIN: 4589 | Tool lấy mã: https://tool.nf.vn/otp"
    );
    expect(netflixPin.isAccount).toBe(true);
    expect(netflixPin.username).toBe("nf@test.com");
    expect(netflixPin.password).toBe("PassNetflix1");
    expect(netflixPin.profile).toBe("Slot 2");
    expect(netflixPin.pin).toBe("4589");
    expect(netflixPin.webOtpUrl).toBe("https://tool.nf.vn/otp");

    const jsonObj = JSON.stringify({
      delivered_accounts: [
        {
          email: "obj@domain.com",
          password: "ObjPass!99",
          web_otp: "https://webmail.test/",
          two_factor: "JBSWY3DPEHPK3PXP",
        },
      ],
    });
    const parsedJson = parseSecretItem(jsonObj);
    expect(parsedJson.isAccount).toBe(true);
    expect(parsedJson.username).toBe("obj@domain.com");
    expect(parsedJson.password).toBe("ObjPass!99");
    expect(parsedJson.webOtpUrl).toBe("https://webmail.test/");
    expect(parsedJson.twoFactor).toBe("JBSWY3DPEHPK3PXP");
  });

  it("adapts product instructions and SecretDisplay UI dynamically to the actual delivered format", () => {
    const rawMuse = "milowood838@nyxuex.online Web OTP: https://nyxuex.cyou/ Password: M9brJZ?FlZjs";
    const guideBoth = resolveProductInstruction({
      slug: "muse-ai-2-ty-token",
      title: "Tài khoản MUSE AI (2 Tỷ Token)",
      type: "ACCOUNT",
      rawSecret: rawMuse,
    });
    const stepsTextBoth = JSON.stringify(guideBoth.steps);
    expect(stepsTextBoth).toContain("https://nyxuex.cyou/");
    expect(stepsTextBoth).toContain("Mở Web OTP");

    const guideOtpOnly = resolveProductInstruction({
      slug: "muse-ai-2-ty-token",
      title: "Tài khoản MUSE AI (2 Tỷ Token)",
      type: "ACCOUNT",
      rawSecret: "milowood838@nyxuex.online Web OTP: https://nyxuex.cyou/",
    });
    const stepsTextOtpOnly = JSON.stringify(guideOtpOnly.steps);
    expect(stepsTextOtpOnly).toContain("Mở Web OTP");
    expect(stepsTextOtpOnly).not.toContain("Use password instead");

    const guideSwitchedToLink = resolveProductInstruction({
      slug: "generic-ai-tool",
      title: "Gói AI Pro",
      type: "ACCOUNT",
      rawSecret: "https://canva.com/brand/join?token=abc123",
    });
    expect(guideSwitchedToLink.title).toContain("Liên kết");
    expect(JSON.stringify(guideSwitchedToLink.steps)).toContain("Mở link");

    (globalThis as any).React = React;
    const html = renderToStaticMarkup(
      React.createElement(SecretDisplay, {
        orderCode: "ORD221103",
        deliveredItems: [
          {
            id: "item-1",
            productId: "prod-muse",
            secretContent: rawMuse,
            status: "SOLD",
          },
        ],
        orderItems: [
          {
            id: "oi-1",
            productId: "prod-muse",
            price: 19000,
            quantity: 1,
            product: {
              id: "prod-muse",
              slug: "muse-ai-2-ty-token",
              title: "Tài khoản MUSE AI (2 Tỷ Token Vĩnh Viễn - Gói Trải Nghiệm)",
              type: "ACCOUNT",
            } as any,
          },
        ],
      })
    );
    expect(html).toContain("milowood838@nyxuex.online");
    expect(html).toContain("https://nyxuex.cyou/");
    expect(html).toContain("Mở Web OTP");
    expect(html).toContain("TK + Mật khẩu + Web OTP");
    expect(html).not.toContain("M9brJZ?FlZjs");
  });
});
