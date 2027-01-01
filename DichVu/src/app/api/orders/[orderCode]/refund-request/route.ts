export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { prisma, OrderStatus, RefundStatus, UpstreamStatus } from "@/lib/prisma";
import { getUserSession } from "@/lib/user-auth";
import { constantTimeEqualStr, requireAdminAuth } from "@/lib/admin-auth";

interface RouteParams {
  params:
    | { orderCode: string }
    | Promise<{ orderCode: string }>;
}

async function authorizeOrderAccess(
  request: Request,
  order: {
    userId: string | null;
    accessToken: string | null;
    createdAt: Date;
  }
): Promise<{ ok: true } | { ok: false; status: number; error: string }> {
  const userSession = await getUserSession(request);
  const adminSession = !userSession ? await requireAdminAuth(request) : null;
  if (adminSession) return { ok: true };

  if (order.userId) {
    if (!userSession) {
      return {
        ok: false,
        status: 401,
        error: "Vui lòng đăng nhập đúng tài khoản đã mua đơn hàng này.",
      };
    }
    if (userSession.userId !== order.userId) {
      return {
        ok: false,
        status: 403,
        error: "Bạn không có quyền thao tác trên đơn hàng này.",
      };
    }
    return { ok: true };
  }

  // Guest order requires valid non-expired accessToken
  const url = new URL(request.url);
  const token =
    url.searchParams.get("token") ||
    request.headers.get("x-order-token") ||
    undefined;

  const isTokenExpired =
    Date.now() - new Date(order.createdAt).getTime() >
    30 * 24 * 60 * 60 * 1000;

  if (isTokenExpired) {
    return {
      ok: false,
      status: 403,
      error: "Mã xác thực đơn hàng đã hết hạn (quá 30 ngày).",
    };
  }

  if (
    !token ||
    !order.accessToken ||
    !(await constantTimeEqualStr(token, order.accessToken))
  ) {
    return {
      ok: false,
      status: 403,
      error: "Yêu cầu mã xác thực đơn hàng hợp lệ để truy cập thông tin hoàn tiền.",
    };
  }

  return { ok: true };
}

export async function POST(request: Request, { params }: RouteParams) {
  try {
    const { orderCode } = await Promise.resolve(params);

    if (!orderCode) {
      return NextResponse.json(
        { error: "Mã đơn hàng không hợp lệ." },
        { status: 400 }
      );
    }

    const order = await prisma.order.findUnique({
      where: { orderCode },
      include: {
        deliveredItems: { select: { id: true, status: true } },
      },
    });

    if (!order) {
      return NextResponse.json(
        { error: "Không tìm thấy thông tin đơn hàng." },
        { status: 404 }
      );
    }

    const auth = await authorizeOrderAccess(request, order);
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    if (
      order.status !== OrderStatus.PAID &&
      order.reconciliationStatus !== "OVERPAID"
    ) {
      return NextResponse.json(
        { error: "Chỉ có thể gửi yêu cầu hoàn tiền cho đơn hàng đã thanh toán." },
        { status: 400 }
      );
    }

    if (
      order.refundStatus === RefundStatus.REFUNDED ||
      order.upstreamStatus === UpstreamStatus.REFUNDED
    ) {
      return NextResponse.json(
        { error: "Đơn hàng này đã được hoàn tiền trước đó." },
        { status: 400 }
      );
    }

    if (order.refundStatus === RefundStatus.REFUND_PENDING && Boolean(order.refundInfo)) {
      return NextResponse.json(
        { error: "Yêu cầu hoàn tiền đang được xử lý, không thể thay đổi thông tin tài khoản." },
        { status: 409 }
      );
    }

    const hasSoldDeliveredItems =
      Array.isArray(order.deliveredItems) &&
      order.deliveredItems.some((it: any) => it.status === "SOLD");
    if (
      order.upstreamStatus === UpstreamStatus.COMPLETED ||
      hasSoldDeliveredItems
    ) {
      return NextResponse.json(
        {
          error:
            "Đơn hàng đã hoàn tất cấp phát mã thành công, không thể gửi yêu cầu hoàn tiền.",
        },
        { status: 400 }
      );
    }

    // Fulfillment window guard: 60 minutes when order is in PENDING_MANUAL/AWAITING_SUPPLIER_PAYMENT, 30 minutes otherwise (OVERPAID exempt so user can request excess refund immediately)
    const isManualQueue =
      order.upstreamStatus === UpstreamStatus.PENDING_MANUAL ||
      order.upstreamStatus === UpstreamStatus.AWAITING_SUPPLIER_PAYMENT;
    const waitMinutes = isManualQueue ? 60 : 30;
    const REFUND_WAIT_TIME_MS = waitMinutes * 60 * 1000;
    const orderTime = order.paidAt
      ? new Date(order.paidAt).getTime()
      : new Date(order.createdAt).getTime();
    const elapsed = Date.now() - orderTime;

    if (order.reconciliationStatus !== "OVERPAID" && elapsed < REFUND_WAIT_TIME_MS) {
      const remainingMinutes = Math.max(
        1,
        Math.ceil((REFUND_WAIT_TIME_MS - elapsed) / (60 * 1000))
      );
      return NextResponse.json(
        {
          error: `Đơn hàng đang trong thời gian xử lý và cấp phát (tối đa ${waitMinutes} phút). Quý khách vui lòng đợi thêm ${remainingMinutes} phút nữa hoặc liên hệ CSKH.`,
          canRequestRefund: false,
          remainingMinutes,
        },
        { status: 400 }
      );
    }

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json(
        { error: "Dữ liệu yêu cầu không hợp lệ." },
        { status: 400 }
      );
    }

    const { bankName, accountNumber, accountName, note } = body;

    if (
      !bankName ||
      typeof bankName !== "string" ||
      !bankName.trim() ||
      !accountNumber ||
      typeof accountNumber !== "string" ||
      !accountNumber.trim() ||
      !accountName ||
      typeof accountName !== "string" ||
      !accountName.trim()
    ) {
      return NextResponse.json(
        {
          error:
            "Vui lòng cung cấp đầy đủ tên ngân hàng, số tài khoản và tên chủ tài khoản.",
        },
        { status: 400 }
      );
    }

    const refundPayload = {
      bankName: bankName.trim().slice(0, 80),
      accountNumber: accountNumber.trim().slice(0, 40),
      accountName: accountName.trim().toUpperCase().slice(0, 100),
      note: typeof note === "string" ? note.trim().slice(0, 500) : "",
      requestedAt: new Date().toISOString(),
    };

    const updated = await prisma.order.updateMany({
      where: {
        orderCode,
        OR: [
          { status: OrderStatus.PAID },
          { status: OrderStatus.PENDING, reconciliationStatus: "OVERPAID" },
        ],
        AND: [
          {
            OR: [
              { refundStatus: null },
              { refundStatus: RefundStatus.REFUND_REQUESTED },
              {
                refundStatus: RefundStatus.REFUND_PENDING,
                OR: [{ refundInfo: null }, { refundInfo: "" }],
              },
            ],
          },
        ],
      },
      data: {
        refundInfo: JSON.stringify(refundPayload),
        refundStatus: RefundStatus.REFUND_REQUESTED,
      },
    });

    if (updated.count === 0) {
      return NextResponse.json(
        { error: "Không thể cập nhật yêu cầu hoàn tiền cho trạng thái đơn hiện tại." },
        { status: 409 }
      );
    }

    return NextResponse.json({
      success: true,
      message:
        "Yêu cầu hoàn tiền đã được ghi nhận. Hệ thống sẽ xử lý và chuyển khoản cho bạn trong vòng 5-15 phút.",
    });
  } catch {
    return NextResponse.json(
      { error: "Đã xảy ra lỗi khi tiếp nhận yêu cầu hoàn tiền." },
      { status: 500 }
    );
  }
}

