import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { verifyInternalDaemonSecret } from "@/lib/admin-auth";
import { extractDeliveredSecret } from "@/services/suppliers/secret-parser";
import { XoaiNonAdapter } from "@/services/suppliers/adapters/xoainon.adapter";
import { sanitizeDeliveredKeys } from "@/services/suppliers/adapters/taphoammo.adapter";
import { validateSmmTargetLinkForMessenger } from "@/services/facebook-messenger/fb-checkout-input";
import { CaidatLocketAdapter } from "@/services/suppliers/adapters/caidat-locket.adapter";
import { LocketAdapter } from "@/services/suppliers/adapters/locket.adapter";
import { HackTimAdapter } from "@/services/suppliers/adapters/hacktim.adapter";
import { POST as paymentWebhookPost } from "@/app/api/webhooks/payment/route";
import { GET as adminSummaryGet } from "@/app/api/admin/summary/route";
import { createAdminSessionToken, ADMIN_COOKIE_NAME } from "@/lib/admin-auth";
import { NextRequest } from "next/server";

describe("Security & Reliability Remediation Regressions", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it("verifyInternalDaemonSecret rejects requests with fly-client-ip header", async () => {
    process.env.CRON_SECRET = "super-strong-cron-secret-value-123456";
    const externalReq = new Request("http://localhost:3000/api/admin/suppliers/sync", {
      headers: {
        "x-internal-secret": process.env.CRON_SECRET,
        "fly-client-ip": "1.2.3.4",
      },
    });
    expect(await verifyInternalDaemonSecret(externalReq)).toBe(false);

    const loopbackReq = new Request("http://127.0.0.1:3000/api/admin/suppliers/sync", {
      headers: {
        "x-internal-secret": process.env.CRON_SECRET,
      },
    });
    expect(await verifyInternalDaemonSecret(loopbackReq)).toBe(true);
  });

  it("verifyInternalDaemonSecret rejects short/missing CRON_SECRET", async () => {
    process.env.CRON_SECRET = "short";
    const req = new Request("http://127.0.0.1:3000/api/admin/suppliers/sync", {
      headers: { "x-internal-secret": "short" },
    });
    expect(await verifyInternalDaemonSecret(req)).toBe(false);
  });

  it("secret-parser rejects HTML maintenance pages and unparsed JSON metadata", () => {
    const htmlParsed = extractDeliveredSecret(
      "<!DOCTYPE html><html><head><title>502 Bad Gateway</title></head><body>Maintenance</body></html>"
    );
    expect(htmlParsed.isNoticeOnly).toBe(true);
    expect(htmlParsed.deliveredKeys).toEqual([]);

    const jsonParsed = extractDeliveredSecret(
      JSON.stringify({ status: "pending", order_id: 12345, message: "waiting" })
    );
    expect(jsonParsed.isNoticeOnly).toBe(true);
    expect(jsonParsed.deliveredKeys).toEqual([]);
  });

  it("XoaiNonAdapter returns empty array for unrecognized JSON objects instead of JSON.stringify", () => {
    const adapter = new XoaiNonAdapter();
    expect(adapter.parseDeliveryCredentials({ data: { status: "processing", id: 99 } })).toEqual([]);
    expect(adapter.parseDeliveryCredentials({ data: [{ foo: "bar" }] })).toEqual([]);
  });

  it("sanitizeDeliveredKeys drops unrecognized metadata objects", () => {
    expect(sanitizeDeliveredKeys([{ status: "ok", id: 1 }])).toEqual([]);
    expect(sanitizeDeliveredKeys([{ content: "user@mail.com|pass123" }])).toEqual([
      "user@mail.com|pass123",
    ]);
  });

  it("validateSmmTargetLinkForMessenger checks parsed hostname strictly", () => {
    expect(
      validateSmmTargetLinkForMessenger(
        "https://evil.com/tiktok.com/@fake",
        "Tăng Follow TikTok",
        "dich-vu-mxh"
      )
    ).toBeTruthy();

    expect(
      validateSmmTargetLinkForMessenger(
        "https://www.tiktok.com/@legit",
        "Tăng Follow TikTok",
        "dich-vu-mxh"
      )
    ).toBeNull();
  });

  it("CaidatLocketAdapter rejects quantity > 1 cleanly", async () => {
    const adapter = new CaidatLocketAdapter();
    const res = await adapter.buyProduct(
      { baseUrl: "https://caidat.xyz/api/v1", apiKey: "k" },
      "year",
      2,
      "ORD_TEST",
      { customerNote: "locketuser" }
    );
    expect(res.success).toBe(false);
    expect(res.error).toMatch(/số lượng = 1/i);
  });

  it("LocketAdapter rejects non-numeric product_id instead of sending NaN/null", async () => {
    const adapter = new LocketAdapter();
    const fetchSpy = vi.spyOn(global, "fetch");
    const res = await adapter.buyProduct(
      { baseUrl: "https://example.com", apiKey: "k" },
      "abc_not_a_number",
      1,
      "ORD_TEST"
    );
    expect(res.success).toBe(false);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("HackTimAdapter tags single-chunk deliveries with [SPLIT_PLACED_QTY:N]", async () => {
    vi.spyOn(global, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify({ order: 998877 }), { status: 200 })
    );
    const adapter = new HackTimAdapter();
    const res = await adapter.buyProduct(
      { baseUrl: "https://hacktim.com/api/v2", apiKey: "k" },
      "1234",
      250,
      "ORD_TEST",
      { link: "https://www.tiktok.com/@test" }
    );
    expect(res.success).toBe(true);
    expect(res.deliveredKeys[0]).toContain("[SPLIT_PLACED_QTY:250]");
  });

  it("payment webhook ignores transferType='out' withdrawals", async () => {
    process.env.PAYMENT_WEBHOOK_SECRET = "webhook-secret-test-value-123456";
    const req = new NextRequest("http://localhost:3000/api/webhooks/payment", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-webhook-secret": process.env.PAYMENT_WEBHOOK_SECRET,
      },
      body: JSON.stringify({
        id: 987654321,
        transferType: "out",
        transferAmount: 50000,
        content: "ORD123456",
      }),
    });
    const res = await paymentWebhookPost(req);
    const data = await res.json();
    expect(res.status).toBe(200);
    expect(data.ignored).toBe(true);
  });

  it("GET /api/admin/summary enforces admin auth and returns action counts", async () => {
    const unauthReq = new NextRequest("http://localhost:3000/api/admin/summary");
    const unauthRes = await adminSummaryGet(unauthReq);
    expect(unauthRes.status).toBe(401);

    const token = await createAdminSessionToken();
    const authReq = new NextRequest("http://localhost:3000/api/admin/summary", {
      headers: { cookie: `${ADMIN_COOKIE_NAME}=${token}` },
    });
    const authRes = await adminSummaryGet(authReq);
    expect(authRes.status).toBe(200);
    const data = await authRes.json();
    expect(data.success).toBe(true);
    expect(typeof data.counts.actionOrdersCount).toBe("number");
    expect(typeof data.counts.pendingReconciliationCount).toBe("number");
    expect(typeof data.counts.pendingWithdrawalsCount).toBe("number");
    expect(typeof data.counts.lowStockCount).toBe("number");
    expect(typeof data.counts.todayRevenue).toBe("number");
  });
});
