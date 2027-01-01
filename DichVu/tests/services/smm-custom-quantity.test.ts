import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { prisma, FulfillmentType, OrderStatus } from "@/lib/prisma";
import { createOrder } from "@/services/order.service";

describe("SMM Custom Quantity & Min/Max Validation", () => {
  const TEST_CAT_SLUG = "test-smm-custom-cat";
  const TEST_PROD_SLUG = "test-smm-tiktok-likes";
  let testCategoryId: string;
  let testProductId: string;

  beforeAll(async () => {
    // Clean up
    await prisma.productItem.deleteMany({ where: { product: { slug: TEST_PROD_SLUG } } });
    await prisma.orderItem.deleteMany({ where: { product: { slug: TEST_PROD_SLUG } } });
    await prisma.product.deleteMany({
      where: { slug: TEST_PROD_SLUG },
    });
    await prisma.category.deleteMany({
      where: { slug: TEST_CAT_SLUG },
    });

    const category = await prisma.category.create({
      data: {
        name: "Test SMM Cat",
        slug: TEST_CAT_SLUG,
      },
    });
    testCategoryId = category.id;

    const product = await prisma.product.create({
      data: {
        title: "Tăng Like TikTok Test",
        slug: TEST_PROD_SLUG,
        description: "Test description",
        price: 25, // 25 VND per like
        categoryId: testCategoryId,
        fulfillmentType: FulfillmentType.API_DROPSHIP,
        minQuantity: 50,
        maxQuantity: 15000,
        isActive: true,
      },
    });
    testProductId = product.id;
  });

  afterAll(async () => {
    await prisma.productItem.deleteMany({ where: { product: { slug: TEST_PROD_SLUG } } });
    await prisma.orderItem.deleteMany({ where: { product: { slug: TEST_PROD_SLUG } } });
    await prisma.product.deleteMany({
      where: { slug: TEST_PROD_SLUG },
    });
    await prisma.category.deleteMany({
      where: { slug: TEST_CAT_SLUG },
    });
  });

  it("should calculate correct totalAmount when ordering arbitrary quantity", async () => {
    const order = await createOrder({
      customerEmail: "smmtest@example.com",
      customerNote: "https://tiktok.com/@myuser/video/123",
      items: [
        {
          productId: testProductId,
          quantity: 250, // 250 * 25 = 6250
        },
      ],
    });

    expect(order.totalAmount).toBe(6250);
    expect(order.customerNote).toBe("https://tiktok.com/@myuser/video/123");
    expect(order.orderItems[0].quantity).toBe(250);
    expect(order.orderItems[0].price).toBe(25);
  });

  it("should reject order if quantity is less than minQuantity", async () => {
    await expect(
      createOrder({
        customerEmail: "smmtest@example.com",
        customerNote: "https://tiktok.com/@myuser/video/123",
        items: [
          {
            productId: testProductId,
            quantity: 20, // Less than minQuantity: 50
          },
        ],
      })
    ).rejects.toThrow(/tối thiểu/i);
  });

  it("should reject order if quantity exceeds maxQuantity", async () => {
    await expect(
      createOrder({
        customerEmail: "smmtest@example.com",
        customerNote: "https://tiktok.com/@myuser/video/123",
        items: [
          {
            productId: testProductId,
            quantity: 20000, // Greater than maxQuantity: 15000
          },
        ],
      })
    ).rejects.toThrow(/tối đa/i);
  });

  it("should fulfill order with custom quantity via upstream adapter", async () => {
    const { fulfillOrderViaUpstream } = await import("@/services/upstream-fulfillment.service");
    const { registerSupplierAdapter } = await import("@/services/suppliers/adapter.registry");
    const { MockSupplierAdapter } = await import("@/services/suppliers/adapters/mock.adapter");
    const mockAdapter = new MockSupplierAdapter();
    mockAdapter.setProduct("MOCK_SMM_1", {
      name: "Mock SMM Product",
      price: 15,
      inStock: 999999,
      keys: [],
    });
    registerSupplierAdapter("MOCK", mockAdapter);

    // Setup mock supplier for test product
    await prisma.supplierProductMapping.deleteMany({
      where: { product: { slug: TEST_PROD_SLUG } },
    });
    await prisma.supplier.deleteMany({
      where: { code: "MOCK_SMM" },
    });

    const supplier = await prisma.supplier.create({
      data: {
        name: "Test SMM Supplier",
        code: "MOCK_SMM",
        type: "MOCK",
        baseUrl: "https://mock.example.com",
        apiKey: "test-key",
        isActive: true,
      },
    });

    await prisma.supplierProductMapping.create({
      data: {
        productId: testProductId,
        supplierId: supplier.id,
        supplierProductCode: "MOCK_SMM_1",
        supplierPrice: 15,
        supplierStock: 999999,
        markupType: "FIXED_AMOUNT",
        markupValue: 10,
      },
    });

    const order = await createOrder({
      customerEmail: "smmtest2@example.com",
      customerNote: "https://tiktok.com/@myuser/video/456",
      items: [
        {
          productId: testProductId,
          quantity: 350,
        },
      ],
    });

    // Mark order as PAID to simulate payment webhook
    await prisma.order.update({
      where: { id: order.id },
      data: { status: OrderStatus.PAID },
    });

    const result = await fulfillOrderViaUpstream(order.id);
    expect(result.success).toBe(true);

    const updatedOrder = await prisma.order.findUnique({
      where: { id: order.id },
    });
    expect(updatedOrder?.upstreamStatus).toBe("COMPLETED");

    // Clean up mock supplier
    await prisma.supplierProductMapping.deleteMany({
      where: { supplierId: supplier.id },
    });
    await prisma.supplier.delete({
      where: { id: supplier.id },
    });
  });

  it("should resolve accurate SMM unit labels and target link metadata across all TikTok and Facebook services", async () => {
    const { getSmmUnitLabel, getSmmLinkMeta } = await import("@/lib/product-types");

    expect(getSmmUnitLabel("Tăng Tim / Like TikTok Việt Nam (Siêu Tốc)")).toBe("tim");
    expect(getSmmUnitLabel("Tăng Follower TikTok Việt Nam")).toBe("follow");
    expect(getSmmUnitLabel("Tăng View Video TikTok (Không Tụt - Siêu Tốc)")).toBe("view");
    expect(getSmmUnitLabel("Tăng Lưu / Yêu Thích Video TikTok (Có Bảo Hành)")).toBe("lượt");
    expect(getSmmUnitLabel("Tăng Chia Sẻ (Share) Video TikTok (Có Bảo Hành)")).toBe("lượt");
    expect(getSmmUnitLabel("Tăng Like + Follow Fanpage Facebook Việt Nam (BH 30 Ngày)")).toBe("lượt");
    expect(getSmmUnitLabel("Tăng View Video / Reels Facebook (Không Tụt)")).toBe("view");
    expect(getSmmUnitLabel("Tăng Thành Viên Group Facebook (Việt + Quốc Tế)")).toBe("thành viên");

    expect(getSmmLinkMeta("Tăng Follower TikTok Việt Nam", "dich-vu-mxh").label).toContain("kênh TikTok");
    expect(getSmmLinkMeta("Tăng View Video TikTok (Không Tụt - Siêu Tốc)", "dich-vu-mxh").label).toContain("video TikTok");
    expect(getSmmLinkMeta("Tăng Thành Viên Group Facebook (Việt + Quốc Tế)", "dich-vu-mxh").placeholder).toContain("facebook.com/groups");
    expect(getSmmLinkMeta("Tăng Like + Follow Fanpage Facebook Việt Nam (BH 30 Ngày)", "dich-vu-mxh").label).toContain("Fanpage");
    expect(getSmmLinkMeta("Tăng View Video / Reels Facebook (Không Tụt)", "dich-vu-mxh").placeholder).toContain("facebook.com/reel");
  });

  it("should satisfy pricing, min-order floor, and CTV net profit safety across all 86 HackTim SMM catalog items", async () => {
    const { HACKTIM_SMM_PRODUCTS } = await import("../../prisma/seed-hacktim");
    const { getProductCommissionRate } = await import("@/services/affiliate.service");
    const { getSmmLinkMeta, getSmmUnitLabel, validateSmmTargetLink } = await import("@/lib/product-types");
    const { resolveProductInstruction } = await import("@/lib/product-guides");
    const { getBuffServiceType, extractBuffServerBadges } = await import("@/lib/smm-buff");

    expect(HACKTIM_SMM_PRODUCTS.length).toBe(86);

    for (const item of HACKTIM_SMM_PRODUCTS) {
      const ctvRate = getProductCommissionRate("Dịch Vụ MXH", 10, item.slug);
      expect(ctvRate).toBe(20.0);

      // Minimum order subtotal must be at least 1,000 VND
      expect(item.minQuantity * item.price).toBeGreaterThanOrEqual(1000);

      // Gross margin >= 50%
      const grossProfit = item.price - item.supplierPrice;
      expect(item.markupValue).toBe(grossProfit);
      expect(grossProfit / item.price).toBeGreaterThanOrEqual(0.5);

      // Shop Net Profit > CTV Commission (after 5% customer coupon & 20% CTV payout)
      const netRevenue = item.price * 0.95;
      const ctvCommission = netRevenue * (ctvRate / 100);
      const shopNetProfit = netRevenue - item.supplierPrice - ctvCommission;
      expect(shopNetProfit).toBeGreaterThan(ctvCommission);

      // Guide resolution must map every SMM buff product (including Telegram & YouTube Buff) to SMM guide
      const guide = resolveProductInstruction({ slug: item.slug, title: item.title, type: item.type });
      expect(guide.title).toContain("Tăng tương tác MXH");
    }

    // Verify 6-platform link metadata and validation across rich service types
    expect(getSmmLinkMeta("Tăng Follower Instagram Việt Nam", "dich-vu-mxh").placeholder).toContain("instagram.com");
    expect(getSmmLinkMeta("Tăng Member Telegram Cao Cấp", "dich-vu-mxh").placeholder).toContain("t.me/");
    expect(getSmmLinkMeta("Tăng Lượt Bot Start Telegram", "dich-vu-mxh").label).toContain("Bot Telegram");
    expect(getSmmLinkMeta("Tăng View Video YouTube SEO", "dich-vu-mxh").placeholder).toContain("youtube.com");
    expect(getSmmLinkMeta("Tăng Mắt Xem Shopee Live - 60 Phút", "dich-vu-mxh").placeholder).toContain("live.shopee.vn");

    expect(validateSmmTargetLink("https://instagram.com/test", "Tăng Follower Instagram Việt Nam", "dich-vu-mxh")).toBeNull();
    expect(validateSmmTargetLink("https://tiktok.com/@bad", "Tăng Follower Instagram Việt Nam", "dich-vu-mxh")).not.toBeNull();
    expect(validateSmmTargetLink("https://t.me/mychannel", "Tăng Member Telegram", "dich-vu-mxh")).toBeNull();
    expect(validateSmmTargetLink("https://www.youtube.com/watch?v=123", "Tăng View Video YouTube SEO", "dich-vu-mxh")).toBeNull();
    expect(validateSmmTargetLink("https://shopee.vn/myshop", "Tăng Follow Shop Shopee Việt Nam", "dich-vu-mxh")).toBeNull();
    expect(validateSmmTargetLink("https://shp.ee/live123", "Tăng Mắt Xem Shopee Live - 60 Phút", "dich-vu-mxh")).toBeNull();

    expect(getSmmUnitLabel("Tăng Mắt Xem Shopee Live - 60 Phút")).toBe("mắt");
    expect(getSmmUnitLabel("Tăng Điểm PK Battle Live TikTok")).toBe("điểm");
    expect(getSmmUnitLabel("Thả Cảm Xúc Love ❤️ Bài Viết Facebook Việt Nam")).toBe("cảm xúc");

    expect(getBuffServiceType("Tăng Like + Follow Fanpage Facebook", "tang-like-page-facebook-1000").key).toBe("page");
    expect(getBuffServiceType("Tăng Lưu / Yêu Thích Video TikTok", "tang-yeu-thich-tiktok-1000").key).toBe("save");
    expect(getBuffServiceType("Tăng Mắt Xem Live TikTok Việt Nam - 30 Phút", "tang-mat-live-tiktok-30p").key).toBe("live");
    expect(getBuffServiceType("Tăng Tim Livestream TikTok", "tang-tim-livestream-tiktok").key).toBe("live_interact");
    expect(getBuffServiceType("Tăng View Story Facebook", "tang-view-story-facebook").key).toBe("story");
    expect(getBuffServiceType("Thả Cảm Xúc / Reaction Bài Viết Telegram", "tang-reaction-telegram-combo").key).toBe("reaction");
    expect(getBuffServiceType("Thả Combo 7 Cảm Xúc Bài Viết Facebook VIP 👍❤️🤗😂😮😢😡", "tang-cam-xuc-combo-7-fb-vip").key).toBe("reaction");
    expect(getBuffServiceType("Thả Cảm Xúc Phẫn Nộ 😡 Bài Viết Facebook Việt Nam (Hiếm Tụt)", "tang-cam-xuc-angry-fb-vn").key).toBe("reaction");
    expect(getBuffServiceType("Thả Phẫn Nộ 😡 Story Facebook (Bảo Hành 30 Ngày)", "tang-story-angry-facebook").key).toBe("story");
    expect(getBuffServiceType("Thả Cảm Xúc / Reaction Premium Tên Lửa 🚀 Telegram", "tang-reaction-rocket-telegram").key).toBe("reaction");
    expect(getBuffServiceType("Tăng Điểm PK Battle Live TikTok", "tang-pk-battle-tiktok").key).toBe("pk");
    expect(getBuffServiceType("Tăng Lượt Bot Start Telegram", "tang-bot-start-telegram").key).toBe("bot");
    expect(extractBuffServerBadges("Tăng Mắt Xem Shopee Live - 120 Phút")).toContain("120 Phút");
    expect(extractBuffServerBadges("Tăng View Video YouTube SEO (Bảo Hành Trọn Đời)")).toContain("BH Trọn Đời");
    expect(
      extractBuffServerBadges("Tăng Tim TikTok Siêu Tốc (Lên liền ~1 phút, Chạy dư +20%, Không BH)")
    ).toEqual(expect.arrayContaining(["Lên liền ~1 phút", "Chạy dư +20%", "Không BH"]));
    expect(
      extractBuffServerBadges("Tăng Tim TikTok Nhanh Ổn Định (2–4 phút, Không BH)")
    ).toEqual(expect.arrayContaining(["2–4 phút", "Không BH"]));
    expect(
      getBuffServiceType("Tăng Follower TikTok Tây Hiếm Tụt (5K/Ngày · Max 12K)", "tang-follow-tiktok-tay-hiem-tut").key
    ).toBe("follow");
    expect(
      extractBuffServerBadges("Tăng Follower TikTok Tây Hiếm Tụt (5K/Ngày · Max 12K)")
    ).toEqual(["Quốc Tế", "Hiếm tụt", "5K/Ngày"]);
  });
});
