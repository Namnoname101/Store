export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { lookupOrders } from "@/services/order.service";
import { checkRateLimit, getClientIp } from "@/lib/rate-limiter";
import { getUserSession } from "@/lib/user-auth";
import { requireAdminAuth } from "@/lib/admin-auth";

function maskEmail(email: string | null | undefined): string | null {
  if (!email || !email.includes("@")) return null;
  const [local, domain] = email.split("@");
  if (!local || !domain) return null;
  return `${local.slice(0, Math.min(2, local.length))}***@${domain}`;
}

export async function GET(req: NextRequest) {
  try {
    const clientIp = getClientIp(req);
    const rate = checkRateLimit(`order-lookup:${clientIp}`, {
      limit: 20,
      windowMs: 60 * 1000,
    });
    if (!rate.success) {
      return NextResponse.json(
        { success: false, error: "Quá nhiều yêu cầu tra cứu. Vui lòng thử lại sau." },
        { status: 429, headers: { "Retry-After": "60" } }
      );
    }

    const { searchParams } = new URL(req.url);
    const q = (searchParams.get("q") || "").trim();

    if (!q) {
      return NextResponse.json({ success: true, orders: [] });
    }

    const userSession = await getUserSession(req);
    const adminSession = !userSession ? await requireAdminAuth(req) : null;

    // Searching by email requires admin or matching authenticated user
    if (q.includes("@") && !adminSession) {
      if (!userSession) {
        return NextResponse.json(
          {
            success: false,
            error: "Vui lòng đăng nhập để tra cứu danh sách đơn hàng theo email.",
          },
          { status: 401 }
        );
      }
      const orders = await lookupOrders(q);
      const owned = orders.filter((o: any) => o.userId === userSession.userId);
      return NextResponse.json({ success: true, orders: owned });
    }

    const orders = await lookupOrders(q);
    if (adminSession) {
      return NextResponse.json({ success: true, orders });
    }

    // Mask customerEmail on public orderCode lookup
    const safeOrders = orders.map((o: any) => ({
      ...o,
      customerEmail:
        userSession && o.userId === userSession.userId
          ? o.customerEmail
          : maskEmail(o.customerEmail),
      accessToken: undefined,
    }));

    return NextResponse.json({ success: true, orders: safeOrders });
  } catch {
    return NextResponse.json(
      { success: false, error: "Không thể tra cứu đơn hàng lúc này." },
      { status: 500 }
    );
  }
}
