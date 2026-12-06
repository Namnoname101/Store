import { describe, it, expect } from "vitest";
import { parseSecretItem } from "@/components/SecretDisplay";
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
  });
});
