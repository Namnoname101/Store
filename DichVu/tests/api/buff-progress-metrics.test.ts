import { describe, it, expect } from "vitest";
import { computeBuffMetrics } from "@/services/buff-progress.service";

describe("computeBuffMetrics - Real-time SMM Upstream Truth", () => {
  it("prevents fake 100% when SMM order is Pending with remains: 0 (The HackTim Bug)", () => {
    // When HackTim receives an order, it initially returns status: "Pending", start_count: 0, remains: 0
    const result = computeBuffMetrics({
      totalQuantity: 50,
      rawStatus: "Pending",
      serverStartCount: 0,
      serverRemains: 0,
    });

    expect(result.stage).toBe("INITIALIZING");
    expect(result.startCount).toBe(0);
    expect(result.remains).toBe(50);
    expect(result.deliveredCount).toBe(0);
    expect(result.progressPercent).toBe(0);
    expect(result.currentCount).toBeUndefined();
    expect(result.targetCount).toBeUndefined();
  });

  it("calculates real progress when upstream starts pushing and scans base followers", () => {
    // When HackTim bot starts, start_count is 120, remains is 35 (out of 50)
    const result = computeBuffMetrics({
      totalQuantity: 50,
      rawStatus: "In progress",
      serverStartCount: 120,
      serverRemains: 35,
    });

    expect(result.stage).toBe("IN_PROGRESS");
    expect(result.startCount).toBe(120);
    expect(result.deliveredCount).toBe(15);
    expect(result.remains).toBe(35);
    expect(result.progressPercent).toBe(30); // 15 / 50 = 30%
    expect(result.currentCount).toBe(135); // 120 + 15
    expect(result.targetCount).toBe(170); // 120 + 50
  });

  it("marks as 100% when upstream reports Completed", () => {
    const result = computeBuffMetrics({
      totalQuantity: 50,
      rawStatus: "Completed",
      serverStartCount: 120,
      serverRemains: 0,
    });

    expect(result.stage).toBe("COMPLETED");
    expect(result.startCount).toBe(120);
    expect(result.deliveredCount).toBe(50);
    expect(result.remains).toBe(0);
    expect(result.progressPercent).toBe(100);
    expect(result.currentCount).toBe(170);
    expect(result.targetCount).toBe(170);
  });

  it("handles Partial status properly with remaining refunded amount", () => {
    const result = computeBuffMetrics({
      totalQuantity: 100,
      rawStatus: "Partial",
      serverStartCount: 500,
      serverRemains: 40,
    });

    expect(result.stage).toBe("PARTIAL");
    expect(result.startCount).toBe(500);
    expect(result.deliveredCount).toBe(60);
    expect(result.remains).toBe(40);
    expect(result.progressPercent).toBe(60);
    expect(result.currentCount).toBe(560);
  });

  it("handles Cancelled status safely", () => {
    const result = computeBuffMetrics({
      totalQuantity: 50,
      rawStatus: "Cancelled",
      serverStartCount: 0,
      serverRemains: 50,
    });

    expect(result.stage).toBe("CANCELLED");
    expect(result.deliveredCount).toBe(0);
    expect(result.remains).toBe(50);
    expect(result.progressPercent).toBe(0);
  });

  it("locks baseline immediately while Pending and promotes to IN_PROGRESS as soon as live views increase", () => {
    // Immediately at t=0: TikTok baseline scanned at 818 while HackTim is still Pending
    const initial = computeBuffMetrics({
      totalQuantity: 1000,
      rawStatus: "Pending",
      serverStartCount: 0,
      serverRemains: 0,
      baselineStartCount: 818,
      liveCurrentCount: 818,
    });
    expect(initial.stage).toBe("INITIALIZING");
    expect(initial.hasStartCount).toBe(true);
    expect(initial.startCount).toBe(818);
    expect(initial.currentCount).toBe(818);
    expect(initial.targetCount).toBe(1818);

    // Mid-run: TikTok reaches 1,240 views (+422) even before HackTim updates remains
    const live = computeBuffMetrics({
      totalQuantity: 1000,
      rawStatus: "Pending",
      serverStartCount: 0,
      serverRemains: 1000,
      baselineStartCount: 818,
      liveCurrentCount: 1240,
    });
    expect(live.stage).toBe("IN_PROGRESS");
    expect(live.deliveredCount).toBe(422);
    expect(live.remains).toBe(578);
    expect(live.progressPercent).toBe(42);
    expect(live.currentCount).toBe(1240);
    expect(live.targetCount).toBe(1818);
  });

  it("handles valid 0-view baseline without stalling when live scanner confirms 0", () => {
    const zeroInit = computeBuffMetrics({
      totalQuantity: 1000,
      rawStatus: "Pending",
      baselineStartCount: 0,
      liveCurrentCount: 0,
    });
    expect(zeroInit.hasStartCount).toBe(true);
    expect(zeroInit.startCount).toBe(0);
    expect(zeroInit.currentCount).toBe(0);
    expect(zeroInit.targetCount).toBe(1000);
  });
});
