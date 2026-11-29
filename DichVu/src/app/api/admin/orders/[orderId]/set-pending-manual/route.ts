export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { prisma, OrderStatus, UpstreamStatus } from "@/lib/prisma";

interface RouteParams {
  params: {
    orderId: string;
  } | Promise<{
    orderId: string;
  }>;
}

/**
 * Transitions a paid order into PENDING_MANUAL ("Đang đợi xử lý") so it stops
 * automated retry loops and displays the waiting state instead of error/refund.
 */
export async function POST(req: NextRequest, { params }: RouteParams) {
  try {
    const { orderId } = await Promise.resolve(params);
    const body = await req.json().catch(() => ({}));
    const note =
      typeof body?.note === "string" && body.note.trim()
        ? body.note.trim()
        : "Đang đợi xử lý thủ công";

    if (!orderId) {
      return NextResponse.json(
        { success: false, error: "Thiếu mã định danh đơn hàng (orderId)" },
        { status: 400 }
      );
    }

    const order = await prisma.order.findFirst({
      where: {
        OR: [{ id: orderId }, { orderCode: orderId.trim().toUpperCase() }],
      },
      include: {
        deliveredItems: true,
      },
    });

    if (!order) {
      return NextResponse.json(
        { success: false, error: `Không tìm thấy đơn hàng: ${orderId}` },
        { status: 404 }
      );
    }

    if (order.status !== OrderStatus.PAID) {
      return NextResponse.json(
        {
          success: false,
          error: `Đơn hàng #${order.orderCode} chưa thanh toán (trạng thái: ${order.status})`,
        },
        { status: 400 }
      );
    }

    if (
      order.upstreamStatus === UpstreamStatus.COMPLETED &&
      order.deliveredItems.length > 0
    ) {
      return NextResponse.json(
        {
          success: false,
          error: `Đơn hàng #${order.orderCode} đã hoàn tất giao hàng, không thể chuyển sang Đang đợi.`,
        },
        { status: 400 }
      );
    }

    const updatedOrder = await prisma.$transaction(async (tx) => {
      const updated = await tx.order.update({
        where: { id: order.id },
        data: {
          upstreamStatus: UpstreamStatus.PENDING_MANUAL,
          upstreamError: null,
          reconciliationNote: order.reconciliationNote
            ? order.reconciliationNote.includes(note)
              ? order.reconciliationNote
              : `${order.reconciliationNote} - [${note}]`
            : `[${note}]`,
        },
      });

      await tx.auditLog
        .create({
          data: {
            action: "SWITCH_TO_PENDING_MANUAL",
            entityType: "ORDER",
            entityId: order.id,
            performedBy: "ADMIN",
            details: JSON.stringify({
              orderCode: order.orderCode,
              fromUpstreamStatus: order.upstreamStatus,
              toUpstreamStatus: UpstreamStatus.PENDING_MANUAL,
              note,
            }),
          },
        })
        .catch(() => {});

      return updated;
    });

    return NextResponse.json({
      success: true,
      order: updatedOrder,
      message: `Đã chuyển đơn #${order.orderCode} sang trạng thái Đang đợi xử lý.`,
    });
  } catch (error: any) {
    return NextResponse.json(
      {
        success: false,
        error: error?.message || "Lỗi khi chuyển trạng thái Đang đợi",
      },
      { status: 500 }
    );
  }
}
