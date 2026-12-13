"use client";

import React, { useEffect, useRef, useState } from "react";
import { CheckCircle2, Loader2, Tag, Ticket, X as CloseIcon } from "lucide-react";
import { formatVND } from "@/lib/product-types";
import {
  clearSavedReferralCoupon,
  getSavedReferralCoupon,
  isTerminalInvalidCoupon,
  REFERRAL_SAVED_EVENT,
  saveReferralCoupon,
  validateCouponCodeClient,
  type AppliedCouponInfo,
} from "@/lib/coupon-auto";

export interface CouponFeedbackState {
  type: "success" | "error";
  message: string;
}

interface CtvCouponBoxProps {
  couponCode: string;
  onCouponCodeChange: (code: string) => void;
  appliedCoupon: AppliedCouponInfo | null;
  onAppliedCouponChange: (coupon: AppliedCouponInfo | null) => void;
  feedback?: CouponFeedbackState | null;
  onFeedbackChange?: (feedback: CouponFeedbackState | null) => void;
  totalPrice: number;
  disabled?: boolean;
  disableAutoApply?: boolean;
  inputId?: string;
  compact?: boolean;
}

/**
 * High-visibility, always-open CTV Referral & Discount Code Card.
 * Auto-applies saved `?ref=` / `?ctv=` referral codes and recalculates savings on total changes.
 */
