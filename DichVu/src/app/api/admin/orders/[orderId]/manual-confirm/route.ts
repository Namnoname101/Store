export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import {
  prisma,
  OrderStatus,
  FulfillmentType,
  ReconciliationStatus,
  AuditAction,
  PaymentIntentStatus,
  ItemStatus,
  UpstreamStatus,
} from "@/lib/prisma";
import { commitReservedItemsToSold, reserveItemsForOrder } from "@/services/inventory.service";
import { fulfillOrderViaUpstream } from "@/services/upstream-fulfillment.service";
import { fulfillCodexCreditOrder, isCodexOrder } from "@/services/codex-fulfillment.service";
import { processAffiliateCommission } from "@/services/affiliate.service";
import { notifyOrderPaid } from "@/services/telegram-assistant/notification-dispatcher";
import { pushMessengerOrderAutoDelivery } from "@/services/facebook-messenger/fb-auto-deliver.service";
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
    const note = body.note || "Duyệt đơn thủ công bởi Quản trị viên";

    if (!orderId) {
      return NextResponse.json(
        { success: false, error: "Thiếu mã định danh đơn hàng (orderId)" },
        { status: 400 }
      );
    }

    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        orderItems: {
          include: { product: true },
        },
        user: { select: { email: true } },
      },
    });

    if (!order) {
      return NextResponse.json(
        { success: false, error: "Không tìm thấy đơn hàng trong hệ thống" },
        { status: 404 }
      );
    }

    // Atomic execution with status != PAID precondition prevents double-fulfillment race
    const transitioned = await prisma.$transaction(async (db) => {
      const claim = await db.order.updateMany({
        where: {
          id: order.id,
          status: { not: OrderStatus.PAID },
        },
        data: {
          status: OrderStatus.PAID,
          paidAt: new Date(),
          reconciliationStatus: ReconciliationStatus.MANUAL_RESOLVED,
          reconciliationNote: note,
          reconciledAt: new Date(),
          reconciledBy: "ADMIN_MANUAL",
        },
      });

      if (claim.count === 0) {
        return false;
      }

      await db.paymentIntent.updateMany({
        where: { orderId: order.id, status: PaymentIntentStatus.ACTIVE },
        data: { status: PaymentIntentStatus.PAID },
      });

      await db.paymentTransaction.create({
        data: {
          orderId: order.id,
          transactionId: `MANUAL_${order.orderCode}_${Date.now().toString().slice(-6)}`,
          amount: order.totalAmount,
          bankCode: "MANUAL_CONFIRM",
          content: `Duyệt đơn thủ công: ${order.orderCode}`,
          reconciliationStatus: ReconciliationStatus.MANUAL_RESOLVED,
          reconciliationNote: note,
          resolvedAt: new Date(),
          resolvedBy: "ADMIN_MANUAL",
        },
      });

      // Reserve stock if missing/expired (strictly scoped by productId for multi-item carts)
      for (const item of order.orderItems) {
        if (item.product.fulfillmentType === FulfillmentType.LOCAL_STOCK) {
          const reservedCount = await db.productItem.count({
            where: {
              orderId: order.id,
              productId: item.productId,
              status: ItemStatus.RESERVED,
            },
          });
          if (reservedCount < item.quantity) {
            const need = item.quantity - reservedCount;
            try {
              await reserveItemsForOrder(item.productId, need, order.id, 60, db);
            } catch (err: any) {
              console.warn(`[Manual Confirm] Could not reserve remaining ${need} items for ${item.productId}: ${err?.message}`);
            }
          }
        }
      }

      await commitReservedItemsToSold(order.id, db);

      await db.auditLog.create({
        data: {
          action: AuditAction.RECONCILE_MATCH,
          entityType: "ORDER",
          entityId: order.id,
          performedBy: "ADMIN_MANUAL",
          details: JSON.stringify({
            orderCode: order.orderCode,
            amount: order.totalAmount,
            note,
          }),
        },
      });

      return true;
    });

    if (!transitioned) {
      return NextResponse.json(
        { success: false, error: "Đơn hàng này đã được xác nhận thanh toán trước đó" },
        { status: 400 }
      );
    }

    notifyOrderPaid({
      orderCode: order.orderCode,
      totalAmount: order.totalAmount,
      customerEmail: order.customerEmail || order.user?.email,
      items: order.orderItems.map((item) => ({
        title: item.product?.title || "Sản phẩm",
        quantity: item.quantity,
      })),
    }).catch((err) => console.error("[TelegramAssistant] manual confirm notify err:", err));

    const hasCodex = isCodexOrder(order.orderItems);
    const hasNonCodexDropship = order.orderItems.some(
      (item) =>
        item.product?.fulfillmentType === FulfillmentType.API_DROPSHIP &&
        !isCodexOrder([item])
    );

    let fulfillmentOk = true;

    if (hasCodex) {
      try {
        const res = await fulfillCodexCreditOrder(order.id);
        if (!res.success) fulfillmentOk = false;
      } catch (err: any) {
        fulfillmentOk = false;
        console.error("Manual confirm Codex fulfillment error:", err);
      }
    }

    if (hasNonCodexDropship) {
      try {
        const res = await fulfillOrderViaUpstream(order.id);
        if (!res.success) fulfillmentOk = false;
      } catch (err: any) {
        fulfillmentOk = false;
        console.error("Manual confirm upstream fulfillment error:", err);
      }
    }

    if (fulfillmentOk) {
      const latest = await prisma.order.findUnique({
        where: { id: order.id },
        select: { upstreamStatus: true, deliveredItems: { select: { id: true } } },
      });
      const readyForCommission =
        latest?.upstreamStatus === UpstreamStatus.COMPLETED ||
        (latest?.upstreamStatus === UpstreamStatus.NOT_APPLICABLE &&
          (latest.deliveredItems?.length || 0) > 0);
      if (readyForCommission) {
        await processAffiliateCommission(order.id).catch((err) =>
          console.error("[ManualConfirm] Affiliate commission error:", err)
        );
      }
    }

    await pushMessengerOrderAutoDelivery(order.orderCode).catch((err) =>
      console.error(`[FbAutoDeliver] manual-confirm push error for ${order.orderCode}:`, err)
    );

    return NextResponse.json({
      success: true,
      message: `Đã duyệt đơn #${order.orderCode} thành công!`,
    });
  } catch (error: any) {
    console.error("Manual confirm error:", error);
    return NextResponse.json(
      { success: false, error: "Không thể duyệt đơn hàng" },
      { status: 500 }
    );
  }
}
