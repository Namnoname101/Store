import { describe, it, expect, beforeAll, afterAll, beforeEach, afterEach } from "vitest";
import { NextRequest } from "next/server";
import {
  prisma,
  FulfillmentType,
  SupplierType,
  MarkupType,
  ItemStatus,
} from "@/lib/prisma";
import {
  AUTO_HIDE_OOS_THRESHOLD,
  AUTO_HIDE_OOS_DURATION_MS,
  computeSafeMinRetailPrice,
  syncProductFromSupplier,
} from "@/services/pricing.service";
import {
  clearAutoPilotTestState,
  dismissSupplierSkus,
  isRiskyAutoDigestProduct,
  isSupplierSkuDismissed,
} from "@/services/autopilot-state.service";
import {
  resolveTelegramTopupProfile,
  resolveWebPortalTopupProfile,
} from "@/services/telegram-assistant/telegram-supplier-topup.service";
import { POST as dailyDigestPost } from "@/app/api/cron/daily-digest/route";
import { MockSupplierAdapter } from "@/services/suppliers/adapters/mock.adapter";
import {
  registerSupplierAdapter,
  resetAdapterRegistry,
} from "@/services/suppliers/adapter.registry";

describe("Auto-Pilot 24/7 Supplier Automation Suite", () => {
  const CAT_SLUG = "test-autopilot-cat";
  const SUP_PRIMARY = "TEST_AP_PRIMARY";
  const SUP_BACKUP = "TEST_AP_BACKUP";
  const SLUG_FAILOVER = "test-ap-chatgpt-failover";
  const SLUG_AUTOHIDE = "test-ap-spotify-autohide";
  const SLUG_SPIKE = "test-ap-chatgpt-spike";

  let primaryAdapter: MockSupplierAdapter;
  let backupAdapter: MockSupplierAdapter;
  let catId: string;
  let primarySupId: string;
  let backupSupId: string;
  let failoverProdId: string;
  let failoverMapId: string;
  let autoHideProdId: string;
  let autoHideMapId: string;
  let spikeProdId: string;
  let spikeMapId: string;

  beforeAll(async () => {
    clearAutoPilotTestState();
    await prisma.productItem
      .deleteMany({
        where: { product: { slug: { in: [SLUG_FAILOVER, SLUG_AUTOHIDE, SLUG_SPIKE] } } },
      })
      .catch(() => {});
    await prisma.supplierProductMapping
      .deleteMany({
        where: { supplier: { code: { in: [SUP_PRIMARY, SUP_BACKUP] } } },
      })
      .catch(() => {});
    await prisma.supplier
      .deleteMany({ where: { code: { in: [SUP_PRIMARY, SUP_BACKUP] } } })
      .catch(() => {});
    await prisma.product
      .deleteMany({ where: { slug: { in: [SLUG_FAILOVER, SLUG_AUTOHIDE, SLUG_SPIKE] } } })
      .catch(() => {});
    await prisma.category.deleteMany({ where: { slug: CAT_SLUG } }).catch(() => {});

    const cat = await prisma.category.create({
      data: { name: "Test AutoPilot AI", slug: CAT_SLUG },
    });
    catId = cat.id;

    const sup1 = await prisma.supplier.create({
      data: {
        name: "Primary Test API",
        code: SUP_PRIMARY,
        type: SupplierType.CUSTOM_REST,
        baseUrl: "https://primary.ap.test",
        apiKey: "pk",
        isActive: true,
      },
    });
    primarySupId = sup1.id;

    const sup2 = await prisma.supplier.create({
      data: {
        name: "Backup Test API",
        code: SUP_BACKUP,
        type: SupplierType.GENZSHOP,
        baseUrl: "https://backup.ap.test",
        apiKey: "bk",
        isActive: true,
      },
    });
    backupSupId = sup2.id;

    const p1 = await prisma.product.create({
      data: {
        title: "Test ChatGPT Auto Failover",
        slug: SLUG_FAILOVER,
        description: "Test",
        price: 299000,
        categoryId: catId,
        fulfillmentType: FulfillmentType.API_DROPSHIP,
        isActive: true,
      },
    });
    failoverProdId = p1.id;
    const m1 = await prisma.supplierProductMapping.create({
      data: {
        productId: p1.id,
        supplierId: primarySupId,
        supplierProductCode: "DEAD_PRIMARY_SKU",
        supplierPrice: 140000,
        markupType: MarkupType.FIXED_AMOUNT,
        markupValue: 159000,
        isAutoSync: true,
        customConfig: JSON.stringify({
          priceLock: true,
          alternativeSuppliers: [
            { supplierCode: SUP_BACKUP, supplierProductCode: "LIVE_BACKUP_SKU", supplierPrice: 155000 },
          ],
        }),
      },
    });
    failoverMapId = m1.id;

    const p2 = await prisma.product.create({
      data: {
        title: "Test Spotify Auto Hide",
        slug: SLUG_AUTOHIDE,
        description: "Test",
        price: 199000,
        categoryId: catId,
        fulfillmentType: FulfillmentType.API_DROPSHIP,
        isActive: true,
      },
    });
    autoHideProdId = p2.id;
    const m2 = await prisma.supplierProductMapping.create({
      data: {
        productId: p2.id,
        supplierId: primarySupId,
        supplierProductCode: "SPOTIFY_STREAK_SKU",
        supplierPrice: 90000,
        markupType: MarkupType.FIXED_AMOUNT,
        markupValue: 109000,
        isAutoSync: true,
        customConfig: JSON.stringify({ priceLock: true }),
      },
    });
    autoHideMapId = m2.id;

    const p3 = await prisma.product.create({
      data: {
        title: "Test ChatGPT Anti-Loss Spike",
        slug: SLUG_SPIKE,
        description: "Test",
        price: 299000,
        categoryId: catId,
        fulfillmentType: FulfillmentType.API_DROPSHIP,
        isActive: true,
      },
    });
    spikeProdId = p3.id;
    const m3 = await prisma.supplierProductMapping.create({
      data: {
        productId: p3.id,
        supplierId: primarySupId,
        supplierProductCode: "SPIKE_SKU",
        supplierPrice: 150000,
        markupType: MarkupType.FIXED_AMOUNT,
        markupValue: 149000,
        isAutoSync: true,
        customConfig: JSON.stringify({ priceLock: true, retailPrice: 299000 }),
      },
    });
    spikeMapId = m3.id;
  });

  afterAll(async () => {
    clearAutoPilotTestState();
    await prisma.productItem
      .deleteMany({
        where: { product: { slug: { in: [SLUG_FAILOVER, SLUG_AUTOHIDE, SLUG_SPIKE] } } },
      })
      .catch(() => {});
    await prisma.supplierProductMapping
      .deleteMany({
        where: { supplier: { code: { in: [SUP_PRIMARY, SUP_BACKUP] } } },
      })
      .catch(() => {});
    await prisma.supplier
      .deleteMany({ where: { code: { in: [SUP_PRIMARY, SUP_BACKUP] } } })
      .catch(() => {});
    await prisma.product
      .deleteMany({ where: { slug: { in: [SLUG_FAILOVER, SLUG_AUTOHIDE, SLUG_SPIKE] } } })
      .catch(() => {});
    await prisma.category.deleteMany({ where: { slug: CAT_SLUG } }).catch(() => {});
    await prisma.$disconnect();
  });

  beforeEach(() => {
    primaryAdapter = new MockSupplierAdapter();
    backupAdapter = new MockSupplierAdapter();
    registerSupplierAdapter(SupplierType.CUSTOM_REST, primaryAdapter);
    registerSupplierAdapter(SupplierType.GENZSHOP, backupAdapter);
  });

  afterEach(() => {
    resetAdapterRegistry();
  });

  it("1. Auto-Failover Promotion: promotes healthy HTTP backup when primary SKU is deleted upstream", async () => {
    // Primary SKU deleted upstream (price=0, inStock=0 -> primaryNotFound)
    primaryAdapter.setProduct("DEAD_PRIMARY_SKU", {
      name: "Sản phẩm không tìm thấy",
      price: 0,
      inStock: 0,
    });
    backupAdapter.setProduct("LIVE_BACKUP_SKU", {
      name: "ChatGPT Backup Live",
      price: 155000,
      inStock: 28,
    });

    const res = await syncProductFromSupplier(failoverMapId);
    expect(res.success).toBe(true);
    expect(res.isActive).toBe(true);
    expect(res.inStock).toBe(28);
    expect(res.supplierProductCode).toBe("LIVE_BACKUP_SKU");
    expect(res.newSupplierPrice).toBe(155000);
    expect(res.autoPilotEvents?.some((e) => e.type === "AUTO_FAILOVER_PROMOTED")).toBe(true);

    const dbMap = await prisma.supplierProductMapping.findUnique({ where: { id: failoverMapId } });
    expect(dbMap?.supplierId).toBe(backupSupId);
    expect(dbMap?.supplierProductCode).toBe("LIVE_BACKUP_SKU");

    // If backup ALSO disappears upstream with no remaining alternatives -> immediately hides & emits DEAD_SKU_HIDDEN
    backupAdapter.setProduct("LIVE_BACKUP_SKU", {
      name: "Sản phẩm không tìm thấy",
      price: 0,
      inStock: 0,
    });
    const rDead = await syncProductFromSupplier(failoverMapId);
    expect(rDead.inStock).toBe(0);
    expect(rDead.isActive).toBe(false);
    expect(rDead.autoPilotEvents?.some((e) => e.type === "DEAD_SKU_HIDDEN")).toBe(true);
  });

  it("2. Smart Auto-Hide & Instant Auto-Restore keeps OOS items visible for 2-3 days before hiding, respects local stock & manual hides", async () => {
    expect(AUTO_HIDE_OOS_THRESHOLD).toBe(240);
    expect(AUTO_HIDE_OOS_DURATION_MS).toBe(60 * 60 * 60 * 1000);

    primaryAdapter.setProduct("SPOTIFY_STREAK_SKU", {
      name: "Spotify Live",
      price: 90000,
      inStock: 0,
    });

    // Cycles 1-5 (< 2-3 days grace): remain visible ("Tạm hết hàng") instead of hiding after 45m
    for (let i = 1; i <= 5; i++) {
      const r = await syncProductFromSupplier(autoHideMapId);
      expect(r.isActive).toBe(true);
      expect(r.isPaused).toBe(true);
    }

    // Premature pause recovery: if an item was auto-hidden only 6h ago (< 60h), next OOS sync un-hides it as "Tạm hết hàng"
    await prisma.product.update({ where: { id: autoHideProdId }, data: { isActive: false } });
    await prisma.supplierProductMapping.update({
      where: { id: autoHideMapId },
      data: {
        customConfig: JSON.stringify({
          autoPausedByStock: true,
          autoPausedAt: new Date(Date.now() - 6 * 60 * 60 * 1000).toISOString(),
          outOfStockSince: new Date(Date.now() - 6 * 60 * 60 * 1000).toISOString(),
          outOfStockStreak: 12,
        }),
      },
    });
    const rGraceRestore = await syncProductFromSupplier(autoHideMapId);
    expect(rGraceRestore.isActive).toBe(true);
    expect(rGraceRestore.isPaused).toBe(true);

    // After 61 hours (> 60h / 2.5 days grace window) still OOS: auto-hides with autoPausedByStock=true
    await prisma.supplierProductMapping.update({
      where: { id: autoHideMapId },
      data: {
        customConfig: JSON.stringify({
          outOfStockSince: new Date(Date.now() - 61 * 60 * 60 * 1000).toISOString(),
          outOfStockStreak: 20,
        }),
      },
    });
    const rHide = await syncProductFromSupplier(autoHideMapId);
    expect(rHide.isActive).toBe(false);
    expect(rHide.autoPilotEvents?.some((e) => e.type === "AUTO_HIDDEN_OOS")).toBe(true);

    // Restock: immediately restores isActive=true and clears outOfStockSince
    primaryAdapter.setProduct("SPOTIFY_STREAK_SKU", {
      name: "Spotify Live",
      price: 90000,
      inStock: 12,
    });
    const rRestore = await syncProductFromSupplier(autoHideMapId);
    expect(rRestore.isActive).toBe(true);
    expect(rRestore.inStock).toBe(12);
    expect(rRestore.autoPilotEvents?.some((e) => e.type === "AUTO_RESTORED")).toBe(true);
    const restoredMap = await prisma.supplierProductMapping.findUnique({ where: { id: autoHideMapId } });
    const restoredCfg = JSON.parse(restoredMap?.customConfig || "{}");
    expect(restoredCfg.outOfStockSince).toBeUndefined();
    expect(restoredCfg.outOfStockStreak).toBe(0);

    // Local stock safeguard: even if supplier stock = 0 past 61h, local AVAILABLE item prevents auto-hide
    const localItem = await prisma.productItem.create({
      data: {
        productId: autoHideProdId,
        secretContent: "local@test.com|pass123",
        status: ItemStatus.AVAILABLE,
      },
    });
    await prisma.supplierProductMapping.update({
      where: { id: autoHideMapId },
      data: {
        customConfig: JSON.stringify({
          outOfStockSince: new Date(Date.now() - 61 * 60 * 60 * 1000).toISOString(),
          outOfStockStreak: 250,
        }),
      },
    });
    primaryAdapter.setProduct("SPOTIFY_STREAK_SKU", { name: "Spotify Live", price: 90000, inStock: 0 });
    const rLocal = await syncProductFromSupplier(autoHideMapId);
    expect(rLocal.isActive).toBe(true);
    await prisma.productItem.delete({ where: { id: localItem.id } });

    // Manual admin hide: never auto-restored even when supplier has stock
    await prisma.product.update({ where: { id: autoHideProdId }, data: { isActive: false } });
    await prisma.supplierProductMapping.update({
      where: { id: autoHideMapId },
      data: { customConfig: JSON.stringify({ priceLock: true }) },
    });
    primaryAdapter.setProduct("SPOTIFY_STREAK_SKU", { name: "Spotify Live", price: 90000, inStock: 25 });
    const rManual = await syncProductFromSupplier(autoHideMapId);
    expect(rManual.isActive).toBe(false);
  });

  it("3. Anti-Loss Price Spike Guard protects priceLock=true products from CTV margin inversion & extreme spikes", async () => {
    // Verify safe floor math satisfies Shop Net Profit > CTV Commission
    const safe8 = computeSafeMinRetailPrice(240000, 8);
    expect(safe8).toBe(349000);
    expect(0.95 * 0.92 * safe8 - 240000).toBeGreaterThan(0.95 * 0.08 * safe8);

    const safeMicro = computeSafeMinRetailPrice(10, 20);
    expect(safeMicro).toBeGreaterThanOrEqual(18);

    // Moderate cost hike (150k -> 260k while retail locked at 299k -> breaches CTV safety floor!)
    primaryAdapter.setProduct("SPIKE_SKU", {
      name: "ChatGPT Spiked",
      price: 260000,
      inStock: 10,
    });
    const rBump = await syncProductFromSupplier(spikeMapId);
    expect(rBump.isActive).toBe(true);
    expect(rBump.newRetailPrice).toBe(computeSafeMinRetailPrice(260000, 8));
    expect(rBump.newRetailPrice).toBeGreaterThan(299000);
    expect(rBump.autoPilotEvents?.some((e) => e.type === "PRICE_SPIKE_BUMPED")).toBe(true);

    // Extreme cost spike (>2.2x jump: 260k -> 700k) -> pauses product to protect customers & shop
    primaryAdapter.setProduct("SPIKE_SKU", {
      name: "ChatGPT Crazy Spike",
      price: 700000,
      inStock: 10,
    });
    const rPause = await syncProductFromSupplier(spikeMapId);
    expect(rPause.isActive).toBe(false);
    expect(rPause.autoPilotEvents?.some((e) => e.type === "PRICE_SPIKE_PAUSED")).toBe(true);
  });

  it("4. Daily Digest risky filter, persistent 1-tap dismiss, and /api/cron/daily-digest auth gate", async () => {
    expect(isRiskyAutoDigestProduct("CHATGPT PRO X100$ 1 THÁNG (KBH)", 1400000)).toBe(true);
    expect(isRiskyAutoDigestProduct("Spotify 1M DNS nhắn admin", 25000)).toBe(true);
    expect(isRiskyAutoDigestProduct("ChatGPT Trial Plus @gmail (Plan Free)", 3800)).toBe(true);
    expect(isRiskyAutoDigestProduct("Canva Pro 12 Tháng Chính Chủ BHF", 50000)).toBe(false);

    expect(isSupplierSkuDismissed("DKEY_API", "abc123")).toBe(false);
    dismissSupplierSkus([{ supplierCode: "DKEY_API", supplierProductCode: "abc123" }]);
    expect(isSupplierSkuDismissed("DKEY_API", "abc123")).toBe(true);

    const unauthReq = new NextRequest("https://daitruongstore.fly.dev/api/cron/daily-digest", {
      method: "POST",
      headers: { "x-forwarded-for": "203.0.113.9", host: "daitruongstore.fly.dev" },
    });
    const unauthRes = await dailyDigestPost(unauthReq);
    expect(unauthRes.status).toBe(401);
  });

  it("5. Live Telegram Supplier Topup Profile resolution covers all 6 Telegram bots and 4 web portals", () => {
    expect(resolveTelegramTopupProfile("DKEY_API")?.botUsername).toBe("dkeyshop_bot");
    expect(resolveTelegramTopupProfile("DKEY_API")?.flow).toBe("CANBOSO");
    expect(resolveTelegramTopupProfile("SHOPHXN_API")?.botUsername).toBe("ShopHXN_bot");
    expect(resolveTelegramTopupProfile("KHOMMO_API")?.botUsername).toBe("KhoMMO_Market_bot");
    expect(resolveTelegramTopupProfile("KHOMMO_API")?.flow).toBe("KHOMMO");
    expect(resolveTelegramTopupProfile("CHODAUMOI_API")?.botUsername).toBe("chodaumoi_bot");
    expect(resolveTelegramTopupProfile("XOAINON_API")?.botUsername).toBe("shopxoainon_bot");
    expect(resolveTelegramTopupProfile("LOCKET_VN")?.botUsername).toBe("nghientrickshop_bot");
    expect(resolveTelegramTopupProfile("LOCKET_VN")?.flow).toBe("NGHIENTRICK");

    expect(resolveTelegramTopupProfile("HACKTIM")).toBeNull();
    expect(resolveWebPortalTopupProfile("HACKTIM")?.url).toBe("https://hacktim.com");
    expect(resolveWebPortalTopupProfile("HACKLIKE17")?.url).toBe("https://hacklike17.com");
    expect(resolveWebPortalTopupProfile("GENZSHOP")?.url).toBe("https://genzshop.vn");
    expect(resolveWebPortalTopupProfile("CAIDAT_LOCKET")?.url).toBe("https://caidat.xyz");
  });
});
