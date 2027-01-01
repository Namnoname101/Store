import { NextRequest, NextResponse } from "next/server";
import { listAdminUsers } from "@/services/admin-users.service";
import { requireAdminAuth } from "@/lib/admin-auth";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const admin = await requireAdminAuth(req);
    if (!admin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const searchParams = req.nextUrl.searchParams;
    const search = searchParams.get("search") || undefined;
    const limit = Number(searchParams.get("limit") || 100);
    const offset = Number(searchParams.get("offset") || 0);

    const result = await listAdminUsers({
      search,
      limit: Number.isFinite(limit) ? Math.min(Math.max(1, Math.floor(limit)), 200) : 100,
      offset: Number.isFinite(offset) ? Math.max(0, Math.floor(offset)) : 0,
    });

    return NextResponse.json(result);
  } catch (err: any) {
    console.error("Lỗi khi tải danh sách người dùng admin:", err);
    return NextResponse.json(
      { error: "Không thể tải danh sách thành viên" },
      { status: 500 }
    );
  }
}
