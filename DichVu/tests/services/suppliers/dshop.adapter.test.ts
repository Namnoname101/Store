import { afterEach, describe, expect, it, vi } from "vitest";
import {
  buildDShopRequestId,
  DShopApiAdapter,
} from "@/services/suppliers/adapters/dshop.adapter";

const creds = {
  baseUrl: "https://example.test/api/buyer/v1///",
  apiKey: "dshop-test-secret",
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("DShopApiAdapter", () => {
  it("reads the VND balance", async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ data: { balance_vnd: "150000.4", balance_usdt: "99" } }));
    vi.stubGlobal("fetch", fetchMock);

    expect(await new DShopApiAdapter().checkBalance(creds)).toBe(150000);
    expect(fetchMock.mock.calls[0][0]).toBe("https://example.test/api/buyer/v1/balance");
    expect(fetchMock.mock.calls[0][1].headers).toMatchObject({
      Authorization: "Bearer dshop-test-secret",
      Accept: "application/json",
    });
  });

  it("maps product stock and price and caches product lists briefly", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({
        data: [
          { product_id: "sku-1", title: "One", price_vnd: "30000.4", available_quantity: "6.9", stock_unlimited: false },
          { product_id: "sku-2", title: "Unlimited", price_vnd: 10, available_quantity: 0, stock_unlimited: true },
        ],
      })
    );
    vi.stubGlobal("fetch", fetchMock);
    const adapter = new DShopApiAdapter();

    await expect(adapter.fetchProductInfo(creds, " sku-1 ")).resolves.toMatchObject({
      supplierProductCode: "sku-1", name: "One", price: 30000, inStock: 6,
    });
    await expect(adapter.fetchProductInfo(creds, "sku-2")).resolves.toMatchObject({
      price: 10, inStock: 99,
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("does not retain failed product responses in cache", async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(jsonResponse({ error: { code: "TEMPORARY", message: "try again" } }, 503))
      .mockResolvedValueOnce(jsonResponse({ data: [{ product_id: "sku-1", title: "One", price_vnd: 100, available_quantity: 1 }] }));
    vi.stubGlobal("fetch", fetchMock);
    const adapter = new DShopApiAdapter();

    await expect(adapter.fetchProductInfo(creds, "sku-1")).rejects.toThrow("TEMPORARY");
    await expect(adapter.fetchProductInfo(creds, "sku-1")).resolves.toMatchObject({ price: 100 });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("invalidates its product cache after a purchase", async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(jsonResponse({ data: [{ product_id: "sku-1", title: "One", price_vnd: 10, available_quantity: 2 }] }))
      .mockResolvedValueOnce(jsonResponse({ data: { order_code: "D-123", status: "delivered", items: [{ lines: ["key-1"] }] } }))
      .mockResolvedValueOnce(jsonResponse({ data: [{ product_id: "sku-1", title: "One", price_vnd: 10, available_quantity: 1 }] }));
    vi.stubGlobal("fetch", fetchMock);
    const adapter = new DShopApiAdapter();

    await adapter.fetchProductInfo(creds, "sku-1");
    await adapter.buyProduct(creds, "sku-1", 1, "ORDER-1234");
    await adapter.fetchProductInfo(creds, "sku-1");
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("purchases and sanitizes delivered lines", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({ data: { order_code: "MMO-1", status: "delivered", items: [{ lines: ["  email@example.com|pass|2fa  ", "second-key"] }] } })
    );
    vi.stubGlobal("fetch", fetchMock);
    const result = await new DShopApiAdapter().buyProduct(creds, "sku-1", 2, "ORDER-1234");

    expect(result).toMatchObject({ success: true, upstreamOrderId: "MMO-1", deliveredKeys: ["email@example.com|pass|2fa", "second-key"] });
    expect(fetchMock.mock.calls[0][1].headers["Content-Type"]).toBe("application/json");
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({
      product_id: "sku-1", qty: 2, request_id: "ORDER-1234",
    });
  });

  it("polls a paid order until the delivered response arrives", async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(jsonResponse({ data: { order_code: "MMO/123", status: "paid", items: [] } }))
      .mockResolvedValueOnce(jsonResponse({ data: { order_code: "MMO/123", status: "delivered", items: [{ line: "delivered-key" }] } }));
    vi.stubGlobal("fetch", fetchMock);

    const pending = new DShopApiAdapter().buyProduct(creds, "sku-1", 1, "ORDER-1234");
    await vi.advanceTimersByTimeAsync(1200);
    const result = await pending;
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[1][0]).toBe("https://example.test/api/buyer/v1/orders/MMO%2F123");
    expect(result).toMatchObject({ success: true, deliveredKeys: ["delivered-key"] });
  });

  it("builds deterministic valid request IDs for unusual and long order codes", () => {
    const cases = ["short", "!!!", "订单/with spaces", "x".repeat(120)];
    for (const orderCode of cases) {
      const id = buildDShopRequestId(orderCode);
      expect(id).toBe(buildDShopRequestId(orderCode));
      expect(id).toMatch(/^[A-Za-z0-9_-]{8,64}$/);
    }
    expect(buildDShopRequestId()).toMatch(/^req_[a-f0-9]{24}$/);
  });

  it.each([
    [402, "INSUFFICIENT_BALANCE"],
    [409, "INSUFFICIENT_STOCK"],
    [422, "PRODUCT_NOT_AVAILABLE"],
  ])("maps HTTP %i %s without exposing the bearer token", async (status, code) => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({ error: { code, message: "Request rejected" } }, status)
    );
    vi.stubGlobal("fetch", fetchMock);
    const result = await new DShopApiAdapter().buyProduct(creds, "sku-1", 1, "ORDER-1234");

    expect(result.success).toBe(false);
    expect(result.error).toContain(code);
    expect(`${result.error} ${JSON.stringify(result.rawResponse)}`).not.toContain(creds.apiKey);
    if (status === 402) expect(result.error).toContain("Số dư ví DShop chưa đủ");
  });
});
