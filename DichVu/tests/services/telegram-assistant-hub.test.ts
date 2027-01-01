import { describe, it, expect, beforeAll, afterAll, beforeEach, afterEach, vi } from "vitest";
import { prisma, ItemStatus, OrderStatus, UpstreamStatus } from "@/lib/prisma";
import {
  clearMultiSupplierCatalogCache,
  computeProfitSafeguardAnalysis,
  sanitizeSupplierNotes,
  sanitizeWhiteLabelText,
  searchMultiSupplierCatalog,
} from "@/services/telegram-assistant/multi-supplier-catalog.service";
import { executeAssistantHubAction } from "@/services/telegram-assistant/assistant-hub.service";

describe("Multi-Supplier Versatile Telegram Assistant Hub", () => {
  const createdSupplierIds: string[] = [];
  const createdProductSlugs: string[] = [];
  const createdOrderCodes: string[] = [];
  const createdCategorySlugs: string[] = [];

  beforeAll(async () => {
    clearMultiSupplierCatalogCache();
    await prisma.category.upsert({
      where: { slug: "dich-vu-mxh" },
      update: {},
      create: { name: "Dịch Vụ MXH", slug: "dich-vu-mxh" },
    });

    const supSpecs = [
      {
        code: "TEST_HUB_HACKTIM",
        name: "Test Hub HackTim",
        type: "HACKTIM",
        baseUrl: "https://hacktim.example.com/api/v2",
        apiKey: "ht-key-1",
        apiSecret: "27000",
        isActive: true,
      },
      {
        code: "TEST_HUB_XOAINON",
        name: "Test Hub XoaiNon",
        type: "XOAINON_API",
        baseUrl: "https://xoainon.example.com/api/v1",
        apiKey: "xn-key-1",
        apiSecret: null,
        isActive: true,
      },
      {
        code: "TEST_HUB_DKEY",
        name: "Test Hub DKey",
        type: "CANBOSO_BUYER",
        baseUrl: "https://dkey.example.com",
        apiKey: "dk-key-1",
        apiSecret: null,
        isActive: true,
      },
    ];

    for (const spec of supSpecs) {
      await prisma.supplier.deleteMany({ where: { code: spec.code } });
      const s = await prisma.supplier.create({ data: spec });
      createdSupplierIds.push(s.id);
    }
  });

  afterAll(async () => {
    clearMultiSupplierCatalogCache();
    for (const code of createdOrderCodes) {
      await prisma.order.deleteMany({ where: { orderCode: code } });
    }
    for (const slug of createdProductSlugs) {
      await prisma.productItem.deleteMany({ where: { product: { slug } } });
      await prisma.orderItem.deleteMany({ where: { product: { slug } } });
      await prisma.product.deleteMany({ where: { slug } });
    }
    await prisma.auditLog.deleteMany({
      where: { performedBy: "TELEGRAM_ADMIN" },
    });
    for (const id of createdSupplierIds) {
      await prisma.supplier.deleteMany({ where: { id } });
    }
    for (const cSlug of createdCategorySlugs) {
      await prisma.category.deleteMany({ where: { slug: cSlug } });
    }
  });

  beforeEach(() => {
    clearMultiSupplierCatalogCache();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("sanitizes supplier traces and enforces CTV-safe profit analysis", () => {
    const clean = sanitizeWhiteLabelText("CapCut Pro 30 ngày (Chuẩn NCC DKeyShop) | Shop Xoài Non 🔥");
    expect(clean.toLowerCase()).not.toContain("dkey");
    expect(clean.toLowerCase()).not.toContain("xoài non");
    expect(clean.toLowerCase()).not.toContain("ncc");

    // Safe SMM auto pricing for 20d follow
    const smmAnalysis = computeProfitSafeguardAnalysis({
      supplierCost: 20,
      isSmm: true,
      categoryName: "Dịch Vụ MXH",
      slug: "tang-follow-tiktok-test",
    });
    expect(smmAnalysis.retailPrice).toBeGreaterThanOrEqual(45);
    expect(smmAnalysis.isSafeMargin).toBe(true);
    expect(smmAnalysis.isSafeCtv).toBe(true);
    expect(smmAnalysis.shopNetProfitVnd).toBeGreaterThan(smmAnalysis.ctvCommissionVnd);
    expect(smmAnalysis.warnings).toEqual([]);

    // Safe digital charm pricing ending in .000d
    const digitalAnalysis = computeProfitSafeguardAnalysis({
      supplierCost: 32900,
      isSmm: false,
      categoryName: "Học tập & Thiết kế",
      slug: "capcut-pro-30-ngay-test",
    });
    expect(digitalAnalysis.retailPrice % 1000).toBe(0);
    expect(digitalAnalysis.isSafeMargin).toBe(true);
    expect(digitalAnalysis.isSafeCtv).toBe(true);
    expect(digitalAnalysis.shopNetProfitVnd).toBeGreaterThan(digitalAnalysis.ctvCommissionVnd);

    // Unsafe custom price produces clear CTV & margin warnings
    const unsafe = computeProfitSafeguardAnalysis({
      supplierCost: 20,
      isSmm: true,
      categoryName: "Dịch Vụ MXH",
      slug: "tang-follow-tiktok-test",
      customPrice: 25,
    });
    expect(unsafe.isSafeMargin).toBe(false);
    expect(unsafe.isSafeCtv).toBe(false);
    expect(unsafe.warnings.length).toBe(2);
  });

  it("searches across multiple suppliers concurrently, sorts cheapest in-stock first, and tolerates supplier failures", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("hacktim.example.com")) {
        return new Response(
          JSON.stringify([
            {
              service: 6943,
              name: "TikTok Followers |Tây Hiếm tụt | 5K/Ngày 🔥",
              category: "TikTok",
              rate: 0.704476,
              min: 10,
              max: 12000,
              refill: false,
              cancel: true,
            },
          ]),
          { status: 200 }
        );
      }
      if (url.includes("xoainon.example.com")) {
        return new Response(
          JSON.stringify({
            data: [
              {
                id: "local_35",
                title: "CapCut Pro 30 Ngày BHF",
                in_stock: true,
                variants: [{ available_quantity: 12, prices: { vnd: 32900 } }],
              },
            ],
          }),
          { status: 200 }
        );
      }
      if (url.includes("dkey.example.com")) {
        return new Response(
          JSON.stringify({
            success: true,
            products: [{ productId: "dk-cc-30", name: "CapCut Pro 30 Ngày DKey", price: { amount: 43000 }, availability: { available: 8 } }],
          }),
          { status: 200 }
        );
      }
      return new Response("Not found", { status: 404 });
    });

    const capcutSearch = await searchMultiSupplierCatalog({
      query: "capcut 30",
      supplierQuery: "test_hub",
      limit: 10,
    });
    expect(capcutSearch.items.length).toBe(2);
    expect(capcutSearch.items[0].supplierCode).toBe("TEST_HUB_XOAINON");
    expect(capcutSearch.items[0].costVnd).toBe(32900);
    expect(capcutSearch.items[1].supplierCode).toBe("TEST_HUB_DKEY");
    expect(capcutSearch.items[1].costVnd).toBe(43000);

    // Even if one supplier throws HTTP 500, other supplier results still return
    clearMultiSupplierCatalogCache();
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("dkey.example.com")) {
        return new Response("Busy", { status: 503 });
      }
      if (url.includes("xoainon.example.com")) {
        return new Response(
          JSON.stringify({
            data: [
              {
                id: "local_35",
                title: "CapCut Pro 30 Ngày BHF",
                in_stock: true,
                variants: [{ available_quantity: 12, prices: { vnd: 32900 } }],
              },
            ],
          }),
          { status: 200 }
        );
      }
      return new Response(JSON.stringify([]), { status: 200 });
    });

    const partialRes = await searchMultiSupplierCatalog({
      query: "capcut 30",
      supplierQuery: "test_hub",
    });
    expect(partialRes.items.length).toBe(1);
    expect(partialRes.supplierErrors.some((e) => e.code === "TEST_HUB_DKEY")).toBe(true);
  });

  it("supports preview -> edit draft -> publish, supplier re-binding, stock import, and order manual fulfill", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("hacktim.example.com")) {
        return new Response(
          JSON.stringify([
            {
              service: 6943,
              name: "TikTok Followers |Tây Hiếm tụt | 5K/Ngày 🔥",
              category: "TikTok",
              rate: 0.704476,
              min: 10,
              max: 12000,
              refill: false,
              cancel: true,
            },
          ]),
          { status: 200 }
        );
      }
      if (url.includes("xoainon.example.com")) {
        return new Response(
          JSON.stringify({
            data: [{ id: "local_35", title: "CapCut Pro 30 Ngày BHF", price_vnd: 32900, available_quantity: 15 }],
          }),
          { status: 200 }
        );
      }
      return new Response(JSON.stringify({ success: true, products: [] }), { status: 200 });
    });

    // 1. Preview SMM draft from HackTim
    const previewRes: any = await executeAssistantHubAction("preview_add_product", {
      supplier_query: "TEST_HUB_HACKTIM",
      supplier_product_code: "6943",
      custom_slug: "tang-follow-tiktok-hub-test-6943",
    });
    expect(previewRes.success).toBe(true);
    expect(previewRes.draft.analysis.supplierCost).toBe(20);
    expect(previewRes.draft.price).toBeGreaterThanOrEqual(45);
    expect(previewRes.keyboard.inline_keyboard[0][0].callback_data).toContain("draft_publish:");

    // 2. Edit draft price before publishing
    const editedRes: any = await executeAssistantHubAction("edit_draft", {
      draft_id: previewRes.draft.draftId,
      price: 49,
      title: "Tăng Follower TikTok Tây Hub Test",
    });
    expect(editedRes.draft.price).toBe(49);
    expect(editedRes.draft.title).toBe("Tăng Follower TikTok Tây Hub Test");

    // 3. Publish draft
    const pubRes: any = await executeAssistantHubAction("publish_draft", {
      draft_id: previewRes.draft.draftId,
    });
    createdProductSlugs.push(pubRes.product.slug);
    expect(pubRes.product.price).toBe(49);
    expect(pubRes.mapping.supplierProductCode).toBe("6943");

    // 4. Create a manual local-stock product and import keys via Telegram action
    const manualPreview: any = await executeAssistantHubAction("preview_add_product", {
      supplier_query: "MANUAL",
      custom_title: "Tài Khoản Test Hub Manual",
      custom_slug: "manual-hub-test-item",
      custom_price: 99000,
      cost_vnd: 40000,
    });
    const manualPub: any = await executeAssistantHubAction("publish_draft", {
      draft_id: manualPreview.draft.draftId,
    });
    createdProductSlugs.push(manualPub.product.slug);

    const stockRes: any = await executeAssistantHubAction("add_stock_keys", {
      product_query: "manual-hub-test-item",
      keys_text: "KEY-ONE-111\nKEY-TWO-222",
    });
    expect(stockRes.added).toBe(2);
    expect(stockRes.totalAvailable).toBe(2);

    // 5. Re-bind manual product to XoaiNon API supplier
    const bindRes: any = await executeAssistantHubAction("bind_product_supplier", {
      product_query: "manual-hub-test-item",
      supplier_query: "TEST_HUB_XOAINON",
      supplier_product_code: "35",
      new_price: 79000,
    });
    expect(bindRes.success).toBe(true);
    const rebound = await prisma.product.findUnique({
      where: { id: manualPub.product.id },
      include: { supplierMapping: true },
    });
    expect(rebound?.price).toBe(79000);
    expect(rebound?.supplierMapping?.supplierProductCode).toBe("local_35");

    // 6. List attention orders & manually fulfill an order
    const testOrderCode = `ORDHUB${Date.now().toString().slice(-6)}`;
    createdOrderCodes.push(testOrderCode);
    await prisma.order.create({
      data: {
        orderCode: testOrderCode,
        customerEmail: "hubtest@example.com",
        totalAmount: 79000,
        subtotalAmount: 79000,
        status: OrderStatus.PAID,
        paidAt: new Date(),
        expiresAt: new Date(Date.now() + 30 * 60 * 1000),
        upstreamStatus: UpstreamStatus.PENDING_MANUAL,
        orderItems: {
          create: [{ productId: manualPub.product.id, price: 79000, quantity: 1 }],
        },
      },
    });

    const listOrdRes: any = await executeAssistantHubAction("list_orders", {
      filter: "pending_manual",
    });
    expect(listOrdRes.orders.some((o: any) => o.orderCode === testOrderCode)).toBe(true);

    const fulfillRes: any = await executeAssistantHubAction("manual_fulfill_order", {
      order_code: testOrderCode,
      secrets: "DELIVERED-ACC-XYZ",
      note: "Giao test hub",
    });
    expect(fulfillRes.success).toBe(true);

    const finishedOrd = await prisma.order.findUnique({
      where: { orderCode: testOrderCode },
      include: { deliveredItems: true },
    });
    expect(finishedOrd?.upstreamStatus).toBe(UpstreamStatus.COMPLETED);
    expect(finishedOrd?.deliveredItems.length).toBe(1);
    expect(finishedOrd?.deliveredItems[0].status).toBe(ItemStatus.SOLD);
  });

  it("automatically extracts and white-labels detailed supplier notes & warranty policy on draft publish", async () => {
    const rawSupplierNotes = [
      "Mua trực tiếp từ @hthang_storebot",
      "web : tele.nghimmo.com",
      "🔑 Định dạng: Mail | Pass (Giao tự động)",
      "• Bảo hành 1 đổi 1 trong 24h đầu",
      "• TUYỆT ĐỐI KHÔNG bấm hủy gói (Cancel Subscription) để tránh bị quét.",
      "• Không đăng nhập trên app Cursor và Grok bot; nhắn tin trực tiếp Admin Shop Xoài Non nếu lỗi.",
      "Hướng dẫn sử dụng: https://docs.google.com/document/d/private-supplier-doc/edit",
    ].join("\n");

    const cleanedNotes = sanitizeSupplierNotes(rawSupplierNotes);
    expect(cleanedNotes.length).toBe(4);
    const joined = cleanedNotes.join("\n").toLowerCase();
    expect(joined).not.toContain("@hthang_storebot");
    expect(joined).not.toContain("nghimmo");
    expect(joined).not.toContain("docs.google.com");
    expect(joined).not.toContain("xoài non");
    expect(joined).toContain("định dạng: mail · pass");
    expect(joined).toContain("bảo hành 1 đổi 1 trong 24h đầu");
    expect(joined).toContain("không bấm hủy gói");

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("xoainon.example.com/api/v1/products/local_78")) {
        return new Response(
          JSON.stringify({
            data: {
              id: "local_78",
              title: "Grok Premium 14 - 24 ngày (BH 1D)",
              description: rawSupplierNotes,
              in_stock: true,
              variants: [
                {
                  id: "local_78",
                  description: rawSupplierNotes,
                  manual_upgrade: false,
                  prices: { vnd: 149000 },
                  available_quantity: 25,
                },
              ],
            },
          }),
          { status: 200 }
        );
      }
      if (url.includes("xoainon.example.com/api/v1/products")) {
        return new Response(
          JSON.stringify({
            data: [
              {
                id: "local_78",
                title: "Grok Premium 14 - 24 ngày (BH 1D)",
                in_stock: true,
                variants: [
                  {
                    id: "local_78",
                    prices: { vnd: 149000 },
                    available_quantity: 25,
                  },
                ],
              },
            ],
          }),
          { status: 200 }
        );
      }
      return new Response(JSON.stringify({ data: [] }), { status: 200 });
    });

    const previewRes: any = await executeAssistantHubAction("preview_add_product", {
      supplier_query: "TEST_HUB_XOAINON",
      supplier_product_code: "local_78",
      custom_slug: "grok-premium-notes-hub-test",
    });
    expect(previewRes.success).toBe(true);
    expect(previewRes.draft.supplierNotes?.length).toBeGreaterThanOrEqual(3);
    expect(previewRes.draft.description).toContain("Lưu ý & Quy định chi tiết của gói dịch vụ:");
    expect(previewRes.draft.description).toContain("TUYỆT ĐỐI KHÔNG bấm hủy gói");
    expect(previewRes.draft.description.toLowerCase()).not.toContain("@hthang_storebot");
    expect(previewRes.draft.description.toLowerCase()).not.toContain("docs.google.com");

    const pubRes: any = await executeAssistantHubAction("publish_draft", {
      draft_id: previewRes.draft.draftId,
    });
    createdProductSlugs.push(pubRes.product.slug);

    expect(pubRes.product.description).toContain("TUYỆT ĐỐI KHÔNG bấm hủy gói");
    const savedCfg = JSON.parse(pubRes.mapping.customConfig || "{}");
    expect(Array.isArray(savedCfg.supplierNotes)).toBe(true);
    expect(savedCfg.supplierNotes.length).toBeGreaterThanOrEqual(3);
    expect(savedCfg.warrantyPolicy).toContain("Bảo hành 1 đổi 1 trong 24h đầu");
  });
});
