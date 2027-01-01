import { describe, it, expect, beforeEach, afterAll, vi } from "vitest";
import { NextRequest } from "next/server";
import prisma from "@/lib/prisma";
import { POST as createOrderRoute } from "@/app/api/orders/route";
import { createOrder } from "@/services/order.service";
import { getAvailableStockCount } from "@/services/inventory.service";
import { createUserSessionToken, USER_COOKIE_NAME } from "@/lib/user-auth";
import { buildSlotInviteNote } from "@/lib/slot-invite";

vi.mock("@/services/live-stock.service", () => ({
  invalidateLiveStockCache: vi.fn(),
  getLiveProductStock: vi.fn().mockResolvedValue({
    productId: "mock",
    slug: "gemini-pro-5tb-1-nam-slot-chinh-chu",
    title: "Slot Gemini Pro & Google One 5TB Hạn 1 Năm (Nâng Mail Chính Chủ) - BH 3 Tháng",
    stockCount: 25,
    localStock: 0,
    supplierStock: 25,
    isAvailable: true,
    lastCheckedAt: new Date().toISOString(),
    fromCache: true,
  }),
}));

describe("Gemini Pro 5TB Slot Email Input & Order Validation", () => {
  const TEST_CAT_SLUG = "test-slot-invite-cat";
  const TEST_PROD_SLUG = "gemini-pro-5tb-1-nam-slot-chinh-chu";
  const TEST_USER_NAME = "slot_invite_buyer_test";
  const TEST_SUPPLIER_CODE = "TEST_SLOT_CANBOSO";

  let productId: string;
  let userId: string;
  let sessionToken: string;

  async function cleanup() {
    await prisma.paymentIntent.deleteMany({
      where: { order: { orderItems: { some: { product: { slug: TEST_PROD_SLUG } } } } },
    });
    await prisma.orderItem.deleteMany({
      where: { product: { slug: TEST_PROD_SLUG } },
    });
    await prisma.order.deleteMany({
      where: { user: { username: TEST_USER_NAME } },
    });
    await prisma.supplierProductMapping.deleteMany({
      where: { product: { slug: TEST_PROD_SLUG } },
    });
    await prisma.productItem.deleteMany({
      where: { product: { slug: TEST_PROD_SLUG } },
    });
    await prisma.product.deleteMany({
      where: { slug: TEST_PROD_SLUG },
    });
    await prisma.supplier.deleteMany({
      where: { code: TEST_SUPPLIER_CODE },
    });
    await prisma.category.deleteMany({
      where: { slug: TEST_CAT_SLUG },
    });
    await prisma.user.deleteMany({
      where: { username: TEST_USER_NAME },
    });
  }

  beforeEach(async () => {
    await cleanup();

    const user = await prisma.user.create({
      data: {
        username: TEST_USER_NAME,
        email: "registered-account@gmail.com",
        passwordHash: "dummy",
      },
    });
    userId = user.id;

    sessionToken = await createUserSessionToken({
      userId: user.id,
      username: user.username!,
      role: "CUSTOMER",
    });

    const cat = await prisma.category.create({
      data: { name: "AI Tool Test", slug: TEST_CAT_SLUG },
    });

    const supplier = await prisma.supplier.create({
      data: {
        name: "Test Canboso",
        code: TEST_SUPPLIER_CODE,
        type: "CANBOSO_BUYER",
        baseUrl: "https://canboso.com",
        apiKey: "test-key",
        isActive: true,
      },
    });

    const prod = await prisma.product.create({
      data: {
        title: "Slot Gemini Pro & Google One 5TB Hạn 1 Năm (Nâng Mail Chính Chủ) - BH 3 Tháng",
        slug: TEST_PROD_SLUG,
        description: "Test Gemini 5TB Slot",
        price: 129000,
        categoryId: cat.id,
        type: "ACCOUNT",
        fulfillmentType: "API_DROPSHIP",
        isActive: true,
      },
    });
    productId = prod.id;

    await prisma.supplierProductMapping.create({
      data: {
        productId: prod.id,
        supplierId: supplier.id,
        supplierProductCode: "6ae8666b5edeecad99c77919",
        supplierPrice: 80000,
        supplierStock: 25,
        markupType: "FIXED_AMOUNT",
        markupValue: 49000,
      },
    });
  });

  afterAll(async () => {
    await cleanup();
  });

  it("tracks real supplier stock instead of returning hardcoded 999 for gemini-pro-5tb-1-nam-slot-chinh-chu", async () => {
    const stock = await getAvailableStockCount(productId);
    expect(stock).toBe(25);
  });

  it("rejects POST /api/orders when logged-in user does not input an upgrade email (no silent fallback to registered email)", async () => {
    const req = new NextRequest("http://localhost:3000/api/orders", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-forwarded-for": "10.0.0.51",
        Cookie: `${USER_COOKIE_NAME}=${sessionToken}`,
      },
      body: JSON.stringify({
        customerEmail: null,
        items: [{ productId, quantity: 1 }],
      }),
    });

    const res = await createOrderRoute(req);
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.error).toContain("Email");
  });

  it("accepts a different upgrade email from the user's registered account email and persists it on order & item", async () => {
    const customUpgradeEmail = "my-custom-upgrade-mail@gmail.com";
    const inviteNote = buildSlotInviteNote(customUpgradeEmail);

    const req = new NextRequest("http://localhost:3000/api/orders", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-forwarded-for": "10.0.0.52",
        Cookie: `${USER_COOKIE_NAME}=${sessionToken}`,
      },
      body: JSON.stringify({
        customerEmail: customUpgradeEmail,
        customerNote: inviteNote,
        items: [{ productId, quantity: 1, customerNote: inviteNote }],
      }),
    });

    const res = await createOrderRoute(req);
    expect(res.status).toBe(201);
    const json = await res.json();
    expect(json.success).toBe(true);

    const savedOrder = await prisma.order.findUnique({
      where: { orderCode: json.order.orderCode },
      include: { orderItems: true },
    });
    expect(savedOrder?.customerEmail).toBe(customUpgradeEmail);
    expect(savedOrder?.customerNote).toBe(inviteNote);
    expect(savedOrder?.orderItems[0]?.customerNote).toBe(inviteNote);
  });

  it("extracts and saves slot email on item when createOrder is called from multi-item cart with item.customerNote only", async () => {
    const cartSlotEmail = "cart-target-slot@gmail.com";
    const order = await createOrder({
      userId,
      customerEmail: null,
      customerNote: `Ghi chú: Mua từ giỏ | ${buildSlotInviteNote(cartSlotEmail)}`,
      items: [
        {
          productId,
          quantity: 1,
          customerNote: buildSlotInviteNote(cartSlotEmail),
        },
      ],
    });

    expect(order.customerEmail).toBe(cartSlotEmail);
    expect(order.orderItems[0]?.customerNote).toBe(buildSlotInviteNote(cartSlotEmail));
  });
});
