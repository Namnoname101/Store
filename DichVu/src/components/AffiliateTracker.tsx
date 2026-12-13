"use client";

import { useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { verifyAndSaveReferralCoupon } from "@/lib/coupon-auto";

export default function AffiliateTracker() {
  const searchParams = useSearchParams();

  useEffect(() => {
    const ref =
      searchParams?.get("coupon") ||
      searchParams?.get("ref") ||
      searchParams?.get("ctv");
    if (ref && typeof ref === "string" && ref.trim()) {
      void verifyAndSaveReferralCoupon(ref);
    }
  }, [searchParams]);

  return null;
}
