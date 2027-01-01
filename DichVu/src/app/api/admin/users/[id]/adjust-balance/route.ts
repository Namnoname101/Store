export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { adjustUserBalance } from "@/services/admin-users.service";
import { requireAdminAuth } from "@/lib/admin-auth";

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const admin = await requireAdminAuth(req);
    if (!admin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userId = params.id;
    const body = await req.json();
    const { amount, reason, adminNote } = body || {};

    if (
      amount === undefined ||
      typeof amount !== "number" ||
      !Number.isSafeInteger(amount) ||
      amount === 0
    ) {
      return NextResponse.json(
        { error: "Vui lòng nhập số tiền điều chỉnh nguyên hợp lệ khác 0" },
        { status: 400 }
      );
    }

    if (!reason || typeof reason !== "string" || !reason.trim()) {
      return NextResponse.json(
        { error: "Vui lòng nhập lý do điều chỉnh số dư ví" },
        { status: 400 }
      );
    }

    const result = await adjustUserBalance({
      userId,
      amount,
      reason,
      adminNote,
      performedBy: admin.username,
    });

    return NextResponse.json(result);
  } catch (err: any) {
    console.error("Lỗi khi điều chỉnh số dư thành viên:", err);
    return NextResponse.json(
      { error: err?.message || "Lỗi khi điều chỉnh số dư ví" },
      { status: 400 }
    );
  }
}
