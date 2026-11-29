export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { refundOrderToWallet } from "@/services/order-refund.service";

interface RouteParams {
  params:
    | {
        orderId: string;
      }
    | Promise<{
        orderId: string;
      }>;
}

export async function POST(req: NextRequest, { params }: RouteParams) {
  try {
    const { orderId } = await Promise.resolve(params);
    const body = await req.json().catch(() => ({}));
    const reason =
      typeof body?.reason === "string" && body.reason.trim()
        ? body.reason.trim()
        : undefined;

    const result = await refundOrderToWallet({
      orderIdOrCode: orderId,
      reason,
      performedBy: "ADMIN",
    });

    return NextResponse.json({
      ...result,
      message: `Đã hoàn ${result.refundedAmount.toLocaleString("vi-VN")}đ cho đơn #${result.orderCode} vào ví khách hàng.`,
    });
  } catch (error: any) {
    return NextResponse.json(
      {
        success: false,
        error: error?.message || "Không thể hoàn tiền đơn hàng vào ví.",
      },
      { status: 400 }
    );
  }
}
