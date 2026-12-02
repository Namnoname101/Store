import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { getSupplierAdapter, resetAdapterRegistry } from "../../../src/services/suppliers/adapter.registry";
import { CanbosoAdapter } from "../../../src/services/suppliers/adapters/canboso.adapter";
import { DbotAdapter } from "../../../src/services/suppliers/adapters/dbot.adapter";
import { KhoMmoAdapter } from "../../../src/services/suppliers/adapters/khommo.adapter";

describe("New API Suppliers (Canboso, DBot, KhoMMO)", () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    resetAdapterRegistry();
  });

  afterEach(() => {
    global.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it("should resolve Canboso adapter for CANBOSO_BUYER, DKEY, and HXN", () => {
    const adapter1 = getSupplierAdapter("CANBOSO_BUYER");
    const adapter2 = getSupplierAdapter("DKEY");
    const adapter3 = getSupplierAdapter("HXN");

    expect(adapter1).toBeInstanceOf(CanbosoAdapter);
    expect(adapter2).toBeInstanceOf(CanbosoAdapter);
    expect(adapter3).toBeInstanceOf(CanbosoAdapter);
  });

  it("should resolve DBot adapter for DBOT_API and CHODAUMOI", () => {
    const adapter1 = getSupplierAdapter("DBOT_API");
    const adapter2 = getSupplierAdapter("CHODAUMOI");

    expect(adapter1).toBeInstanceOf(DbotAdapter);
    expect(adapter2).toBeInstanceOf(DbotAdapter);
  });

  it("should resolve KhoMMO adapter for KHOMMO_API and KHOMMO", () => {
    const adapter1 = getSupplierAdapter("KHOMMO_API");
    const adapter2 = getSupplierAdapter("KHOMMO");

    expect(adapter1).toBeInstanceOf(KhoMmoAdapter);
    expect(adapter2).toBeInstanceOf(KhoMmoAdapter);
  });

  it("should mock buyProduct safely in test environment for all new adapters", async () => {
    const canboso = getSupplierAdapter("DKEY");
    const dbot = getSupplierAdapter("CHODAUMOI");
    const khommo = getSupplierAdapter("KHOMMO");

    const res1 = await canboso.buyProduct(
      { baseUrl: "https://canboso.com", apiKey: "test" },
      "prod_dkey_123",
      1,
      "ORD_TEST_1"
    );
    expect(res1.success).toBe(true);
    expect(res1.deliveredKeys.length).toBeGreaterThan(0);

    const res2 = await dbot.buyProduct(
      { baseUrl: "https://dbot.pro.vn", apiKey: "test" },
      "prod_dbot_123",
      1,
      "ORD_TEST_2"
    );
    expect(res2.success).toBe(true);
    expect(res2.deliveredKeys.length).toBeGreaterThan(0);

    const res3 = await khommo.buyProduct(
      { baseUrl: "https://api.khommo.vn", apiKey: "test" },
      "prod_khommo_123",
      1,
      "ORD_TEST_3"
    );
    expect(res3.success).toBe(true);
    expect(res3.deliveredKeys.length).toBeGreaterThan(0);
  });

  it("CanbosoAdapter coalesces concurrent fetchProductInfo calls and retries 503 CATALOG_BUSY", async () => {
    const adapter = new CanbosoAdapter();
    adapter.clearCache();

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: false,
        status: 503,
        json: async () => ({
          success: false,
          code: "CATALOG_BUSY",
          message: "Catalog temporarily unavailable",
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          success: true,
          products: [
            {
              productId: "6a339d1b086ed556b9f71e01",
              name: "Capcut Pro 1 Tháng BHF",
              price: { amount: 40000, currency: "VND" },
              availability: { available: 0, sold: 100 },
            },
            {
              productId: "6b0b724a4430d2e65c6c505e",
              name: "CAPCUT PRO CÁ NHÂN 30 Ngày BHF",
              price: { amount: 43000, currency: "VND" },
              availability: { available: 83, sold: 7573 },
            },
          ],
        }),
      });
    global.fetch = fetchMock as any;

    const creds = { baseUrl: "https://canboso.com", apiKey: "buyer-key-1" };
    const [p1, p2] = await Promise.all([
      adapter.fetchProductInfo(creds, "6a339d1b086ed556b9f71e01"),
      adapter.fetchProductInfo(creds, "6b0b724a4430d2e65c6c505e"),
    ]);

    expect(p1.inStock).toBe(0);
    expect(p2.inStock).toBe(83);
    expect(p2.price).toBe(43000);
    // Coalesced into 1 failed attempt (503) + 1 successful retry = 2 total fetches instead of 2 parallel bursts
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("CanbosoAdapter serves stale cached catalog if retry attempts still fail with 503", async () => {
    const adapter = new CanbosoAdapter();
    adapter.clearCache();

    const fetchMock = vi.fn().mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({
        success: true,
        products: [
          {
            productId: "6b0b724a4430d2e65c6c505e",
            name: "CAPCUT PRO CÁ NHÂN 30 Ngày BHF",
            price: { amount: 43000, currency: "VND" },
            availability: { available: 83, sold: 7573 },
          },
        ],
      }),
    });
    global.fetch = fetchMock as any;

    const creds = { baseUrl: "https://canboso.com", apiKey: "buyer-key-2" };
    const first = await adapter.fetchProductInfo(creds, "6b0b724a4430d2e65c6c505e");
    expect(first.inStock).toBe(83);

    // Expire fresh TTL only (keep stale cache well within 15m window)
    (adapter as any).cache.get("https://canboso.com::buyer-key-2").timestamp =
      Date.now() - 90 * 1000;

    global.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 503,
      json: async () => ({
        success: false,
        code: "CATALOG_BUSY",
        message: "Catalog temporarily unavailable",
      }),
    }) as any;

    const fallback = await adapter.fetchProductInfo(creds, "6b0b724a4430d2e65c6c505e");
    expect(fallback.inStock).toBe(83);
    expect(fallback.price).toBe(43000);
  });

  it("CanbosoAdapter.checkBalance retries 503 and throws on persistent failure instead of returning 0", async () => {
    const adapter = new CanbosoAdapter();
    global.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 503,
      json: async () => ({ success: false, message: "Service busy" }),
    }) as any;

    await expect(
      adapter.checkBalance({ baseUrl: "https://canboso.com", apiKey: "buyer-key-3" })
    ).rejects.toThrow(/Canboso checkBalance failed/i);
  });
});
