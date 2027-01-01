import { describe, it, expect, beforeEach } from "vitest";
import prisma from "@/lib/prisma";
import { createOrder } from "@/services/order.service";
import {
  isAccountUpgradeProduct,
  parseUpgradeAccountLines,
  validateTwoFaToken,
  validateUpgradeAccountsInput,
} from "@/lib/account-upgrade";

describe("Account Upgrade & Mandatory 2FA Validation", () => {
  it("identifies account upgrade products accurately without catching YouTube invite products", () => {
    expect(
      isAccountUpgradeProduct({
        slug: "up-gemini-pro-5tb-12-thang-chinh-chu-kbh",
        title: "Nâng Cấp Gemini Pro & Google One 5TB 12 Tháng Chính Chủ (Gói KBH)",
      })
    ).toBe(true);

    expect(
      isAccountUpgradeProduct({
        slug: "youtube-premium-1-thang",
        title: "Gói Gia Hạn YouTube Premium 1 Tháng",
      })
    ).toBe(false);
  });

  it("rejects missing, short, and literal placeholder 2FA values like '2FA'", () => {
    expect(validateTwoFaToken("").valid).toBe(false);
    expect(validateTwoFaToken("2FA").valid).toBe(false);
    expect(validateTwoFaToken("Ma2FA").valid).toBe(false);
    expect(validateTwoFaToken("N/A").valid).toBe(false);
    expect(validateTwoFaToken("khong").valid).toBe(false);
    expect(validateTwoFaToken("12345").valid).toBe(false);
    expect(validateTwoFaToken("123456").valid).toBe(false);
    expect(validateTwoFaToken("00000000").valid).toBe(false);
    expect(validateTwoFaToken("user@gmail.com").valid).toBe(false);

    // Exact regression case from ORD541494
    const ord541494Check = validateUpgradeAccountsInput(
      "UPGRADE_ACCOUNT\nthanhtung12704@gmail.com|t1234567890@|2FA",
      1
    );
    expect(ord541494Check.valid).toBe(false);
    expect(ord541494Check.errorMessage).toContain("2FA");

    // Missing 3rd pipe segment altogether
    const noTwoFaCheck = validateUpgradeAccountsInput("user@gmail.com|MatKhauManh123", 1);
    expect(noTwoFaCheck.valid).toBe(false);
    expect(noTwoFaCheck.errorMessage).toContain("thiếu mã 2FA");
  });

  it("accepts genuine 8-digit Google backup codes and Base32 TOTP secrets", () => {
    expect(validateTwoFaToken("83920145").valid).toBe(true);
    expect(validateTwoFaToken("8392 0145").valid).toBe(true);
    expect(validateTwoFaToken("JBSWY3DPEHPK3PXP").valid).toBe(true);

    const validSingle = validateUpgradeAccountsInput(
      "khachhang@gmail.com|SecretPass99!|83920145",
      1
    );
    expect(validSingle.valid).toBe(true);
    expect(validSingle.formattedNote).toBe(
      "UPGRADE_ACCOUNT\nkhachhang@gmail.com|SecretPass99!|83920145"
    );

    const multi = parseUpgradeAccountLines(
      "a@gmail.com|PassWord1|83920145\nb@gmail.com|PassWord2|JBSWY3DPEHPK3PXP"
    );
    expect(multi).toHaveLength(2);
    expect(multi.every((a) => a.isValid)).toBe(true);
  });

  it("rejects line count mismatches against ordered quantity", () => {
    const res = validateUpgradeAccountsInput("a@gmail.com|PassWord1|83920145", 2);
    expect(res.valid).toBe(false);
    expect(res.errorMessage).toContain("2");
  });

  describe("createOrder server-side 2FA enforcement", () => {
    beforeEach(async () => {
      await prisma.withdrawalRequest.deleteMany({});
      await prisma.walletTransaction.deleteMany({});
      await prisma.depositOrder.deleteMany({});
      await prisma.paymentTransaction.deleteMany({});
      await prisma.paymentIntent.deleteMany({});
      await prisma.creditTopupOrder.deleteMany({});
      await prisma.orderItem.deleteMany({});
      await prisma.productItem.deleteMany({});
      await prisma.order.deleteMany({});
      await prisma.product.deleteMany({});
      await prisma.category.deleteMany({});
      await prisma.user.deleteMany({});
    });

    it("blocks UPGRADE_ACCOUNT orders missing valid 2FA at backend level and allows valid 2FA", async () => {
      const cat = await prisma.category.create({
        data: { name: "AI Tools", slug: "ai-upgrade-test" },
      });
      const product = await prisma.product.create({
        data: {
          title: "Nâng Cấp Gemini Pro & Google One 5TB 12 Tháng Chính Chủ (Gói KBH)",
          slug: "up-gemini-pro-5tb-12-thang-chinh-chu-kbh-test",
          description: "Test",
          price: 19000,
          type: "ACCOUNT",
          fulfillmentType: "LOCAL_STOCK",
          categoryId: cat.id,
        },
      });
      const user = await prisma.user.create({
        data: { username: "buyer_2fa_test", balance: 50000 },
      });

      await expect(
        createOrder({
          userId: user.id,
          customerNote: "UPGRADE_ACCOUNT\nthanhtung12704@gmail.com|t1234567890@|2FA",
          items: [{ productId: product.id, quantity: 1 }],
        })
      ).rejects.toThrow("2FA");

      await expect(
        createOrder({
          userId: user.id,
          customerNote: "UPGRADE_ACCOUNT\nkhach@gmail.com|PassWord123",
          items: [{ productId: product.id, quantity: 1 }],
        })
      ).rejects.toThrow("2FA");

      const validOrder = await createOrder({
        userId: user.id,
        customerNote: "UPGRADE_ACCOUNT\nkhach@gmail.com|PassWord123|83920145",
        items: [{ productId: product.id, quantity: 1 }],
      });

      expect(validOrder.orderCode).toMatch(/^ORD/);
      expect(validOrder.customerNote).toBe(
        "UPGRADE_ACCOUNT\nkhach@gmail.com|PassWord123|83920145"
      );
    });
  });
});