export default function CtvCouponBox({
  couponCode,
  onCouponCodeChange,
  appliedCoupon,
  onAppliedCouponChange,
  feedback: controlledFeedback,
  onFeedbackChange,
  totalPrice,
  disabled = false,
  disableAutoApply = false,
  inputId = "couponCode",
  compact = false,
}: CtvCouponBoxProps) {
  const [isValidating, setIsValidating] = useState(false);
  const [localFeedback, setLocalFeedback] = useState<CouponFeedbackState | null>(null);
  const autoAppliedRef = useRef(false);

  const feedback = controlledFeedback !== undefined ? controlledFeedback : localFeedback;
  const setFeedback = (next: CouponFeedbackState | null) => {
    setLocalFeedback(next);
    onFeedbackChange?.(next);
  };

  const applyCode = async (rawCode: string, silentIfInvalid = false) => {
    const clean = rawCode.trim().toUpperCase();
    if (!clean) {
      setFeedback({ type: "error", message: "Vui lòng nhập mã CTV hoặc mã giảm giá" });
      return;
    }

    setIsValidating(true);
    if (!silentIfInvalid) {
      setFeedback(null);
    }

    try {
      const data = await validateCouponCodeClient(clean, totalPrice);
      if (data.valid) {
        onCouponCodeChange(data.code);
        onAppliedCouponChange({
          code: data.code,
          discountAmount: data.discountAmount,
          finalTotal: data.finalTotal,
        });
        saveReferralCoupon(data.code);
        setFeedback({
          type: "success",
          message: `Đã áp dụng mã ${data.code} • Giảm ${formatVND(data.discountAmount)}`,
        });
      } else {
        onAppliedCouponChange(null);
        if (silentIfInvalid) {
          if (isTerminalInvalidCoupon(data) || data.reason === "SELF_REFERRAL") {
            clearSavedReferralCoupon();
            onCouponCodeChange("");
          } else if (data.reason === "MIN_ORDER") {
            setFeedback({
              type: "error",
              message: data.message || "Chưa đạt giá trị đơn tối thiểu để áp dụng mã",
            });
          }
        } else {
          setFeedback({
            type: "error",
            message: data.message || "Mã CTV hoặc mã giảm giá không hợp lệ",
          });
        }
      }
    } catch {
      if (!silentIfInvalid) {
        setFeedback({
          type: "error",
          message: "Không thể kiểm tra mã lúc này. Vui lòng thử lại.",
        });
      }
    } finally {
      setIsValidating(false);
    }
  };

  // Auto-apply saved CTV referral coupon from URL (`?coupon=...` / `?ref=...` / `?ctv=...`) once on mount
  useEffect(() => {
    if (disableAutoApply || autoAppliedRef.current || appliedCoupon || totalPrice <= 0) return;
    const saved = getSavedReferralCoupon();
    if (!saved) return;
    autoAppliedRef.current = true;
    onCouponCodeChange(saved);
    void applyCode(saved, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [disableAutoApply, totalPrice]);

  // React immediately when a referral param finishes async verification on landing directly on a checkout page
  useEffect(() => {
    if (disableAutoApply || typeof window === "undefined") return;
    const handleSaved = (evt: Event) => {
      if (totalPrice <= 0) return;
      const customDetail = (evt as CustomEvent<string>).detail;
      const nextCode = (typeof customDetail === "string" ? customDetail : getSavedReferralCoupon())
        .trim()
        .toUpperCase();
      if (!nextCode) return;
      if (appliedCoupon?.code === nextCode || couponCode.trim().toUpperCase() === nextCode) return;
      autoAppliedRef.current = true;
      onCouponCodeChange(nextCode);
      void applyCode(nextCode, true);
    };
    window.addEventListener(REFERRAL_SAVED_EVENT, handleSaved);
    return () => window.removeEventListener(REFERRAL_SAVED_EVENT, handleSaved);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [disableAutoApply, totalPrice, appliedCoupon, couponCode]);

  // Keep discount amount synced whenever quantity / price tier changes while a coupon is active
  const prevPriceRef = useRef<number>(totalPrice);
  useEffect(() => {
    if (prevPriceRef.current === totalPrice) return;
    prevPriceRef.current = totalPrice;
    if (!appliedCoupon || totalPrice <= 0) return;

    let cancelled = false;
    void validateCouponCodeClient(appliedCoupon.code, totalPrice).then((data) => {
      if (cancelled) return;
      if (data.valid) {
        onAppliedCouponChange({
          code: data.code,
          discountAmount: data.discountAmount,
          finalTotal: data.finalTotal,
        });
        setFeedback({
          type: "success",
          message: `Đã áp dụng mã ${data.code} • Giảm ${formatVND(data.discountAmount)}`,
        });
      } else {
        onAppliedCouponChange(null);
        setFeedback({
          type: "error",
          message: data.message || "Mã không đủ điều kiện với mức giá mới",
        });
      }
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [totalPrice]);

  const handleRemove = () => {
    onAppliedCouponChange(null);
    onCouponCodeChange("");
    setFeedback(null);
    clearSavedReferralCoupon();
  };

  return (
    <div
      className={`rounded-xl border transition-colors ${
        appliedCoupon
          ? "border-emerald-500/40 bg-emerald-500/[0.06]"
          : "border-primary/25 bg-primary/[0.03]"
      } ${compact ? "p-3" : "p-3.5"} space-y-2`}
    >
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <label
          htmlFor={inputId}
          className="inline-flex items-center gap-1.5 text-xs sm:text-[13px] font-bold text-foreground cursor-pointer whitespace-nowrap"
        >
          <Ticket className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span>Mã CTV / Mã giảm giá</span>
        </label>
        <span className="inline-flex items-center rounded-full bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 text-[10.5px] font-bold text-emerald-700 dark:text-emerald-300 shrink-0 whitespace-nowrap">
          {appliedCoupon ? `Đã giảm ${formatVND(appliedCoupon.discountAmount)}` : "Giảm thêm 5%"}
        </span>
      </div>

      <div className="flex flex-wrap gap-2">
        <div className="relative flex-[999_1_170px] min-w-[170px]">
          <Tag className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
          <input
            id={inputId}
            type="text"
            placeholder="Mã CTV / giảm giá"
            value={couponCode}
            disabled={disabled || appliedCoupon !== null}
            onChange={(e) => {
              onCouponCodeChange(e.target.value.toUpperCase());
              if (feedback?.type === "error") setFeedback(null);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !appliedCoupon && couponCode.trim()) {
                e.preventDefault();
                void applyCode(couponCode, false);
              }
            }}
            className="w-full min-h-[44px] rounded-xl border border-input bg-background py-2.5 pl-9 pr-3 text-xs sm:text-sm font-mono uppercase text-foreground placeholder:normal-case placeholder:font-sans placeholder:text-xs placeholder:text-muted-foreground/80 focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none disabled:opacity-75 transition-colors"
          />
        </div>

        {appliedCoupon ? (
          <button
            type="button"
            onClick={handleRemove}
            disabled={disabled}
            className="flex-[1_0_auto] min-h-[44px] px-3.5 rounded-xl border border-border bg-background hover:bg-secondary text-xs font-semibold text-destructive inline-flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
          >
            <CloseIcon className="h-3.5 w-3.5" />
            <span>Bỏ mã</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => void applyCode(couponCode, false)}
            disabled={isValidating || !couponCode.trim() || disabled}
            className="flex-[1_0_auto] min-h-[44px] px-4 rounded-xl bg-foreground text-background hover:opacity-90 disabled:opacity-45 text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 transition-opacity cursor-pointer whitespace-nowrap"
          >
            {isValidating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <span>Áp dụng</span>
            )}
          </button>
        )}
      </div>

      {feedback ? (
        <p
          className={`text-xs flex items-center gap-1.5 ${
            feedback.type === "success"
              ? "text-emerald-700 dark:text-emerald-300 font-semibold"
              : "text-destructive font-medium"
          }`}
        >
          {feedback.type === "success" && <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />}
          <span>{feedback.message}</span>
        </p>
      ) : (
        <p className="text-[11px] text-muted-foreground leading-snug">
          Có mã giới thiệu từ CTV (VD: <span className="font-mono">CTV_...</span>)? Nhập tại đây hoặc bấm <strong>Mua ngay</strong> để tự động áp dụng.
        </p>
      )}
    </div>
  );
}
