export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { requireAdminAuth } from "@/lib/admin-auth";
import { getAdminActionCounts } from "@/services/admin.service";

export async function GET(request: NextRequest) {
  const admin = await requireAdminAuth(request);
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const counts = await getAdminActionCounts();
    return NextResponse.json({ success: true, counts });
  } catch (error) {
    console.error("[GET /api/admin/summary Error]:", error);
    return NextResponse.json(
      { error: "Không thể tải số liệu tổng quan Admin." },
      { status: 500 }
    );
  }
}
