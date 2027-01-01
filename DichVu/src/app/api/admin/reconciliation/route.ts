export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { getPendingReconciliations } from "@/services/admin-reconciliation.service";
import { requireAdminAuth } from "@/lib/admin-auth";

export async function GET(req: NextRequest) {
  try {
    const admin = await requireAdminAuth(req);
    if (!admin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const data = await getPendingReconciliations();
    return NextResponse.json({ success: true, ...data }, { status: 200 });
  } catch (error: any) {
    console.error("Failed to fetch pending reconciliations:", error);
    return NextResponse.json(
      { error: "Lỗi lấy danh sách đối soát" },
      { status: 500 }
    );
  }
}
