import { describe, it, expect, beforeAll, afterAll, afterEach, vi } from "vitest";
import { prisma, OrderStatus, WalletTransactionType, WithdrawalStatus } from "@/lib/prisma";
import { executeAssistantHubAction } from "@/services/telegram-assistant/assistant-hub.service";
import { computeLogicalSiblingPriceFloor } from "@/services/telegram-assistant/multi-supplier-catalog.service";
import { updateProductPrice } from "@/services/telegram-assistant/assistant-actions";
import { processAdminMessageWithAI } from "@/services/telegram-assistant/assistant-ai";

describe("Telegram Assistant 100% Full Admin Parity", () => {
  const TAG = `fullbot_${Date.now()}`;
  let categoryId = "";
  let supplierId = "";
  let altSupplierId = "";
  let productId = "";
  let productSlug = "";
  let userId = "";
  let ctvUserId = "";

  beforeAll(async () => {
    const cat = await prisma.category.create({
      data: { name: `Cat ${TAG}`, slug: `cat-${TAG}` },
    });
    categoryId = cat.id;

    const sup = await prisma.supplier.create({
      data: {
        code: `SUP_${TAG}`.toUpperCase(),
        name: `Test API Sup ${TAG}`,
        type: "HACKTIM",
        baseUrl: "https://hacktim.example.com/api/v2",
        apiKey: "secret-api-key-12345",
        isActive: true,
      },
    });
    supplierId = sup.id;

    const altSup = await prisma.supplier.create({
      data: {
        code: `ALT_${TAG}`.toUpperCase(),
        name: `Alt API Sup ${TAG}`,
        type: "CANBOSO_BUYER",
        baseUrl: "https://dkey.example.com",
        apiKey: "alt-secret-key",
        isActive: true,
      },
    });
    altSupplierId = altSup.id;

    productSlug = `prod-${TAG}`;
    const prod = await prisma.product.create({
      data: {
        title: `Sản phẩm FullBot ${TAG}`,
        slug: productSlug,
        description: "Test full bot",
        price: 75000,
        originalPrice: 120000,
        categoryId,
        fulfillmentType: "API_DROPSHIP",
        isActive: true,
        supplierMapping: {
          create: {
            supplierId,
            supplierProductCode: "6803",
            supplierPrice: 26000,
            supplierStock: 100,
            markupType: "FIXED_AMOUNT",
            markupValue: 49000,
            isAutoSync: true,
          },
        },
      },
    });
    productId = prod.id;

    const user = await prisma.user.create({
      data: {
        username: `buyer_${TAG}`,
        email: `buyer_${TAG}@example.com`,
        balance: 50000,
      },
    });
    userId = user.id;

    const ctv = await prisma.user.create({
      data: {
        username: `ctv_${TAG}`,
        email: `ctv_${TAG}@example.com`,
        balance: 0,
        isAffiliate: true,
        affiliateCode: `CTV_${TAG.slice(-6).toUpperCase()}`,
        totalCommission: 200000,
        totalAffOrders: 5,
      },
    });
    ctvUserId = ctv.id;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  afterAll(async () => {
    await prisma.withdrawalRequest.deleteMany({ where: { userId: { in: [userId, ctvUserId] } } });
    await prisma.walletTransaction.deleteMany({ where: { userId: { in: [userId, ctvUserId] } } });
    await prisma.paymentTransaction.deleteMany({ where: { content: { contains: TAG } } });
    await prisma.order.deleteMany({ where: { userId: { in: [userId, ctvUserId] } } });
    await prisma.coupon.deleteMany({ where: { code: { contains: TAG.slice(-5).toUpperCase() } } });
    await prisma.productItem.deleteMany({ where: { product: { categoryId } } });
    await prisma.orderItem.deleteMany({ where: { product: { categoryId } } });
    await prisma.product.deleteMany({ where: { categoryId } });
    await prisma.supplier.deleteMany({ where: { id: { in: [supplierId, altSupplierId] } } });
    await prisma.user.deleteMany({ where: { id: { in: [userId, ctvUserId] } } });
    await prisma.category.deleteMany({ where: { id: categoryId } });
  });

  it("preserves isAutoSync=true and sets priceLock=true when updating price on HTTP API product", async () => {
    const res = await updateProductPrice(productSlug, 89000, 75000);
    expect(res.success).toBe(true);

    const mapping = await prisma.supplierProductMapping.findUnique({
      where: { productId },
    });
    expect(mapping?.isAutoSync).toBe(true);
    expect(mapping?.markupValue).toBe(89000 - 26000);
    const cfg = JSON.parse(mapping?.customConfig || "{}");
    expect(cfg.priceLock).toBe(true);
    expect(cfg.retailPrice).toBe(89000);
    expect(cfg.resellerPrice).toBe(75000);
  });

  it("configures splitOrder & failover alternativeSuppliers and masks supplier apiKey in list_suppliers", async () => {
    const cfgRes: any = await executeAssistantHubAction("configure_product_advanced", {
      product_query: productSlug,
      split_enabled: true,
      split_chunk_size: 10,
      split_min_chunk: 5,
      split_max_chunk: 500,
      add_alt_supplier_code: `ALT_${TAG}`.toUpperCase(),
      add_alt_product_code: "alt_999",
      add_alt_price: 25000,
    });
    expect(cfgRes.success).toBe(true);
    expect(cfgRes.customConfig.splitOrder.chunkSize).toBe(10);
    expect(cfgRes.customConfig.alternativeSuppliers).toHaveLength(1);

    const supList: any = await executeAssistantHubAction("list_suppliers", {});
    expect(supList.success).toBe(true);
    const ourSup = supList.suppliers.find((s: any) => s.id === supplierId);
    expect(ourSup).toBeDefined();
    expect(ourSup.apiKey).toBeUndefined();
  });

  it("approves and rejects CTV withdrawal requests with atomic wallet refund", async () => {
    const w1 = await prisma.withdrawalRequest.create({
      data: {
        withdrawalCode: `WTH1_${TAG.slice(-4)}`.toUpperCase(),
        userId: ctvUserId,
        amount: 100000,
        bankName: "MBBank",
        accountNumber: "0987654321",
        accountName: "NGUYEN VAN CTV",
        status: WithdrawalStatus.PENDING,
      },
    });
    const w2 = await prisma.withdrawalRequest.create({
      data: {
        withdrawalCode: `WTH2_${TAG.slice(-4)}`.toUpperCase(),
        userId: ctvUserId,
        amount: 80000,
        bankName: "VCB",
        accountNumber: "0123456789",
        accountName: "NGUYEN VAN CTV",
        status: WithdrawalStatus.PENDING,
      },
    });

    const listRes: any = await executeAssistantHubAction("list_withdrawals", { status: "PENDING" });
    expect(listRes.success).toBe(true);
    expect(listRes.text).toContain(w1.withdrawalCode);

    const approveRes: any = await executeAssistantHubAction("resolve_withdrawal", {
      withdrawal_code: w1.withdrawalCode,
      decision: "APPROVE",
    });
    expect(approveRes.success).toBe(true);
    const w1After = await prisma.withdrawalRequest.findUnique({ where: { id: w1.id } });
    expect(w1After?.status).toBe(WithdrawalStatus.APPROVED);

    const rejectRes: any = await executeAssistantHubAction("resolve_withdrawal", {
      withdrawal_code: w2.withdrawalCode,
      decision: "REJECT",
      note: "Sai STK",
    });
    expect(rejectRes.success).toBe(true);
    const ctvAfter = await prisma.user.findUnique({ where: { id: ctvUserId } });
    expect(ctvAfter?.balance).toBe(80000);

    const refundTx = await prisma.walletTransaction.findFirst({
      where: { userId: ctvUserId, referenceId: w2.withdrawalCode },
    });
    expect(refundTx?.type).toBe(WalletTransactionType.REFUND);
    expect(refundTx?.amount).toBe(80000);
  });

  it("searches users and adjusts customer wallet balance (+ and -)", async () => {
    const searchRes: any = await executeAssistantHubAction("search_users", {
      search: `buyer_${TAG}`,
    });
    expect(searchRes.success).toBe(true);
    expect(searchRes.users).toHaveLength(1);

    const addRes: any = await executeAssistantHubAction("adjust_user_balance", {
      user_query: `buyer_${TAG}`,
      amount: 30000,
      reason: "Thưởng sự kiện",
    });
    expect(addRes.success).toBe(true);
    expect(addRes.user.balance).toBe(80000);

    const subRes: any = await executeAssistantHubAction("adjust_user_balance", {
      user_query: `buyer_${TAG}@example.com`,
      amount: -20000,
      reason: "Thu hồi nhầm",
    });
    expect(subRes.success).toBe(true);
    expect(subRes.user.balance).toBe(60000);
  });

  it("manually confirms an unpaid LOCAL_STOCK order and refunds a PAID order back to wallet", async () => {
    const localProd = await prisma.product.create({
      data: {
        title: `Local Key ${TAG}`,
        slug: `local-${TAG}`,
        description: "Local key",
        price: 49000,
        categoryId,
        fulfillmentType: "LOCAL_STOCK",
        items: {
          create: [{ secretContent: "KEY-LOCAL-999", status: "AVAILABLE" }],
        },
      },
    });

    const ordCode = `ORD${Date.now().toString().slice(-6)}`;
    const order = await prisma.order.create({
      data: {
        orderCode: ordCode,
        userId,
        totalAmount: 49000,
        subtotalAmount: 49000,
        status: OrderStatus.PENDING,
        expiresAt: new Date(Date.now() + 600000),
        orderItems: {
          create: [{ productId: localProd.id, price: 49000, quantity: 1 }],
        },
      },
    });

    const confirmRes: any = await executeAssistantHubAction("manual_confirm_order", {
      order_code: ordCode,
      note: "Khách CK thiếu mã đơn",
    });
    expect(confirmRes.success).toBe(true);

    const paidOrder = await prisma.order.findUnique({
      where: { id: order.id },
      include: { deliveredItems: true },
    });
    expect(paidOrder?.status).toBe(OrderStatus.PAID);
    expect(paidOrder?.deliveredItems).toHaveLength(1);

    const balBefore = (await prisma.user.findUnique({ where: { id: userId } }))!.balance;
    const refundRes: any = await executeAssistantHubAction("refund_order_to_wallet", {
      order_code: ordCode,
      reason: "Khách đổi gói",
    });
    expect(refundRes.success).toBe(true);
    const balAfter = (await prisma.user.findUnique({ where: { id: userId } }))!.balance;
    expect(balAfter).toBe(balBefore + 49000);

    await prisma.paymentTransaction.deleteMany({ where: { orderId: order.id } });
  });

  it("creates, toggles, and deletes coupons and deletes unused products cleanly", async () => {
    const cpnCode = `SALE_${TAG.slice(-5).toUpperCase()}`;
    const created: any = await executeAssistantHubAction("create_coupon", {
      code: cpnCode,
      type: "PERCENT",
      value: 10,
      max_discount: 50000,
      usage_limit: 20,
    });
    expect(created.success).toBe(true);

    const disabled: any = await executeAssistantHubAction("manage_coupon", {
      code: cpnCode,
      operation: "DISABLE",
    });
    expect(disabled.coupon.isActive).toBe(false);

    const deletedCpn: any = await executeAssistantHubAction("manage_coupon", {
      code: cpnCode,
      operation: "DELETE",
    });
    expect(deletedCpn.success).toBe(true);

    const tempProd = await prisma.product.create({
      data: {
        title: `Temp Delete ${TAG}`,
        slug: `temp-del-${TAG}`,
        description: "Delete me",
        price: 19000,
        categoryId,
      },
    });
    const delProdRes: any = await executeAssistantHubAction("delete_product", {
      product_query: tempProd.slug,
    });
    expect(delProdRes.success).toBe(true);
    expect(delProdRes.softDeleted).toBe(false);
    expect(await prisma.product.findUnique({ where: { id: tempProd.id } })).toBeNull();
  });

  it("executes multiple function calls returned in a single Gemini AI turn", async () => {
    vi.stubEnv("GEMINI_API_KEY", "mock-gemini-key");
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        candidates: [
          {
            content: {
              parts: [
                {
                  functionCall: {
                    name: "toggle_product_status",
                    args: { product_name: productSlug, is_active: false },
                  },
                },
                {
                  functionCall: {
                    name: "list_affiliates",
                    args: { search: `ctv_${TAG}` },
                  },
                },
              ],
            },
          },
        ],
      }),
    } as Response);

    const reply = await processAdminMessageWithAI("tắt sản phẩm và xem CTV");
    expect(reply).toContain("TẠM DỪNG / ẨN");
    expect(reply).toContain("DANH SÁCH CỘNG TÁC VIÊN");

    const afterToggle = await prisma.product.findUnique({ where: { id: productId } });
    expect(afterToggle?.isActive).toBe(false);
  });

  it("discovers and auto-publishes genuine new retail API products while filtering junk & raw mail", async () => {
    const altCode = `ALT_${TAG}`.toUpperCase();
    vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => ({
        success: true,
        products: [
          { productId: "junk_1", name: "test api", price: { amount: 100 }, availability: { available: 10 } },
          { productId: "raw_mail_1", name: "Hotmail Trusted OAuth2 Live 12M", price: { amount: 250 }, availability: { available: 500 } },
          { productId: `spot_${TAG}`, name: "🔥 [CDK] Link kích hoạt Spotify Premium 3 Tháng NCC DKey BHF", price: { amount: 19000 }, availability: { available: 25 } },
        ],
      }),
    } as Response);

    const previewScan: any = await executeAssistantHubAction("discover_new_products", {
      supplier_query: altCode,
      auto_publish: false,
    });
    expect(previewScan.success).toBe(true);
    expect(previewScan.totalCandidates).toBe(1);
    expect(previewScan.candidates[0].cleanTitle).toContain("Spotify Premium 3 Tháng");
    expect(previewScan.candidates[0].cleanTitle).not.toMatch(/DKey|\[CDK\]|🔥/i);

    const autoPub: any = await executeAssistantHubAction("discover_new_products", {
      supplier_query: altCode,
      auto_publish: true,
    });
    expect(autoPub.success).toBe(true);
    expect(autoPub.publishedCount).toBe(1);
    const createdId = autoPub.publishedProducts[0].id;
    const dbProd = await prisma.product.findUnique({
      where: { id: createdId },
      include: { supplierMapping: true },
    });
    expect(dbProd?.isActive).toBe(true);
    expect((dbProd?.price || 0) % 1000).toBe(0);
    expect(dbProd?.price).toBeGreaterThanOrEqual(39000);
    const cfg = JSON.parse(dbProd?.supplierMapping?.customConfig || "{}");
    expect(cfg.priceLock).toBe(true);
    expect(dbProd?.supplierMapping?.isAutoSync).toBe(true);

    await prisma.supplierProductMapping.deleteMany({ where: { productId: createdId } });
    await prisma.product.delete({ where: { id: createdId } });
  });

  it("enforces logical sibling price floor so cheap longer tiers never undercut shorter tiers", () => {
    const floor = computeLogicalSiblingPriceFloor(
      "Link Kích Hoạt Spotify Premium 3 Tháng Chính Chủ",
      [
        { title: "Tài Khoản Spotify Premium 1 Tháng (Bảo Hành Full)", slug: "spotify-premium-1-thang-bhf", price: 79000 },
        { title: "Slot Canva Pro 12 Tháng Chính Chủ", slug: "canva-pro-12-thang-slot", price: 149000 },
      ]
    );
    expect(floor).toBeGreaterThanOrEqual(94000);
  });
});
