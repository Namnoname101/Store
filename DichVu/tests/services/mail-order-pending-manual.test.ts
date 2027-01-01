import { createAdminSessionToken, ADMIN_COOKIE_NAME } from "@/lib/admin-auth";
import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";
import { NextRequest } from "next/server";
import {
  prisma,
  OrderStatus,
  FulfillmentType,
  UpstreamStatus,
  MarkupType,
} from "@/lib/prisma";
import { KhoMmoAdapter } from "@/services/suppliers/adapters/khommo.adapter";
import {
  registerSupplierAdapter,
  resetAdapterRegistry,
} from "@/services/suppliers/adapter.registry";
import { fulfillOrderViaUpstream } from "@/services/upstream-fulfillment.service";
import { ISupplierAdapter } from "@/services/suppliers/supplier-adapter.interface";
import { POST as setPendingManualRoute } from "@/app/api/admin/orders/[orderId]/set-pending-manual/route";
import {
  GET as getRefundRequest,
  POST as postRefundRequest,
} from "@/app/api/orders/[orderCode]/refund-request/route";

let __cachedAdminCookie = "";
async function __getAdminCookieHeader() {
  if (!__cachedAdminCookie) {
    __cachedAdminCookie = `${ADMIN_COOKIE_NAME}=${await createAdminSessionToken()}`;
  }
  return __cachedAdminCookie;
}

