import { describe, it, expect, beforeEach, vi } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import CtvCouponBox from "@/components/CtvCouponBox";
import {
  clearSavedReferralCoupon,
  getSavedReferralCoupon,
  resolveCouponBeforeOrder,
  saveReferralCoupon,
} from "@/lib/coupon-auto";

describe("CTV Coupon Box & Auto-Apply Helper", () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    vi.stubGlobal("window", {
      localStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => {
          store.set(k, String(v));
        },
        removeItem: (k: string) => {
          store.delete(k);
        },
      },
    });
  });

  it("saves, reads, and clears referral coupon codes cleanly", () => {
    expect(getSavedReferralCoupon()).toBe("");
    saveReferralCoupon("  ctv_nam123  ");
    expect(getSavedReferralCoupon()).toBe("CTV_NAM123");
    clearSavedReferralCoupon();
    expect(getSavedReferralCoupon()).toBe("");
  });

  it("auto-validates a typed CTV code during resolveCouponBeforeOrder even if buyer did not click Apply first", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        json: async () => ({
          valid: true,
          code: "CTV_NAM",
          discountAmount: 4450,
          finalTotal: 84550,
          message: "Áp dụng thành công",
        }),
      })
    );

    const res = await resolveCouponBeforeOrder("ctv_nam", null, 89000);
    expect(res.ok).toBe(true);
    expect(res.code).toBe("CTV_NAM");
    expect(res.applied?.discountAmount).toBe(4450);
    expect(getSavedReferralCoupon()).toBe("CTV_NAM");
  });

  it("renders always-visible CTV/Coupon input without collapsing behind a hidden accordion", () => {
    const html = renderToStaticMarkup(
      React.createElement(CtvCouponBox, {
        couponCode: "",
        onCouponCodeChange: () => {},
        appliedCoupon: null,
        onAppliedCouponChange: () => {},
        totalPrice: 89000,
      })
    );

    expect(html).toContain("Mã CTV / Mã giảm giá");
    expect(html).toContain("Giảm thêm 5%");
    expect(html).toContain("<input");
    expect(html).toContain("Áp dụng");
  });
});
