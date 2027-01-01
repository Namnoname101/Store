import { NextResponse } from "next/server";
import { getBuffProgress } from "@/services/buff-progress.service";
import prisma from "@/lib/prisma";
import { getUserSession } from "@/lib/user-auth";
import { constantTimeEqualStr, requireAdminAuth } from "@/lib/admin-auth";

export const dynamic = "force-dynamic";
export const revalidate = 0;

interface RouteParams {
  params:
    | { orderCode: string }
    | Promise<{ orderCode: string }>;
}

export async function GET(request: Request, { params }: RouteParams) {
  try {
    const resolvedParams = await Promise.resolve(params);
    const orderCode = resolvedParams?.orderCode;

    if (!orderCode || typeof orderCode !== "string") {
      return NextResponse.json(
        { error: "Mã đơn hàng không hợp lệ." },
        { status: 400 }
      );
    }

    const order = await prisma.order.findUnique({
      where: { orderCode: orderCode.trim().toUpperCase() },
      select: { userId: true, accessToken: true, createdAt: true },
    });

    if (!order) {
      return NextResponse.json(
        { error: "Không tìm thấy đơn hàng." },
        { status: 404 }
      );
    }

    const userSession = await getUserSession(request);
    const adminSession = !userSession ? await requireAdminAuth(request) : null;
    const url = new URL(request.url);
    const token =
      url.searchParams.get("token") ||
      request.headers.get("x-order-token") ||
      undefined;

    const isOwner = Boolean(order.userId && userSession?.userId === order.userId);
    const isGuestValid = Boolean(
      !order.userId &&
        token &&
        order.accessToken &&
        Date.now() - new Date(order.createdAt).getTime() <= 30 * 24 * 60 * 60 * 1000 &&
        (await constantTimeEqualStr(token, order.accessToken))
    );

    if (!adminSession && !isOwner && !isGuestValid) {
      return NextResponse.json(
        { error: "Yêu cầu xác thực quyền truy cập tiến trình đơn hàng." },
        { status: order.userId && !userSession ? 401 : 403 }
      );
    }

    const progress = await getBuffProgress(orderCode);

    return NextResponse.json(progress, {
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
        Pragma: "no-cache",
        Expires: "0",
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Không thể lấy tiến trình đơn hàng." },
      { status: 500 }
    );
  }
}
