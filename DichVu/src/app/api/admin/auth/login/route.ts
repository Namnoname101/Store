export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import {
  verifyAdminPassword,
  createAdminSessionToken,
  getAdminCookieOptions,
} from "@/lib/admin-auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limiter";

export async function POST(req: NextRequest) {
  try {
    const clientIp = getClientIp(req);
    const rate = checkRateLimit(`admin-login:${clientIp}`, {
      limit: 5,
      windowMs: 15 * 60 * 1000,
    });
    if (!rate.success) {
      return NextResponse.json(
        { error: "Quá nhiều lần đăng nhập sai. Vui lòng thử lại sau 15 phút." },
        { status: 429, headers: { "Retry-After": "900" } }
      );
    }

    const body = await req.json().catch(() => ({}));
    const { password } = body;

    if (!password || typeof password !== "string") {
      return NextResponse.json(
        { error: "Vui lòng nhập mật khẩu quản trị" },
        { status: 400 }
      );
    }

    if (!(await verifyAdminPassword(password))) {
      return NextResponse.json(
        { error: "Mật khẩu quản trị không chính xác" },
        { status: 401 }
      );
    }

    const token = await createAdminSessionToken();
    const cookieOpts = getAdminCookieOptions();

    const response = NextResponse.json({ success: true });
    response.cookies.set({
      name: cookieOpts.name,
      value: token,
      httpOnly: cookieOpts.httpOnly,
      secure: cookieOpts.secure,
      sameSite: cookieOpts.sameSite,
      path: cookieOpts.path,
      maxAge: cookieOpts.maxAge,
    });

    return response;
  } catch (err: any) {
    return NextResponse.json(
      { error: "Lỗi hệ thống khi đăng nhập" },
      { status: 500 }
    );
  }
}
