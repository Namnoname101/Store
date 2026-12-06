import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { resetRateLimitStore } from "@/lib/rate-limiter";

vi.mock("@/lib/gemini-client", () => ({
  callGeminiCustomStream: vi.fn(async () => new ReadableStream({ start(c) { c.enqueue(new TextEncoder().encode("hello")); c.close(); } })),
  GeminiApiError: class GeminiApiError extends Error { retryable = true; },
  getGeminiErrorMessage: () => "Lỗi AI",
}));
import { POST } from "@/app/api/tools/deadline-ai/route";
import { callGeminiCustomStream } from "@/lib/gemini-client";

let testIp = 0;
function request(body: unknown) { return new NextRequest("http://localhost/api/tools/deadline-ai", { method: "POST", body: JSON.stringify(body), headers: { "content-type": "application/json", "x-forwarded-for": `test-${testIp}` } }); }
beforeEach(() => { testIp++; resetRateLimitStore(); vi.clearAllMocks(); delete process.env.DISABLE_RATE_LIMIT; });
describe("deadline AI route", () => {
  it.each([{ mode: "bad", input: "ok" }, { mode: "breakdown", input: "  " }, { mode: "humanize", input: "x".repeat(6001) }])("rejects invalid input", async body => {
    expect((await POST(request(body))).status).toBe(400);
    expect(callGeminiCustomStream).not.toHaveBeenCalled();
  });
  it.each(["breakdown", "defense", "humanize"])("streams %s", async mode => {
    const response = await POST(request({ mode, input: "Nội dung" }));
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("text/event-stream");
    expect(response.headers.get("x-ratelimit-remaining")).toBe("14");
    expect(await response.text()).toContain('"text":"hello"');
  });
  it("limits the sixteenth request", async () => {
    for (let i = 0; i < 15; i++) expect((await POST(request({ mode: "breakdown", input: "x" }))).status).toBe(200);
    const response = await POST(request({ mode: "breakdown", input: "x" }));
    expect(response.status).toBe(429);
    expect((await response.json()).reset).toBeTypeOf("number");
    expect(callGeminiCustomStream).toHaveBeenCalledTimes(15);
  });
  it("retains the one-hour limit after shared cache cleanup", async () => {
    vi.useFakeTimers();
    try {
      expect((await POST(request({ mode: "breakdown", input: "x" }))).status).toBe(200);
      vi.advanceTimersByTime(11 * 60 * 1000);
      for (let i = 0; i < 14; i++) expect((await POST(request({ mode: "breakdown", input: "x" }))).status).toBe(200);
      expect((await POST(request({ mode: "breakdown", input: "x" }))).status).toBe(429);
    } finally { vi.useRealTimers(); }
  });
});
