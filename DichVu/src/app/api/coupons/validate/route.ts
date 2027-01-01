export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { validateCoupon } from "@/services/coupon.service";
import { getAuthenticatedUser } from "@/lib/key-security";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const { code, cartTotal } = body;

    if (!code || typeof code !== "string") {
      return NextResponse.json(
        { valid: false, message: "Vui lòng nhập mã giảm giá hoặc mã CTV" },
        { status: 400 }
      );
    }

    const total =
      typeof cartTotal === "number" && Number.isFinite(cartTotal) && cartTotal > 0
        ? Math.floor(cartTotal)
        : 0;
    const authUser = await getAuthenticatedUser(req).catch(() => null);
    const result = await validateCoupon(code, total, authUser?.userId);

    return NextResponse.json({
      valid: result.valid,
      code: result.coupon?.code || code.trim().toUpperCase(),
      discountAmount: result.discountAmount,
      finalTotal: result.finalTotal,
      reason: result.reason,
      message: result.message,
    });
  } catch (err: any) {
    return NextResponse.json(
      { valid: false, message: "Lỗi hệ thống khi kiểm tra mã giảm giá" },
      { status: 500 }
    );
  }
}
