import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import prisma from "@/lib/prisma";
import {
  fulfillCodexCreditOrder,
  isCodexProduct,
  retryCodexCreditOrder,
  syncSnapshotAndNotifyCodexLowBalance,
} from "@/services/codex-fulfillment.service";
import * as notificationDispatcher from "@/services/telegram-assistant/notification-dispatcher";
import { ModelApiService } from "@/services/modelapi/modelapi.service";
import { getSupplierAdapter } from "@/services/suppliers/adapter.registry";

describe("Codex Auto-Fulfillment Pipeline Tests", () => {
  let testCategoryId: string;
  let testProductId: string;
  let testBindingId: string;
  let testOrderId: string;
  let testTopupOrderId: string;

  beforeEach(async () => {
    // 1. Setup category & product
    const category = await prisma.category.create({
      data: {
        name: "Test Codex Category",
        slug: `test-cat-${Date.now()}`,
      },
    });
    testCategoryId = category.id;

    const product = await prisma.product.create({
      data: {
        title: "Test Codex $10 Credit",
        slug: `test-codex-${Date.now()}`,
        description: "Test product description",
        categoryId: category.id,
        price: 250000,
        type: "CODEX_CREDIT",
        fulfillmentType: "LOCAL_STOCK",
      },
    });
    testProductId = product.id;

    // 2. Setup CustomerApiKeyBinding
    const binding = await prisma.customerApiKeyBinding.create({
      data: {
        upstreamTokenId: Math.floor(100000 + Math.random() * 900000),
        keyFingerprint: `test_fp_${Date.now()}_${Math.random()}`,
        maskedKey: "sk-test...1234",
        keyName: "Test Auto Key",
        status: "ACTIVE",
      },
    });
    testBindingId = binding.id;

    // 3. Setup Order
    const order = await prisma.order.create({
      data: {
        orderCode: `ORD${Date.now()}`,
        totalAmount: 250000,
        status: "PAID",
        paidAt: new Date(),
        expiresAt: new Date(Date.now() + 15 * 60 * 1000),
        upstreamStatus: "NOT_APPLICABLE",
        orderItems: {
          create: {
            productId: product.id,
            price: product.price,
            quantity: 1,
          },
        },
      },
    });
    testOrderId = order.id;

    // 4. Setup CreditTopupOrder in PENDING
    const topupOrder = await prisma.creditTopupOrder.create({
      data: {
        orderId: order.id,
        bindingId: binding.id,
        creditUsd: 10,
        quotaUnits: 5000000,
        status: "PENDING",
      },
    });
    testTopupOrderId = topupOrder.id;

    // 5. Mock GenzShop adapter and ModelApi redeemMasterAccount to avoid real external purchases during tests
    const genzAdapter = getSupplierAdapter("GENZSHOP");
    vi.spyOn(genzAdapter, "buyProduct").mockResolvedValue({
      success: true,
      deliveredKeys: ["MOCK_TEST_GENZ_KEY"],
    });
    vi.spyOn(ModelApiService, "redeemMasterAccount").mockResolvedValue({
      success: true,
      message: "Mock topup success",
      quota: 5000000,
    });
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    // Cleanup
    if (testOrderId) {
      await prisma.productItem.deleteMany({ where: { orderId: testOrderId } }).catch(() => {});
      await prisma.orderItem.deleteMany({ where: { orderId: testOrderId } }).catch(() => {});
      await prisma.creditTopupOrder.deleteMany({ where: { orderId: testOrderId } }).catch(() => {});
      await prisma.order.deleteMany({ where: { id: testOrderId } }).catch(() => {});
    }
    if (testBindingId) {
      await prisma.creditLedger.deleteMany({ where: { bindingId: testBindingId } }).catch(() => {});
      await prisma.customerApiKeyBinding.deleteMany({ where: { id: testBindingId } }).catch(() => {});
    }
    if (testProductId) {
      await prisma.product.deleteMany({ where: { id: testProductId } }).catch(() => {});
    }
    if (testCategoryId) {
      await prisma.category.deleteMany({ where: { id: testCategoryId } }).catch(() => {});
    }
  });

  it("should fulfill a PENDING credit topup order successfully and update states", async () => {
    // Mock ModelApiService.applyQuotaTopup to succeed
    vi.spyOn(ModelApiService, "applyQuotaTopup").mockResolvedValue({
      success: true,
      quotaBefore: 1000000,
      quotaAdded: 5000000,
      quotaAfter: 6000000,
      discrepancyDelta: 0,
    });

    const result = await fulfillCodexCreditOrder(testOrderId);

    expect(result.success).toBe(true);
    expect(result.status).toBe("COMPLETED");

    // Verify CreditTopupOrder updated
    const updatedTopup = await prisma.creditTopupOrder.findUnique({
      where: { id: testTopupOrderId },
    });
    expect(updatedTopup?.status).toBe("COMPLETED");
    expect(updatedTopup?.completedAt).toBeDefined();

    // Verify Order updated
    const updatedOrder = await prisma.order.findUnique({
      where: { id: testOrderId },
      include: { deliveredItems: true },
    });
    expect(updatedOrder?.upstreamStatus).toBe("COMPLETED");
    expect(updatedOrder?.deliveredItems.length).toBe(1);
    expect(updatedOrder?.deliveredItems[0].secretContent).toContain("sk-test...1234");
  });

  it("should prevent duplicate fulfillment via atomic concurrency lock", async () => {
    let callCount = 0;
    vi.spyOn(ModelApiService, "applyQuotaTopup").mockImplementation(async () => {
      callCount++;
      // Simulate delay
      await new Promise((r) => setTimeout(r, 50));
      return {
        success: true,
        quotaBefore: 1000000,
        quotaAdded: 5000000,
        quotaAfter: 6000000,
        discrepancyDelta: 0,
      };
    });

    // Execute concurrently twice
    const [res1, res2] = await Promise.all([
      fulfillCodexCreditOrder(testOrderId),
      fulfillCodexCreditOrder(testOrderId),
    ]);

    // Only one should have executed the topup
    expect(callCount).toBe(1);
    const successCount = [res1, res2].filter((r) => r.success).length;
    expect(successCount).toBeGreaterThanOrEqual(1);
  });

  it("should handle upstream network failure and transition to RECONCILE_REQUIRED", async () => {
    vi.spyOn(ModelApiService, "applyQuotaTopup").mockResolvedValue({
      success: false,
      quotaBefore: 1000000,
      quotaAdded: 5000000,
      quotaAfter: 0,
      error: "Upstream timeout after PUT request",
      discrepancyDelta: 0,
    });

    const result = await fulfillCodexCreditOrder(testOrderId);

    expect(result.success).toBe(false);
    expect(result.status).toBe("RECONCILE_REQUIRED");

    // Verify CreditTopupOrder
    const updatedTopup = await prisma.creditTopupOrder.findUnique({
      where: { id: testTopupOrderId },
    });
    expect(updatedTopup?.status).toBe("RECONCILE_REQUIRED");
    expect(updatedTopup?.errorMessage).toContain("Upstream timeout");

    // Verify Order marked FAILED for upstreamStatus
    const updatedOrder = await prisma.order.findUnique({
      where: { id: testOrderId },
    });
    expect(updatedOrder?.upstreamStatus).toBe("FAILED");

    // Verify AuditLog record written
    const auditLog = await prisma.auditLog.findFirst({
      where: { entityId: testOrderId, action: "CODEX_TOPUP_FAILED" },
    });
    expect(auditLog).toBeDefined();
  });

  it("should allow manual retryCodexCreditOrder when in FAILED or RECONCILE_REQUIRED status", async () => {
    // Put topup in FAILED status first
    await prisma.creditTopupOrder.update({
      where: { id: testTopupOrderId },
      data: { status: "FAILED", errorMessage: "Previous upstream 500 error" },
    });

    vi.spyOn(ModelApiService, "applyQuotaTopup").mockResolvedValue({
      success: true,
      quotaBefore: 1000000,
      quotaAdded: 5000000,
      quotaAfter: 6000000,
      discrepancyDelta: 0,
    });

    const retryResult = await retryCodexCreditOrder(testOrderId);

    expect(retryResult.success).toBe(true);
    expect(retryResult.status).toBe("COMPLETED");

    const updatedTopup = await prisma.creditTopupOrder.findUnique({
      where: { id: testTopupOrderId },
    });
    expect(updatedTopup?.status).toBe("COMPLETED");
    expect(updatedTopup?.retryCount).toBe(1);
  });

  it("should auto-create new key on ModelAPI if customer does not have a key and deliver it", async () => {
    // 1. Create a fresh order for Codex without pre-existing binding
    const newOrder = await prisma.order.create({
      data: {
        orderCode: `ORD_NEW_KEY_${Date.now()}`,
        totalAmount: 110000,
        status: "PAID",
        paidAt: new Date(),
        expiresAt: new Date(Date.now() + 15 * 60 * 1000),
        orderItems: {
          create: {
            productId: testProductId,
            price: 110000,
            quantity: 1,
          },
        },
      },
    });

    const createKeySpy = vi.spyOn(ModelApiService, "createCustomerKey").mockResolvedValue({
      success: true,
      key: "sk-mock-auto-generated-key-12345",
      maskedKey: "sk-mock...2345",
      bindingId: testBindingId,
      upstreamTokenId: 998877,
      remainQuota: 5000000,
    });

    try {
      const result = await fulfillCodexCreditOrder(newOrder.id);

      expect(result.success).toBe(true);
      expect(result.status).toBe("COMPLETED");
      expect(createKeySpy).toHaveBeenCalled();

      // Verify delivered item contains the new key
      const updatedOrder = await prisma.order.findUnique({
        where: { id: newOrder.id },
        include: { deliveredItems: true },
      });

      expect(updatedOrder?.deliveredItems.length).toBe(1);
      expect(updatedOrder?.deliveredItems[0].secretContent).toContain("sk-mock-auto-generated-key-12345");
    } finally {
      await prisma.orderItem.deleteMany({ where: { orderId: newOrder.id } }).catch(() => {});
      await prisma.productItem.deleteMany({ where: { orderId: newOrder.id } }).catch(() => {});
      await prisma.creditTopupOrder.deleteMany({ where: { orderId: newOrder.id } }).catch(() => {});
      await prisma.order.delete({ where: { id: newOrder.id } }).catch(() => {});
    }
  });

  it("should create new key using custom username provided in customerNote", async () => {
    const customUsername = "nam_pro_coder";
    const customUserOrder = await prisma.order.create({
      data: {
        orderCode: `ORD_CUSTOM_USER_${Date.now()}`,
        totalAmount: 110000,
        customerNote: `CREATE_NEW_KEY:${customUsername}`,
        status: "PAID",
        paidAt: new Date(),
        expiresAt: new Date(Date.now() + 15 * 60 * 1000),
        orderItems: {
          create: {
            productId: testProductId,
            price: 110000,
            quantity: 1,
          },
        },
      },
    });

    const createKeySpy = vi.spyOn(ModelApiService, "createCustomerKey").mockResolvedValue({
      success: true,
      key: "sk-mock-custom-named-key-9999",
      maskedKey: "sk-mock...9999",
      bindingId: testBindingId,
      upstreamTokenId: 777111,
      remainQuota: 5000000,
    });

    try {
      const result = await fulfillCodexCreditOrder(customUserOrder.id);

      expect(result.success).toBe(true);
      expect(result.status).toBe("COMPLETED");

      // Verify createCustomerKey was called with customUsername as name
      expect(createKeySpy).toHaveBeenCalledWith(
        expect.objectContaining({
          name: customUsername,
        })
      );

      // Verify delivered item contains both username and key
      const updatedOrder = await prisma.order.findUnique({
        where: { id: customUserOrder.id },
        include: { deliveredItems: true },
      });

      expect(updatedOrder?.deliveredItems.length).toBe(1);
      expect(updatedOrder?.deliveredItems[0].secretContent).toBe("sk-mock-custom-named-key-9999");
    } finally {
      await prisma.orderItem.deleteMany({ where: { orderId: customUserOrder.id } }).catch(() => {});
      await prisma.productItem.deleteMany({ where: { orderId: customUserOrder.id } }).catch(() => {});
      await prisma.creditTopupOrder.deleteMany({ where: { orderId: customUserOrder.id } }).catch(() => {});
      await prisma.order.delete({ where: { id: customUserOrder.id } }).catch(() => {});
    }
  });

  it("should fulfill multi-quantity order (e.g. qty=2) and grant correct multiplied credit and quota", async () => {
    // 1. Create order with quantity: 2 for $10 product -> should yield 20$ credit (10,000,000 quota)
    const multiQtyOrder = await prisma.order.create({
      data: {
        orderCode: `ORD_MULTI_QTY_${Date.now()}`,
        totalAmount: 500000,
        status: "PAID",
        paidAt: new Date(),
        expiresAt: new Date(Date.now() + 15 * 60 * 1000),
        orderItems: {
          create: {
            productId: testProductId,
            price: 250000,
            quantity: 2,
          },
        },
      },
    });

    const multiTopup = await prisma.creditTopupOrder.create({
      data: {
        orderId: multiQtyOrder.id,
        bindingId: testBindingId,
        creditUsd: 20,
        quotaUnits: 10000000,
        status: "PENDING",
      },
    });

    const applySpy = vi.spyOn(ModelApiService, "applyQuotaTopup").mockResolvedValue({
      success: true,
      quotaBefore: 1000000,
      quotaAdded: 10000000,
      quotaAfter: 11000000,
      discrepancyDelta: 0,
    });

    try {
      const result = await fulfillCodexCreditOrder(multiQtyOrder.id);

      expect(result.success).toBe(true);
      expect(result.status).toBe("COMPLETED");

      // Verify applyQuotaTopup was called with creditUsd: 20 (for qty=2)
      expect(applySpy).toHaveBeenCalledWith(
        expect.objectContaining({
          creditUsd: 20,
        })
      );

      const updatedTopup = await prisma.creditTopupOrder.findUnique({
        where: { id: multiTopup.id },
      });
      expect(updatedTopup?.status).toBe("COMPLETED");
      expect(updatedTopup?.creditUsd).toBe(20);
      expect(updatedTopup?.quotaUnits).toBe(10000000);
    } finally {
      await prisma.orderItem.deleteMany({ where: { orderId: multiQtyOrder.id } }).catch(() => {});
      await prisma.productItem.deleteMany({ where: { orderId: multiQtyOrder.id } }).catch(() => {});
      await prisma.creditTopupOrder.deleteMany({ where: { orderId: multiQtyOrder.id } }).catch(() => {});
      await prisma.order.delete({ where: { id: multiQtyOrder.id } }).catch(() => {});
    }
  });

  it("recognizes storefront cdx-* credit packages as Codex topup products while excluding token dropship SKUs", () => {
    expect(
      isCodexProduct({
        slug: "cdx-0055-api-codex-ai-toc-o-nhanh-10-credit",
        title: "API Codex AI - tốc độ nhanh (10$ Credit)",
        type: "LICENSE_KEY",
      })
    ).toBe(true);
    expect(
      isCodexProduct({
        slug: "codex-credit-50usd",
        title: "Gói Codex 50$ Credit",
        type: "CODEX_CREDIT",
      })
    ).toBe(true);
    expect(
      isCodexProduct({
        slug: "api-codex-500m-token-30-ngay",
        title: "API Codex 500M Token 30 Ngày (GPT-6 / o3 · BH 7D)",
        type: "LICENSE_KEY",
      })
    ).toBe(false);
  });

  it("tops up an owned saved key via TOPUP_BINDING:<id> and rejects cross-user binding IDs", async () => {
    const owner = await prisma.user.create({
      data: {
        username: `cdx_owner_${Date.now()}`,
        email: `cdx_owner_${Date.now()}@example.com`,
        passwordHash: "hash",
      },
    });
    const stranger = await prisma.user.create({
      data: {
        username: `cdx_stranger_${Date.now()}`,
        email: `cdx_stranger_${Date.now()}@example.com`,
        passwordHash: "hash",
      },
    });
    const ownedBinding = await prisma.customerApiKeyBinding.create({
      data: {
        userId: owner.id,
        upstreamTokenId: Math.floor(200000 + Math.random() * 700000),
        keyFingerprint: `owned_fp_${Date.now()}_${Math.random()}`,
        maskedKey: "sk-own...9999",
        keyName: "Key Của Tôi",
        status: "ACTIVE",
      },
    });
    const storeProduct = await prisma.product.create({
      data: {
        title: "API Codex AI - tốc độ nhanh (50$ Credit)",
        slug: `cdx-0056-test-${Date.now()}`,
        description: "Storefront Codex package",
        categoryId: testCategoryId,
        price: 89000,
        type: "LICENSE_KEY",
        fulfillmentType: "API_DROPSHIP",
      },
    });

    const ownedOrder = await prisma.order.create({
      data: {
        orderCode: `ORD_OWN_${Date.now()}`,
        userId: owner.id,
        totalAmount: 89000,
        status: "PAID",
        paidAt: new Date(),
        customerNote: `TOPUP_BINDING:${ownedBinding.id}`,
        expiresAt: new Date(Date.now() + 15 * 60 * 1000),
        orderItems: {
          create: { productId: storeProduct.id, price: 89000, quantity: 1 },
        },
      },
    });

    const strangerOrder = await prisma.order.create({
      data: {
        orderCode: `ORD_STR_${Date.now()}`,
        userId: stranger.id,
        totalAmount: 89000,
        status: "PAID",
        paidAt: new Date(),
        customerNote: `TOPUP_BINDING:${ownedBinding.id}`,
        expiresAt: new Date(Date.now() + 15 * 60 * 1000),
        orderItems: {
          create: { productId: storeProduct.id, price: 89000, quantity: 1 },
        },
      },
    });

    const applySpy = vi.spyOn(ModelApiService, "applyQuotaTopup").mockResolvedValue({
      success: true,
      quotaBefore: 0,
      quotaAdded: 25000000,
      quotaAfter: 25000000,
      discrepancyDelta: 0,
    });

    try {
      const okRes = await fulfillCodexCreditOrder(ownedOrder.id);
      expect(okRes.success).toBe(true);
      expect(okRes.status).toBe("COMPLETED");
      expect(applySpy).toHaveBeenCalledWith(
        expect.objectContaining({
          bindingId: ownedBinding.id,
          creditUsd: 50,
        })
      );

      const badRes = await fulfillCodexCreditOrder(strangerOrder.id);
      expect(badRes.success).toBe(false);
      expect(badRes.status).toBe("FAILED");
    } finally {
      for (const oid of [ownedOrder.id, strangerOrder.id]) {
        await prisma.orderItem.deleteMany({ where: { orderId: oid } }).catch(() => {});
        await prisma.productItem.deleteMany({ where: { orderId: oid } }).catch(() => {});
        await prisma.creditTopupOrder.deleteMany({ where: { orderId: oid } }).catch(() => {});
        await prisma.order.delete({ where: { id: oid } }).catch(() => {});
      }
      await prisma.product.delete({ where: { id: storeProduct.id } }).catch(() => {});
      await prisma.customerApiKeyBinding.delete({ where: { id: ownedBinding.id } }).catch(() => {});
      await prisma.user.deleteMany({ where: { id: { in: [owner.id, stranger.id] } } }).catch(() => {});
    }
  });

  it("syncSnapshotAndNotifyCodexLowBalance alerts admin when master balance is below issued order or live remain, and stays quiet when healthy", async () => {
    const alertSpy = vi
      .spyOn(notificationDispatcher, "notifyCodexMasterBalanceAlert")
      .mockResolvedValue(true);
    const createdSnapIds: string[] = [];

    try {
      vi.spyOn(ModelApiService, "fetchSourceBalance").mockResolvedValueOnce({
        success: true,
        quota: 19_359_620,
        usedQuota: 785_640_380,
        balanceUsd: 38.72,
      });
      vi.spyOn(ModelApiService, "fetchActiveTokensRemainSummary").mockResolvedValueOnce({
        success: true,
        activeCount: 18,
        totalRemainQuota: 54_745_000,
        totalRemainUsd: 109.49,
      });

      const lowRes = await syncSnapshotAndNotifyCodexLowBalance({
        orderCode: "ORD999501",
        creditUsd: 50,
        maskedKey: "sk-low...5678",
        actionLabel: "Nạp thêm Key Codex",
      });

      expect(lowRes.checked).toBe(true);
      expect(lowRes.alerted).toBe(true);
      expect(lowRes.sourceBalanceUsd).toBe(38.72);
      expect(alertSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          orderCode: "ORD999501",
          creditUsd: 50,
          sourceBalanceUsd: 38.72,
          liveRemainUsd: 109.49,
          recommendedTopupUsd: 71,
        })
      );

      const latestLowSnap = await prisma.modelApiSyncSnapshot.findFirst({
        orderBy: { createdAt: "desc" },
      });
      if (latestLowSnap) createdSnapIds.push(latestLowSnap.id);

      alertSpy.mockClear();

      vi.spyOn(ModelApiService, "fetchSourceBalance").mockResolvedValueOnce({
        success: true,
        quota: 150_000_000,
        usedQuota: 100_000_000,
        balanceUsd: 300,
      });
      vi.spyOn(ModelApiService, "fetchActiveTokensRemainSummary").mockResolvedValueOnce({
        success: true,
        activeCount: 18,
        totalRemainQuota: 54_745_000,
        totalRemainUsd: 109.49,
      });

      const healthyRes = await syncSnapshotAndNotifyCodexLowBalance({
        orderCode: "ORD999502",
        creditUsd: 50,
        maskedKey: "sk-ok...9999",
        actionLabel: "Nạp thêm Key Codex",
      });

      expect(healthyRes.checked).toBe(true);
      expect(healthyRes.alerted).toBe(false);
      expect(alertSpy).not.toHaveBeenCalled();

      const latestHealthySnap = await prisma.modelApiSyncSnapshot.findFirst({
        orderBy: { createdAt: "desc" },
      });
      if (latestHealthySnap) createdSnapIds.push(latestHealthySnap.id);
    } finally {
      if (createdSnapIds.length > 0) {
        await prisma.modelApiSyncSnapshot
          .deleteMany({ where: { id: { in: createdSnapIds } } })
          .catch(() => {});
      }
    }
  });
});
