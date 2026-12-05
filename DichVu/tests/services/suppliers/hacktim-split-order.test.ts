import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  HackTimAdapter,
  computeSplitOrderChunks,
  resolveSplitOrderConfig,
} from "@/services/suppliers/adapters/hacktim.adapter";
import { SupplierCredentials } from "@/services/suppliers/supplier-adapter.interface";
import { prisma } from "@/lib/prisma";
import {
  fulfillOrderViaUpstream,
  retryUpstreamFulfillment,
} from "@/services/upstream-fulfillment.service";
import { resetAdapterRegistry } from "@/services/suppliers/adapter.registry";

describe("HackTim Split-Order Engine (#6803)", () => {
  let adapter: HackTimAdapter;
  const mockCreds: SupplierCredentials = {
    baseUrl: "https://hacktim.com/api/v2",
    apiKey: "test-hacktim-key",
  };

  beforeEach(() => {
    adapter = new HackTimAdapter("HackTim");
    resetAdapterRegistry();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe("computeSplitOrderChunks", () => {
    it("splits 100 followers into 10 exact chunks of 10", () => {
      const chunks = computeSplitOrderChunks(100, {
        chunkSize: 10,
        minChunk: 5,
        maxChunk: 500,
        maxChunks: 100,
      });
      expect(chunks).toHaveLength(10);
      expect(chunks.every((q) => q === 10)).toBe(true);
      expect(chunks.reduce((a, b) => a + b, 0)).toBe(100);
    });

    it("keeps valid remainders >= minChunk as a separate chunk", () => {
      const chunks = computeSplitOrderChunks(55, {
        chunkSize: 10,
        minChunk: 5,
        maxChunk: 500,
      });
      expect(chunks).toEqual([10, 10, 10, 10, 10, 5]);
    });

    it("merges tiny remainder < minChunk into the last chunk", () => {
      const chunks = computeSplitOrderChunks(53, {
        chunkSize: 10,
        minChunk: 5,
        maxChunk: 500,
      });
      expect(chunks).toEqual([10, 10, 10, 10, 13]);
      expect(chunks.reduce((a, b) => a + b, 0)).toBe(53);
      expect(chunks.every((q) => q >= 5 && q <= 500)).toBe(true);
    });

    it("rebalances remainder when merging would exceed maxChunk", () => {
      const chunks = computeSplitOrderChunks(503, {
        chunkSize: 500,
        minChunk: 5,
        maxChunk: 500,
      });
      expect(chunks).toEqual([251, 252]);
      expect(chunks.every((q) => q >= 5 && q <= 500)).toBe(true);
    });

    it("handles 1000 followers as 100 chunks of 10 and adapts chunk size for massive orders", () => {
      const chunks1k = computeSplitOrderChunks(1000, {
        chunkSize: 10,
        minChunk: 5,
        maxChunk: 500,
        maxChunks: 100,
      });
      expect(chunks1k).toHaveLength(100);
      expect(chunks1k.every((q) => q === 10)).toBe(true);

      const chunks5k = computeSplitOrderChunks(5000, {
        chunkSize: 10,
        minChunk: 5,
        maxChunk: 500,
        maxChunks: 100,
      });
      expect(chunks5k).toHaveLength(100);
      expect(chunks5k.every((q) => q === 50)).toBe(true);

      const chunks100k = computeSplitOrderChunks(100000, {
        chunkSize: 10,
        minChunk: 5,
        maxChunk: 500,
        maxChunks: 100,
      });
      expect(chunks100k).toHaveLength(200);
      expect(chunks100k.every((q) => q === 500)).toBe(true);
    });
  });

  describe("resolveSplitOrderConfig", () => {
    it("defaults to chunkSize=10 for HackTim service 6803", () => {
      const cfg = resolveSplitOrderConfig("6803", undefined, "HackTim");
      expect(cfg).not.toBeNull();
      expect(cfg?.chunkSize).toBe(10);
      expect(cfg?.minChunk).toBe(5);
      expect(cfg?.maxChunk).toBe(500);
    });

    it("respects explicit enabled: false override", () => {
      const cfg = resolveSplitOrderConfig(
        "6803",
        { splitOrder: { enabled: false, chunkSize: 10 } },
        "HackTim"
      );
      expect(cfg).toBeNull();
    });
  });

  describe("buyProduct with split orders", () => {
    it("places 10 separate sub-orders of 10 followers for service 6803 when customer buys 100", async () => {
      let callCount = 0;
      const sentQuantities: string[] = [];
      const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(async (_url, init) => {
        callCount++;
        const params = new URLSearchParams(String(init?.body || ""));
        sentQuantities.push(params.get("quantity") || "");
        return {
          ok: true,
          json: async () => ({ order: 8000 + callCount }),
        } as Response;
      });

      const res = await adapter.buyProduct(
        mockCreds,
        "6803",
        100,
        "ORD_SPLIT_100",
        { link: "https://www.tiktok.com/@creator_vn" }
      );

      expect(res.success).toBe(true);
      expect(fetchSpy).toHaveBeenCalledTimes(10);
      expect(sentQuantities).toEqual(Array(10).fill("10"));
      expect(res.upstreamOrderId).toBe(
        "8001,8002,8003,8004,8005,8006,8007,8008,8009,8010"
      );
      expect(res.deliveredKeys[0]).toContain("10 đơn × 10");
      expect(res.deliveredKeys[0]).toContain("Số lượng: 100");
    });

    it("stops immediately on mid-batch balance error and reports exact partialDeliveredQuantity", async () => {
      let callCount = 0;
      vi.spyOn(globalThis, "fetch").mockImplementation(async () => {
        callCount++;
        if (callCount <= 6) {
          return {
            ok: true,
            json: async () => ({ order: 9000 + callCount }),
          } as Response;
        }
        return {
          ok: true,
          json: async () => ({ error: "Not enough funds on balance" }),
        } as Response;
      });

      const res = await adapter.buyProduct(
        mockCreds,
        "6803",
        100,
        "ORD_PARTIAL_60",
        { link: "https://www.tiktok.com/@creator_vn" }
      );

      expect(res.success).toBe(false);
      expect(callCount).toBe(7); // Stopped immediately on 7th sub-order without retrying balance error
      expect(res.partialDeliveredQuantity).toBe(60);
      expect(res.upstreamOrderId).toBe("9001,9002,9003,9004,9005,9006");
      expect(res.deliveredKeys[0]).toContain("[SPLIT_PLACED_QTY:60]");
    });
  });

  describe("checkOrderStatus with multi-order IDs", () => {
    it("queries action=status&orders=... and aggregates COMPLETED across all 10 sub-orders", async () => {
      const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          "8001": { status: "Completed", start_count: "1200", remains: "0", charge: "0.01" },
          "8002": { status: "Completed", start_count: "1210", remains: "0", charge: "0.01" },
          "8003": { status: "Completed", start_count: "1220", remains: "0", charge: "0.01" },
        }),
      } as Response);

      const status = await adapter.checkOrderStatus(mockCreds, "8001,8002,8003");
      expect(fetchSpy).toHaveBeenCalledTimes(1);
      expect(status.success).toBe(true);
      expect(status.status).toBe("COMPLETED");
      expect(status.startCount).toBe(1200);
      expect(status.remains).toBe(0);
      expect(status.charge).toBe(0.03);
    });

    it("omits remains when queued Pending sub-orders report uninitialized 0 remains", async () => {
      vi.spyOn(globalThis, "fetch").mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          "8001": { status: "Completed", start_count: "500", remains: "0", charge: "0.01" },
          "8002": { status: "Pending", start_count: "0", remains: "0", charge: "0.01" },
        }),
      } as Response);

      const status = await adapter.checkOrderStatus(mockCreds, "8001,8002");
      expect(status.success).toBe(true);
      expect(status.status).toBe("IN_PROGRESS");
      expect(status.startCount).toBe(500);
      expect(status.remains).toBeUndefined();
    });

    it("sums real remains when all active sub-orders have initialized counts", async () => {
      vi.spyOn(globalThis, "fetch").mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          "8001": { status: "Completed", start_count: "500", remains: "0", charge: "0.01" },
          "8002": { status: "In progress", start_count: "510", remains: "4", charge: "0.01" },
          "8003": { status: "In progress", start_count: "515", remains: "6", charge: "0.01" },
        }),
      } as Response);

      const status = await adapter.checkOrderStatus(mockCreds, "8001,8002,8003");
      expect(status.success).toBe(true);
      expect(status.status).toBe("IN_PROGRESS");
      expect(status.startCount).toBe(500);
      expect(status.remains).toBe(10);
    });
  });

  describe("upstream-fulfillment partial recovery (zero double-spend)", () => {
    it("persists partial 60/100 split order IDs and only places remaining 40 on retry", async () => {
      const uniq = `split_${Date.now()}`;
      const cat = await prisma.category.create({
        data: { name: `MXH ${uniq}`, slug: `mxh-${uniq}` },
      });
      const sup = await prisma.supplier.create({
        data: {
          name: "HackTim Test",
          code: `HACKTIM_${uniq}`,
          type: "HACKTIM",
          baseUrl: "https://hacktim.com/api/v2",
          apiKey: "test-key",
          isActive: true,
        },
      });
      const prod = await prisma.product.create({
        data: {
          title: "Tăng Follower TikTok Việt Nam",
          slug: `tang-follow-tiktok-vn-${uniq}`,
          description: "Test split",
          price: 75,
          type: "COURSE_LINK",
          categoryId: cat.id,
          fulfillmentType: "API_DROPSHIP",
          minQuantity: 50,
          maxQuantity: 100000,
          supplierMapping: {
            create: {
              supplierId: sup.id,
              supplierProductCode: "6803",
              supplierPrice: 26,
              supplierStock: 999999,
              markupType: "FIXED_AMOUNT",
              markupValue: 49,
              isAutoSync: true,
              customConfig: JSON.stringify({
                priceLock: true,
                splitOrder: {
                  enabled: true,
                  chunkSize: 10,
                  minChunk: 5,
                  maxChunk: 500,
                  maxChunks: 100,
                  delayMs: 0,
                },
              }),
            },
          },
        },
      });

      const order = await prisma.order.create({
        data: {
          orderCode: `ORD_${uniq}`,
          totalAmount: 7500,
          subtotalAmount: 7500,
          status: "PAID",
          customerNote: "https://www.tiktok.com/@test_split_user",
          expiresAt: new Date(Date.now() + 600000),
          orderItems: {
            create: {
              productId: prod.id,
              price: 75,
              quantity: 100,
              targetLink: "https://www.tiktok.com/@test_split_user",
            },
          },
        },
      });

      // Attempt 1: 6 sub-orders succeed (60 fl), 7th fails with insufficient funds
      let callsAttempt1 = 0;
      vi.spyOn(globalThis, "fetch").mockImplementation(async () => {
        callsAttempt1++;
        if (callsAttempt1 <= 6) {
          return {
            ok: true,
            json: async () => ({ order: 7000 + callsAttempt1 }),
          } as Response;
        }
        return {
          ok: true,
          json: async () => ({ error: "Not enough funds on balance" }),
        } as Response;
      });

      const res1 = await fulfillOrderViaUpstream(order.id);
      expect(res1.success).toBe(false);
      // MUST stop after 7th call without outer MAX_RETRIES re-ordering the first 60 fl!
      expect(callsAttempt1).toBe(7);

      const orderAfter1 = await prisma.order.findUnique({ where: { id: order.id } });
      expect(orderAfter1?.upstreamOrderId).toBe("7001,7002,7003,7004,7005,7006");

      // Attempt 2: Admin tops up and clicks Retry -> MUST only place remaining 40 fl (4 chunks of 10)
      let callsAttempt2 = 0;
      const retryQuantities: string[] = [];
      vi.spyOn(globalThis, "fetch").mockImplementation(async (_url, init) => {
        callsAttempt2++;
        const params = new URLSearchParams(String(init?.body || ""));
        retryQuantities.push(params.get("quantity") || "");
        return {
          ok: true,
          json: async () => ({ order: 7006 + callsAttempt2 }),
        } as Response;
      });

      const res2 = await retryUpstreamFulfillment(order.id);
      expect(res2.success).toBe(true);
      expect(callsAttempt2).toBe(4);
      expect(retryQuantities).toEqual(["10", "10", "10", "10"]);
      expect(res2.upstreamOrderId).toBe(
        "7001,7002,7003,7004,7005,7006,7007,7008,7009,7010"
      );

      // Cleanup test records
      await prisma.productItem.deleteMany({ where: { orderId: order.id } });
      await prisma.order.delete({ where: { id: order.id } });
      await prisma.product.delete({ where: { id: prod.id } });
      await prisma.supplier.delete({ where: { id: sup.id } });
      await prisma.category.delete({ where: { id: cat.id } });
    });
  });
});