describe("Mail/Family Upgrade Pending Manual & KhoMmo Idempotency", () => {
  const TEST_SUPPLIER_CODE = "TEST_MAIL_KHOMMO";
  const TEST_SUPPLIER_TYPE = "TEST_MAIL_KHOMMO_TYPE";
  const TEST_CAT_SLUG = "test-mail-upgrade-cat";
  const TEST_PROD_SLUG = "gemini-pro-5tb-1-nam-slot-chinh-chu-test";
  const TEST_EMAIL = "mail-upgrade-test@example.com";

  let categoryId: string;
  let supplierId: string;
  let productId: string;

  beforeAll(async () => {
    await prisma.orderItem.deleteMany({
      where: { product: { slug: TEST_PROD_SLUG } },
    });
    await prisma.order.deleteMany({
      where: { customerEmail: TEST_EMAIL },
    });
    await prisma.supplierProductMapping.deleteMany({
      where: { supplier: { code: TEST_SUPPLIER_CODE } },
    });
    await prisma.supplier.deleteMany({
      where: { code: TEST_SUPPLIER_CODE },
    });
    await prisma.product.deleteMany({
      where: { slug: TEST_PROD_SLUG },
    });
    await prisma.category.deleteMany({
      where: { slug: TEST_CAT_SLUG },
    });

    const cat = await prisma.category.create({
      data: { name: "Test Mail Upgrade", slug: TEST_CAT_SLUG },
    });
    categoryId = cat.id;

    const sup = await prisma.supplier.create({
      data: {
        name: "Test KhoMMO Mail Supplier",
        code: TEST_SUPPLIER_CODE,
        type: TEST_SUPPLIER_TYPE,
        baseUrl: "https://api.khommo.vn/api/partner/v1",
        apiKey: "test-key",
        isActive: true,
      },
    });
    supplierId = sup.id;

    const prod = await prisma.product.create({
      data: {
        title: "Slot Gemini Pro & Google One 5TB Hạn 1 Năm (Nâng Mail Chính Chủ) - Test",
        slug: TEST_PROD_SLUG,
        description: "Test product",
        price: 129000,
        categoryId,
        type: "ACCOUNT",
        fulfillmentType: FulfillmentType.API_DROPSHIP,
        isActive: true,
      },
    });
    productId = prod.id;

    await prisma.supplierProductMapping.create({
      data: {
        productId,
        supplierId,
        supplierProductCode: "3087",
        supplierPrice: 66500,
        supplierStock: 10,
        markupType: MarkupType.FIXED_AMOUNT,
        markupValue: 62500,
        isAutoSync: false,
      },
    });
  });

  afterAll(async () => {
    resetAdapterRegistry();
    await prisma.orderItem.deleteMany({
      where: { product: { slug: TEST_PROD_SLUG } },
    });
    await prisma.order.deleteMany({
      where: { customerEmail: TEST_EMAIL },
    });
    await prisma.supplierProductMapping.deleteMany({
      where: { supplier: { code: TEST_SUPPLIER_CODE } },
    });
    await prisma.supplier.deleteMany({
      where: { code: TEST_SUPPLIER_CODE },
    });
    await prisma.product.deleteMany({
      where: { slug: TEST_PROD_SLUG },
    });
    await prisma.category.deleteMany({
      where: { slug: TEST_CAT_SLUG },
    });
  });

  it("KhoMmoAdapter generates deterministic valid 8-128 char Idempotency-Key and sends header on purchase", async () => {
    const adapter = new KhoMmoAdapter();
    const key1 = adapter.generateIdempotencyKey("ORD466880_1");
    const key2 = adapter.generateIdempotencyKey("ORD466880_1");
    const key3 = adapter.generateIdempotencyKey("ORD466880_2");

    expect(key1).toBe(key2);
    expect(key1).not.toBe(key3);
    expect(key1.length).toBeGreaterThanOrEqual(8);
    expect(key1.length).toBeLessThanOrEqual(128);

    const prevNodeEnv = process.env.NODE_ENV;
    const prevVitest = process.env.VITEST;
    const prevCi = process.env.CI;
    const prevJestWorkerId = process.env.JEST_WORKER_ID;
    const fetchSpy = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        ok: true,
        data: { orderNo: "KMO123", deliveryContent: "https://activate.example.com" },
      }),
    });
    const origFetch = global.fetch;

    try {
      (process.env as any).NODE_ENV = "production";
      delete process.env.VITEST;
      delete process.env.CI;
      delete process.env.JEST_WORKER_ID;
      global.fetch = fetchSpy as any;

      const res = await adapter.buyProduct(
        { baseUrl: "https://api.khommo.vn/api/partner/v1", apiKey: "brk_test" },
        "3087",
        1,
        "ORD466880_test"
      );

      expect(res.success).toBe(true);
      expect(fetchSpy).toHaveBeenCalledTimes(1);
      const [, init] = fetchSpy.mock.calls[0];
      expect(init.headers["Idempotency-Key"]).toBe(
        adapter.generateIdempotencyKey("ORD466880_test")
      );
    } finally {
      (process.env as any).NODE_ENV = prevNodeEnv;
      if (prevVitest === undefined) delete process.env.VITEST;
      else process.env.VITEST = prevVitest;
      if (prevCi === undefined) delete process.env.CI;
      else process.env.CI = prevCi;
      if (prevJestWorkerId === undefined) delete process.env.JEST_WORKER_ID;
      else process.env.JEST_WORKER_ID = prevJestWorkerId;
      global.fetch = origFetch;
    }
  });

  it("fulfillOrderViaUpstream sets PENDING_MANUAL instead of FAILED for mail-upgrade slot products", async () => {
    const failingAdapter: ISupplierAdapter = {
      checkBalance: async () => 0,
      fetchProductInfo: async (_c, code) => ({
        supplierProductCode: code,
        name: "Slot",
        price: 66500,
        inStock: 10,
      }),
      buyProduct: async () => ({
        success: false,
        deliveredKeys: [],
        error: "Thiếu Idempotency-Key hợp lệ",
      }),
    };
    registerSupplierAdapter(TEST_SUPPLIER_TYPE, failingAdapter);

    const order = await prisma.order.create({
      data: {
        orderCode: `ORD_MAIL_FALLBACK_${Date.now()}`,
        customerEmail: TEST_EMAIL,
        totalAmount: 129000,
        status: OrderStatus.PAID,
        paidAt: new Date(),
        expiresAt: new Date(Date.now() + 600000),
        orderItems: {
          create: [{ productId, price: 129000, quantity: 1 }],
        },
      },
    });

    const result = await fulfillOrderViaUpstream(order.id);
    expect(result.status).toBe(UpstreamStatus.PENDING_MANUAL);

    const updated = await prisma.order.findUnique({ where: { id: order.id } });
    expect(updated?.upstreamStatus).toBe(UpstreamStatus.PENDING_MANUAL);
    expect(updated?.upstreamError).toBeNull();
  });

  it("POST /api/admin/orders/[orderId]/set-pending-manual moves FAILED paid order to PENDING_MANUAL", async () => {
    const order = await prisma.order.create({
      data: {
        orderCode: `ORD_MANUAL_SWITCH_${Date.now()}`,
        customerEmail: TEST_EMAIL,
        totalAmount: 129000,
        status: OrderStatus.PAID,
        upstreamStatus: UpstreamStatus.FAILED,
        upstreamError: "Cần Chủ sở hữu xử lý: Lỗi tạm thời",
        paidAt: new Date(),
        expiresAt: new Date(Date.now() + 600000),
      },
    });

    const req = new NextRequest(
      `http://localhost:3000/api/admin/orders/${order.orderCode}/set-pending-manual`,
      {
        method: "POST",
        headers: { cookie: await __getAdminCookieHeader(), "Content-Type": "application/json" },
        body: JSON.stringify({ note: "Đang đợi thêm vào Google Family" }),
      }
    );

    const res = await setPendingManualRoute(req, {
      params: { orderId: order.orderCode },
    });
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.success).toBe(true);
    expect(data.order.upstreamStatus).toBe(UpstreamStatus.PENDING_MANUAL);
    expect(data.order.upstreamError).toBeNull();
  });

  it("refund-request respects 60-minute waiting guard for PENDING_MANUAL orders", async () => {
    const order = await prisma.order.create({
      data: {
        orderCode: `ORD_MANUAL_WAIT_${Date.now()}`,
        customerEmail: TEST_EMAIL,
        totalAmount: 129000,
        status: OrderStatus.PAID,
        upstreamStatus: UpstreamStatus.PENDING_MANUAL,
        paidAt: new Date(Date.now() - 35 * 60 * 1000), // 35 mins ago (< 60 mins)
        createdAt: new Date(Date.now() - 35 * 60 * 1000),
        expiresAt: new Date(Date.now() + 600000),
      },
    });

    const getReq = new Request(
      `http://localhost:3000/api/orders/${order.orderCode}/refund-request?token=${order.accessToken}`
    );
    const getRes = await getRefundRequest(getReq, {
      params: { orderCode: order.orderCode },
    });
    const getData = await getRes.json();
    expect(getRes.status).toBe(200);
    expect(getData.canRequestRefund).toBe(false);
    expect(getData.remainingSeconds).toBeGreaterThan(20 * 60);

    const postReq = new Request(
      `http://localhost:3000/api/orders/${order.orderCode}/refund-request?token=${order.accessToken}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bankName: "MBBank",
          accountNumber: "0987654321",
          accountName: "NGUYEN VAN A",
        }),
      }
    );
    const postRes = await postRefundRequest(postReq, {
      params: { orderCode: order.orderCode },
    });
    expect(postRes.status).toBe(400);
    const postData = await postRes.json();
    expect(postData.error).toContain("60 phút");
  });
});
