export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { prisma, ItemStatus, UpstreamStatus, OrderStatus, RefundStatus } from "@/lib/prisma";
import { normalizeDeliveredItemStrings } from "@/services/suppliers/secret-parser";
import { pushMessengerOrderAutoDelivery } from "@/services/facebook-messenger/fb-auto-deliver.service";
import { processAffiliateCommission } from "@/services/affiliate.service";
import { requireAdminAuth } from "@/lib/admin-auth";

interface RouteParams {
  params: { orderId: string } | Promise<{ orderId: string }>;
}

export async function POST(req: NextRequest, { params }: RouteParams) {
  try {
    const admin = await requireAdminAuth(req);
    if (!admin) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const { orderId } = await Promise.resolve(params);
    const body = await req.json().catch(() => ({}));
    const { secrets, note } = body;

    if (!orderId) {
      return NextResponse.json(
        { success: false, error: "Thiếu mã định danh đơn hàng (orderId)" },
        { status: 400 }
      );
    }

    const order = await prisma.order.findFirst({
      where: {
        OR: [{ id: orderId }, { orderCode: orderId }],
      },
      include: {
        orderItems: {
          include: { product: true },
        },
        deliveredItems: true,
      },
    });

    if (!order) {
      return NextResponse.json(
        { success: false, error: "Không tìm thấy đơn hàng trong hệ thống" },
        { status: 404 }
      );
    }

    if (
      order.refundStatus === RefundStatus.REFUNDED ||
      order.upstreamStatus === UpstreamStatus.REFUNDED
    ) {
      return NextResponse.json(
        { success: false, error: "Không thể cấp hàng cho đơn đã hoàn tiền." },
        { status: 400 }
      );
    }

    if (order.status === OrderStatus.CANCELLED) {
      return NextResponse.json(
        { success: false, error: "Không thể cấp hàng cho đơn đã hủy." },
        { status: 400 }
      );
    }

    let secretList: string[] = [];
    if (Array.isArray(secrets)) {
      secretList = secrets
        .map((s) => String(s).trim())
        .filter(Boolean)
        .flatMap(normalizeDeliveredItemStrings);
    } else if (typeof secrets === "string") {
      secretList = secrets
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean)
        .flatMap(normalizeDeliveredItemStrings);
    }

    if (secretList.length === 0) {
      return NextResponse.json(
        {
          success: false,
          error: "Vui lòng nhập ít nhất 1 mã bản quyền hoặc tài khoản bàn giao cho khách",
        },
        { status: 400 }
      );
    }

    const primaryProductId = order.orderItems[0]?.productId;
    if (!primaryProductId) {
      return NextResponse.json(
        { success: false, error: "Đơn hàng không chứa sản phẩm hợp lệ để bàn giao" },
        { status: 400 }
      );
    }

    await prisma.$transaction(async (tx) => {
      await tx.productItem.createMany({
        data: secretList.map((secretContent) => ({
          productId: primaryProductId,
          secretContent,
          status: ItemStatus.SOLD,
          orderId: order.id,
        })),
      });

      await tx.order.update({
        where: { id: order.id },
        data: {
          status: OrderStatus.PAID,
          paidAt: order.paidAt || new Date(),
          upstreamStatus: UpstreamStatus.COMPLETED,
          upstreamError: null,
          reconciliationNote: note
            ? `[Cấp thủ công]: ${note}`
            : order.reconciliationNote || "[Cấp thủ công bởi Quản trị viên]",
        },
      });

      await tx.auditLog
        .create({
          data: {
            action: "MANUAL_FULFILLMENT",
            entityType: "ORDER",
            entityId: order.id,
            details: JSON.stringify({
              orderCode: order.orderCode,
              itemCount: secretList.length,
              note: note || "Cấp hàng thủ công từ Admin",
            }),
            performedBy: admin.username,
          },
        })
        .catch(() => {});
    });

    // Credit affiliate commission once order is manually fulfilled
    await processAffiliateCommission(order.id).catch((err) =>
      console.error("[ManualFulfill] Affiliate commission err:", err)
    );

    await pushMessengerOrderAutoDelivery(order.orderCode).catch((err) =>
      console.error(`[FbAutoDeliver] manual-fulfill push error for ${order.orderCode}:`, err)
    );

    const refreshedOrder = await prisma.order.findUnique({
      where: { id: order.id },
      include: {
        orderItems: {
          include: {
            product: {
              select: {
                id: true,
                title: true,
                slug: true,
                type: true,
              },
            },
          },
        },
        deliveredItems: true,
        transactions: true,
      },
    });

    return NextResponse.json({
      success: true,
      order: refreshedOrder,
      itemsDelivered: secretList.length,
      message: `Đã bàn giao thành công ${secretList.length} mã/tài khoản cho đơn hàng #${order.orderCode}!`,
    });
  } catch {
    return NextResponse.json(
      {
        success: false,
        error: "Đã xảy ra lỗi khi cấp hàng thủ công",
      },
      { status: 500 }
    );
  }
}
