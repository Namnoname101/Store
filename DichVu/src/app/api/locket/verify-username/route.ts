import { NextRequest, NextResponse } from "next/server";
import { verifyLocketUsernameLive } from "@/services/locket-verify.service";
import { checkRateLimit, getClientIp } from "@/lib/rate-limiter";

export async function POST(req: NextRequest) {
  try {
    const clientIp = getClientIp(req);
    const rate = checkRateLimit(`locket-verify:${clientIp}`, {
      limit: 20,
      windowMs: 60 * 1000,
    });
    if (!rate.success) {
      return NextResponse.json(
        {
          ok: false,
          exists: false,
          error: "Bạn kiểm tra quá nhanh. Vui lòng chờ giây lát rồi thử lại.",
        },
        { status: 429, headers: { "Retry-After": "60" } }
      );
    }

    const body = await req.json().catch(() => null);
    const rawUsername = typeof body?.username === "string" ? body.username : "";

    const result = await verifyLocketUsernameLive(rawUsername);
    if (!result.ok) {
      return NextResponse.json(
        {
          ok: false,
          exists: false,
          error: result.error || "Không thể kiểm tra tài khoản Locket lúc này.",
        },
        { status: result.statusCode || 400 }
      );
    }

    if (!result.exists || !result.profile) {
      return NextResponse.json({
        ok: true,
        exists: false,
        username: result.username,
        error: result.error,
      });
    }

    return NextResponse.json({
      ok: true,
      exists: true,
      profile: result.profile,
    });
  } catch (err: any) {
    console.error("[API /locket/verify-username] Error:", err?.message || err);
    return NextResponse.json(
      {
        ok: false,
        exists: false,
        error: "Hết thời gian kết nối khi kiểm tra tài khoản Locket. Vui lòng thử lại.",
      },
      { status: 504 }
    );
  }
}
