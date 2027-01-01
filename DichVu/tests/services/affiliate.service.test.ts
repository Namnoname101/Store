import { describe, it, expect, beforeEach } from "vitest";
import { prisma, WalletTransactionType, WithdrawalStatus, AffiliateTier } from "@/lib/prisma";
import {
  registerAffiliate,
  processAffiliateCommission,
  requestWithdrawal,
  getProductCommissionRate,
} from "@/services/affiliate.service";

describe("Affiliate & CTV System Unit Tests", () => {
  it("should calculate correct commission rates based on product category", () => {
    expect(getProductCommissionRate("API & Key AI (Claude, Codex, Cursor)", 15.0)).toBe(8.0);
    expect(getProductCommissionRate("Dịch Vụ MXH (TikTok, Facebook)", 15.0)).toBe(20.0);
    expect(getProductCommissionRate("Học tập & Thiết kế (Canva)", 15.0)).toBe(15.0);
    expect(getProductCommissionRate(null, 15.0)).toBe(15.0);

    // Product-specific overrides to guarantee Shop profit > CTV
    expect(getProductCommissionRate("Học tập", 10.0, "adobe-full-apps-1-thang")).toBe(6.0);
    expect(getProductCommissionRate("Phần mềm & Bản quyền", 10.0, "meitu-vip-1-nam")).toBe(6.0);
    expect(getProductCommissionRate("Phần mềm & Bản quyền", 10.0, "meitu-vip-1-thang")).toBe(8.0);
    expect(getProductCommissionRate("Phần mềm & Bản quyền", 10.0, "meitu-vip-7-ngay")).toBe(10.0);
    expect(getProductCommissionRate("Phần mềm & Bản quyền", 10.0, "capcut-pro-7-ngay")).toBe(10.0);
    expect(getProductCommissionRate("Phần mềm & Bản quyền", 10.0, "capcut-pro-30-ngay")).toBe(8.0);
    expect(getProductCommissionRate("Phần mềm & Bản quyền", 10.0, "capcut-pro-6-thang")).toBe(8.0);
    expect(getProductCommissionRate("Tài khoản AI", 10.0, "chatgpt-plus-1-thang")).toBe(8.0);
    expect(getProductCommissionRate("Tài khoản AI", 10.0, "suno-ai-pro-1-thang")).toBe(8.0);
    expect(getProductCommissionRate("Tài khoản AI", 10.0, "xingtu-vip-30-ngay")).toBe(8.0);
    expect(getProductCommissionRate("Tài khoản AI", 15.0, "gemini-pro-5tb-1-nam-slot-chinh-chu")).toBe(10.0);
    expect(getProductCommissionRate("Tài khoản AI", 15.0, "tai-khoan-gemini-pro-argon-4-chu-family-3-thang")).toBe(10.0);

    // Batch 2 explicit product commission rates
    expect(getProductCommissionRate("Tài khoản AI", 10.0, "elevenlabs-redeem-100k-credit")).toBe(8.0);
    expect(getProductCommissionRate("Tài khoản AI", 10.0, "elevenlabs-redeem-131k-credit")).toBe(8.0);
    expect(getProductCommissionRate("Tài khoản AI", 10.0, "elevenlabs-redeem-300k-credit")).toBe(8.0);
    expect(getProductCommissionRate("Tài khoản AI", 10.0, "elevenlabs-redeem-1m-credit")).toBe(6.0);
    expect(getProductCommissionRate("Tài khoản AI", 10.0, "minimax-redeem-100k-credit")).toBe(8.0);
    expect(getProductCommissionRate("Tài khoản AI", 10.0, "higgsfield-genjutsu-1-thang")).toBe(8.0);
    expect(getProductCommissionRate("Học tập & Phần mềm", 10.0, "zoom-pro-28-ngay-bhf")).toBe(8.0);
    expect(getProductCommissionRate("Học tập & Phần mềm", 10.0, "ilovepdf-premium-1-nam")).toBe(10.0);
    expect(getProductCommissionRate("Học tập & Phần mềm", 10.0, "grammarly-ai-pro-1-thang-bhf")).toBe(8.0);
    expect(getProductCommissionRate("API & Key AI", 15.0, "api-deepseek-10-1-thang-bhf")).toBe(8.0);
    expect(getProductCommissionRate("API & Key AI", 15.0, "api-deepseek-100-1-thang-bhf")).toBe(8.0);
    expect(getProductCommissionRate("API & Key AI", 15.0, "api-grok-50-1-thang-bhf")).toBe(8.0);
    expect(getProductCommissionRate("API & Key AI", 15.0, "api-grok-100-1-thang-bhf")).toBe(8.0);

    // GEMINI.md safeguard: Shop Net Profit > CTV Commission after 5% referral discount for Batch 1 & Batch 2 products
    const guardedProducts = [
      { slug: "meitu-vip-7-ngay", retailPrice: 19000, worstSupplierCost: 9500 },
      { slug: "meitu-vip-1-thang", retailPrice: 119000, worstSupplierCost: 85000 },
      // Currently deactivated in DB (App Store VN yearly is 489k-699k, below viable 50% margin at 569k cost)
      { slug: "meitu-vip-1-nam", retailPrice: 859000, worstSupplierCost: 569000 },
      { slug: "wink-vip-plus-7-ngay", retailPrice: 25000, worstSupplierCost: 9600 },
      { slug: "wink-vip-plus-30-ngay", retailPrice: 139000, worstSupplierCost: 90000 },
      { slug: "canva-pro-1-thang", retailPrice: 19000, worstSupplierCost: 9900 },
      { slug: "canva-pro-12-thang-slot", retailPrice: 149000, worstSupplierCost: 99000 },
      { slug: "duolingo-super-12-thang", retailPrice: 49000, worstSupplierCost: 19800 },
      { slug: "nordvpn-premium-3-thang", retailPrice: 119000, worstSupplierCost: 78000 },
      { slug: "grok-premium-cursor-ai", retailPrice: 179000, worstSupplierCost: 105000 },
      { slug: "capcut-pro-7-ngay", retailPrice: 15000, worstSupplierCost: 7000 },
      { slug: "capcut-pro-30-ngay", retailPrice: 69000, worstSupplierCost: 40000 },
      { slug: "capcut-pro-6-thang", retailPrice: 369000, worstSupplierCost: 240000 },
      { slug: "key-windows-10-11-pro", retailPrice: 149000, worstSupplierCost: 99000 },
      { slug: "office-365-2-nam", retailPrice: 149000, worstSupplierCost: 99000 },
      { slug: "office-365-vinh-vien-5-thiet-bi", retailPrice: 229000, worstSupplierCost: 149000 },
      { slug: "adobe-all-apps-slot-1-thang", retailPrice: 399000, worstSupplierCost: 265000 },
      // Batch 2 (using worst-case supplier/fallback costs)
      { slug: "elevenlabs-redeem-100k-credit", retailPrice: 69000, worstSupplierCost: 40000 },
      { slug: "elevenlabs-redeem-131k-credit", retailPrice: 139000, worstSupplierCost: 90000 },
      { slug: "elevenlabs-redeem-300k-credit", retailPrice: 259000, worstSupplierCost: 170000 },
      { slug: "elevenlabs-redeem-1m-credit", retailPrice: 529000, worstSupplierCost: 345000 },
      { slug: "minimax-redeem-100k-credit", retailPrice: 89000, worstSupplierCost: 59000 },
      { slug: "higgsfield-genjutsu-1-thang", retailPrice: 59000, worstSupplierCost: 39000 },
      { slug: "zoom-pro-28-ngay-bhf", retailPrice: 79000, worstSupplierCost: 50000 },
      { slug: "ilovepdf-premium-1-nam", retailPrice: 69000, worstSupplierCost: 39000 },
      { slug: "grammarly-ai-pro-1-thang-bhf", retailPrice: 129000, worstSupplierCost: 85000 },
      { slug: "api-deepseek-10-1-thang-bhf", retailPrice: 59000, worstSupplierCost: 39000 },
      { slug: "api-deepseek-100-1-thang-bhf", retailPrice: 259000, worstSupplierCost: 169000 },
      { slug: "api-grok-50-1-thang-bhf", retailPrice: 149000, worstSupplierCost: 95000 },
      { slug: "api-grok-100-1-thang-bhf", retailPrice: 259000, worstSupplierCost: 169000 },
      { slug: "tang-tim-tiktok-sieu-toc-len-lien", retailPrice: 65, worstSupplierCost: 33 },
      { slug: "tang-tim-tiktok-nhanh-on-dinh", retailPrice: 55, worstSupplierCost: 28 },
      { slug: "tang-follow-tiktok-tay-hiem-tut", retailPrice: 45, worstSupplierCost: 20 },
    ];
    for (const item of guardedProducts) {
      const ctvRate = getProductCommissionRate("Phần mềm & Bản quyền", 10.0, item.slug);
      const referralDiscount = item.retailPrice * 0.05;
      const ctvCommission = item.retailPrice * (ctvRate / 100);
      const shopNetProfit = item.retailPrice - item.worstSupplierCost - referralDiscount - ctvCommission;
      expect(shopNetProfit).toBeGreaterThan(ctvCommission);
      expect(shopNetProfit).toBeGreaterThan(0);
    }
  });

  it("should register a user as an affiliate and create a linked 5% coupon", async () => {
    const testEmail = `ctv_test_${Date.now()}@example.com`;
    const user = await prisma.user.create({
      data: {
        username: `ctvuser_${Date.now()}`,
        email: testEmail,
        balance: 0,
      },
    });

    const result = await registerAffiliate({
      userId: user.id,
      customCode: `TEST_${Date.now().toString().slice(-4)}`,
      bankName: "MB",
      bankAccountNumber: "0987654321",
      bankAccountName: "NGUYEN VAN A",
    });

    expect(result.success).toBe(true);
    expect(result.affiliateCode).toContain("CTV_");

    const updatedUser = await prisma.user.findUnique({
      where: { id: user.id },
      include: { affiliateCoupons: true },
    });

    expect(updatedUser?.isAffiliate).toBe(true);
    expect(updatedUser?.affiliateTier).toBe(AffiliateTier.NEWBIE);
    expect(updatedUser?.affiliateCoupons.length).toBeGreaterThan(0);
    expect(updatedUser?.affiliateCoupons[0].value).toBe(5); // 5% discount for buyers
  });

  it("should enforce minimum withdrawal limit of 50.000đ", async () => {
    const user = await prisma.user.create({
      data: {
        username: `ctv_withdraw_${Date.now()}`,
        email: `ctv_w_${Date.now()}@test.com`,
        balance: 100000,
        isAffiliate: true,
      },
    });

    // Try to withdraw 30.000đ (< 50.000đ)
    await expect(
      requestWithdrawal({
        userId: user.id,
        amount: 30000,
        bankName: "MB",
        accountNumber: "123456",
        accountName: "TEST USER",
      })
    ).rejects.toThrow("Số tiền rút tối thiểu là 50.000đ");

    // Try to withdraw 60.000đ with sufficient balance (>= 50.000đ)
    const withdrawal = await requestWithdrawal({
      userId: user.id,
      amount: 60000,
      bankName: "MB",
      accountNumber: "123456",
      accountName: "TEST USER",
    });

    expect(withdrawal.status).toBe(WithdrawalStatus.PENDING);
    expect(withdrawal.amount).toBe(60000);

    const refreshedUser = await prisma.user.findUnique({
      where: { id: user.id },
    });
    expect(refreshedUser?.balance).toBe(40000); // 100k - 60k
  });

  it("should reject self-referral when order owner is the affiliate owner", async () => {
    const ctvUser = await prisma.user.create({
      data: {
        username: `ctv_self_${Date.now()}`,
        email: `ctv_self_${Date.now()}@test.com`,
        balance: 0,
        isAffiliate: true,
      },
    });

    const coupon = await prisma.coupon.create({
      data: {
        code: `SELF_${Date.now()}`,
        type: "PERCENT",
        value: 5,
        affiliateUserId: ctvUser.id,
        affiliateRate: 15.0,
      },
    });

    // Order created by the same user who owns the coupon
    const order = await prisma.order.create({
      data: {
        orderCode: `ORD_SELF_${Date.now()}`,
        userId: ctvUser.id,
        totalAmount: 100000,
        couponId: coupon.id,
        status: "PAID",
        expiresAt: new Date(Date.now() + 600000),
      },
    });

    const processResult = await processAffiliateCommission(order.id);
    expect(processResult.processed).toBe(false);
    expect(processResult.reason).toBe("Self-referral rejected");

    const refreshedCtv = await prisma.user.findUnique({
      where: { id: ctvUser.id },
    });
    expect(refreshedCtv?.balance).toBe(0); // No commission awarded
  });
});
