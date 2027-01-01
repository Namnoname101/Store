export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { getDepositOrderStatus } from "@/services/deposit.service";
import { getUserSession } from "@/lib/user-auth";
import { requireAdminAuth } from "@/lib/admin-auth";

export async function GET(
  req: NextRequest,
  { params }: { params: { depositCode: string } }
) {
  try {
    const { depositCode } = params;
    if (!depositCode) {
      return NextResponse.json(
        { success: false, message: "Thiếu mã nạp tiền" },
        { status: 400 }
      );
    }

    const userSession = await getUserSession(req);
    const adminSession = !userSession ? await requireAdminAuth(req) : null;

    if (!userSession && !adminSession) {
      return NextResponse.json(
        { success: false, message: "Vui lòng đăng nhập để kiểm tra lệnh nạp tiền." },
        { status: 401 }
      );
    }

    const status = await getDepositOrderStatus(
      depositCode,
      adminSession ? undefined : userSession!.userId
    );

    return NextResponse.json({
      success: true,
      deposit: status,
    });
  } catch (error: any) {
    const msg = error?.message || "Lỗi kiểm tra trạng thái nạp tiền";
    const statusCode = /không có quyền/i.test(msg) ? 403 : 404;
    return NextResponse.json(
      { success: false, message: msg },
      { status: statusCode }
    );
  }
}
