export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { prisma, UpstreamStatus } from "@/lib/prisma";
import { retryUpstreamFulfillment } from "@/services/upstream-fulfillment.service";
import { pushMessengerOrderAutoDelivery } from "@/services/facebook-messenger/fb-auto-deliver.service";
import { requireAdminAuth } from "@/lib/admin-auth";

interface RouteParams {
  params: { orderId: string } | Promise<{ orderId: string }>;
}

export async function POST(request: NextRequest, { params }: RouteParams) {
  try {
    const admin = await requireAdminAuth(request, { allowInternalDaemon: true });
    if (!admin) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const { orderId } = await Promise.resolve(params);
    const body = await request.json().catch(() => ({}));

    if (!orderId) {
      return NextResponse.json(
        { success: false, error: "Order ID is required" },
        { status: 400 }
      );
    }

    const order = await prisma.order.findFirst({
      where: {
        OR: [{ id: orderId }, { orderCode: orderId }],
      },
    });

    if (!order) {
      return NextResponse.json(
        { success: false, error: `Order not found: ${orderId}` },
        { status: 404 }
      );
    }

    if (body?.upstreamOrderId) {
      const updated = await prisma.order.update({
        where: { id: order.id },
        data: {
          upstreamOrderId: String(body.upstreamOrderId).trim(),
          upstreamStatus: UpstreamStatus.PENDING_UPSTREAM,
          upstreamError: null,
        },
      });
      return NextResponse.json(
        { success: true, order: updated, upstreamOrderId: body.upstreamOrderId },
        { status: 200 }
      );
    }

    const result = await retryUpstreamFulfillment(order.id);

    if (!result.success) {
      if (result.error?.includes("Order not found")) {
        return NextResponse.json(result, { status: 404 });
      }
      return NextResponse.json(result, { status: 400 });
    }

    await pushMessengerOrderAutoDelivery(order.orderCode).catch((err) =>
      console.error(`[FbAutoDeliver] retry-upstream push error for ${order.orderCode}:`, err)
    );

    return NextResponse.json(result, { status: 200 });
  } catch {
    return NextResponse.json(
      { success: false, error: "Failed to retry upstream fulfillment" },
      { status: 500 }
    );
  }
}