export async function GET(request: Request, { params }: RouteParams) {
  try {
    const { orderCode } = await Promise.resolve(params);

    if (!orderCode) {
      return NextResponse.json(
        { error: "Mã đơn hàng không hợp lệ." },
        { status: 400 }
      );
    }

    const order = await prisma.order.findUnique({
      where: { orderCode },
      select: {
        id: true,
        orderCode: true,
        accessToken: true,
        userId: true,
        createdAt: true,
        paidAt: true,
        refundInfo: true,
        upstreamStatus: true,
      },
    });

    if (!order) {
      return NextResponse.json(
        { error: "Không tìm thấy thông tin đơn hàng." },
        { status: 404 }
      );
    }

    const auth = await authorizeOrderAccess(request, order);
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const isManualQueue =
      order.upstreamStatus === UpstreamStatus.PENDING_MANUAL ||
      order.upstreamStatus === UpstreamStatus.AWAITING_SUPPLIER_PAYMENT;
    const REFUND_WAIT_TIME_MS = (isManualQueue ? 60 : 30) * 60 * 1000;
    const orderTime = order.paidAt
      ? new Date(order.paidAt).getTime()
      : new Date(order.createdAt).getTime();
    const elapsed = Date.now() - orderTime;
    const canRequestRefund = elapsed >= REFUND_WAIT_TIME_MS;
    const remainingSeconds = Math.max(
      0,
      Math.ceil((REFUND_WAIT_TIME_MS - elapsed) / 1000)
    );

    if (!order.refundInfo) {
      return NextResponse.json({
        hasRefundRequest: false,
        refundInfo: null,
        canRequestRefund,
        remainingSeconds,
      });
    }

    let parsedInfo = null;
    try {
      parsedInfo = JSON.parse(order.refundInfo);
    } catch {
      parsedInfo = { raw: order.refundInfo };
    }

    return NextResponse.json({
      hasRefundRequest: true,
      refundInfo: parsedInfo,
      canRequestRefund,
      remainingSeconds,
    });
  } catch {
    return NextResponse.json(
      { error: "Đã xảy ra lỗi khi kiểm tra thông tin hoàn tiền." },
      { status: 500 }
    );
  }
}
