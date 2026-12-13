"use client";

import { useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { saveReferralCoupon } from "@/lib/coupon-auto";

export default function AffiliateTracker() {
  const searchParams = useSearchParams();

  useEffect(() => {
    const ref =
      searchParams?.get("ref") ||
      searchParams?.get("ctv") ||
      searchParams?.get("code") ||
      searchParams?.get("coupon");
    if (ref && typeof ref === "string" && ref.trim()) {
      saveReferralCoupon(ref);
    }
  }, [searchParams]);

  return null;
}
