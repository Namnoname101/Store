export interface AppliedCouponInfo {
  code: string;
  discountAmount: number;
  finalTotal: number;
}

export interface CouponValidateResponse {
  valid: boolean;
  code: string;
  discountAmount: number;
  finalTotal: number;
  reason?: string;
  message?: string;
}

export const AUTO_COUPON_STORAGE_KEY = "khodee_auto_coupon";
export const AFFILIATE_REF_STORAGE_KEY = "khodee_affiliate_ref";
export const REFERRAL_SAVED_EVENT = "khodee:referral-saved";

const TERMINAL_INVALID_REASONS = new Set([
  "INVALID_INPUT",
  "NOT_FOUND",
  "INACTIVE",
  "EXPIRED",
  "EXHAUSTED",
]);

export function isTerminalInvalidCoupon(
  res: Pick<CouponValidateResponse, "valid" | "reason" | "message">
): boolean {
  if (res.valid) return false;
  if (res.reason && TERMINAL_INVALID_REASONS.has(res.reason)) return true;
  const msg = (res.message || "").toLowerCase();
  return (
    msg.includes("không tồn tại") ||
    msg.includes("tạm ngưng") ||
    msg.includes("hết hạn") ||
    msg.includes("hết lượt")
  );
}

export function getSavedReferralCoupon(): string {
  if (typeof window === "undefined") return "";
  try {
    const raw =
      window.localStorage.getItem(AUTO_COUPON_STORAGE_KEY) ||
      window.localStorage.getItem(AFFILIATE_REF_STORAGE_KEY) ||
      "";
    return raw.trim().toUpperCase();
  } catch {
    return "";
  }
}

export function saveReferralCoupon(rawCode: string): void {
  if (typeof window === "undefined") return;
  const clean = rawCode.trim().toUpperCase();
  if (!clean) return;
  try {
    window.localStorage.setItem(AFFILIATE_REF_STORAGE_KEY, clean);
    window.localStorage.setItem(AUTO_COUPON_STORAGE_KEY, clean);
    if (typeof window.dispatchEvent === "function" && typeof CustomEvent === "function") {
      window.dispatchEvent(new CustomEvent(REFERRAL_SAVED_EVENT, { detail: clean }));
    }
  } catch {
    // Ignore localStorage restrictions
  }
}

/**
 * Validates a URL referral/coupon param before persisting it into localStorage,
 * so mistyped, expired, or non-existent `?ref=` params never pollute future checkouts.
 */
export async function verifyAndSaveReferralCoupon(rawCode: string): Promise<boolean> {
  const clean = rawCode.trim().toUpperCase();
  if (!clean) return false;
  try {
    const res = await validateCouponCodeClient(clean, 1_000_000);
    if (res.valid || res.reason === "MIN_ORDER") {
      saveReferralCoupon(res.code || clean);
      return true;
    }
    if (isTerminalInvalidCoupon(res) && getSavedReferralCoupon() === clean) {
      clearSavedReferralCoupon();
    }
    return false;
  } catch {
    // Do not persist unverified codes when validation fails
    return false;
  }
}

export function clearSavedReferralCoupon(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(AUTO_COUPON_STORAGE_KEY);
    window.localStorage.removeItem(AFFILIATE_REF_STORAGE_KEY);
  } catch {
    // Ignore localStorage restrictions
  }
}

export async function validateCouponCodeClient(
  rawCode: string,
  cartTotal: number
): Promise<CouponValidateResponse> {
  const code = rawCode.trim().toUpperCase();
  if (!code) {
    return {
      valid: false,
      code: "",
      discountAmount: 0,
      finalTotal: cartTotal,
      message: "Vui lòng nhập mã giảm giá hoặc mã CTV",
    };
  }

  const res = await fetch("/api/coupons/validate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ code, cartTotal }),
  });
  const data = await res.json();
  return {
    valid: Boolean(data?.valid),
    code: String(data?.code || code).trim().toUpperCase(),
    discountAmount: Number(data?.discountAmount || 0),
    finalTotal: Number(data?.finalTotal ?? cartTotal),
    reason: typeof data?.reason === "string" ? data.reason : undefined,
    message: data?.message,
  };
}

/**
 * Ensures typed CTV/coupon codes are validated and applied even if the buyer clicks
 * "Mua ngay" directly without clicking the separate "Áp dụng" button first.
 */
export async function resolveCouponBeforeOrder(
  couponCode: string,
  appliedCoupon: AppliedCouponInfo | null,
  cartTotal: number
): Promise<{ ok: boolean; code?: string; applied?: AppliedCouponInfo; error?: string }> {
  const trimmed = couponCode.trim().toUpperCase();
  if (appliedCoupon && (!trimmed || appliedCoupon.code === trimmed)) {
    return { ok: true, code: appliedCoupon.code, applied: appliedCoupon };
  }
  if (!trimmed) {
    return { ok: true, code: undefined };
  }
  try {
    const res = await validateCouponCodeClient(trimmed, cartTotal);
    if (res.valid) {
      const nextApplied: AppliedCouponInfo = {
        code: res.code,
        discountAmount: res.discountAmount,
        finalTotal: res.finalTotal,
      };
      saveReferralCoupon(res.code);
      return { ok: true, code: res.code, applied: nextApplied };
    }
    return { ok: false, error: res.message || `Mã "${trimmed}" không hợp lệ` };
  } catch {
    return { ok: false, error: "Không thể kiểm tra mã CTV/giảm giá lúc này" };
  }
}
