export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { regeneratePaymentIntent } from "@/services/payment-intent.service";
import { checkRateLimit, getClientIp } from "@/lib/rate-limiter";
import { getUserSession } from "@/lib/user-auth";
import { requireAdminAuth } from "@/lib/admin-auth";

export async function POST(
  request: Request,
  { params }: { params: { orderCode: string } }
) {
  try {
    const clientIp = getClientIp(request);
    const rate = checkRateLimit(`regen-qr:${clientIp}`, {
      limit: 10,
      windowMs: 60 * 1000,
    });
    if (!rate.success) {
      return NextResponse.json(
        { success: false, error: "Bạn thao tác quá nhanh. Vui lòng thử lại sau 1 phút." },
        { status: 429, headers: { "Retry-After": "60" } }
      );
    }

    const { orderCode } = params;
    if (!orderCode) {
      return NextResponse.json(
        { success: false, error: "Mã đơn hàng không hợp lệ" },
        { status: 400 }
      );
    }

    let token: string | undefined;
    try {
      const body = await request.json();
      token = body?.accessToken || body?.token;
    } catch {
      const url = new URL(request.url);
      token = url.searchParams.get("token") || undefined;
    }

    const userSession = await getUserSession(request);
    const adminSession = !userSession ? await requireAdminAuth(request) : null;

    const result = await regeneratePaymentIntent(orderCode, token, {
      userId: userSession?.userId,
      isAdmin: Boolean(adminSession),
    });

    return NextResponse.json(result);
  } catch (error: any) {
    const msg = error?.message || "Lỗi tạo lại mã QR";
    const status = /quyền|xác thực|unauthorized/i.test(msg) ? 403 : 400;
    return NextResponse.json({ success: false, error: msg }, { status });
  }
}
