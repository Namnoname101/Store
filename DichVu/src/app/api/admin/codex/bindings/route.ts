export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAdminAuth } from "@/lib/admin-auth";

export async function GET(req: NextRequest) {
  try {
    const admin = await requireAdminAuth(req);
    if (!admin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const [bindings, agg] = await Promise.all([
      prisma.customerApiKeyBinding.findMany({
        orderBy: { createdAt: "desc" },
        take: 200,
        include: {
          user: {
            select: {
              id: true,
              username: true,
              email: true,
            },
          },
          topupOrders: {
            orderBy: { createdAt: "desc" },
            take: 5,
          },
        },
      }),
      prisma.customerApiKeyBinding.aggregate({
        _count: { id: true },
        _sum: { totalCreditUsd: true },
      }),
    ]);

    return NextResponse.json({
      success: true,
      bindings,
      totalBindings: agg._count.id,
      totalToppedUpUsd: agg._sum.totalCreditUsd || 0,
    });
  } catch (err: any) {
    console.error("[GET /api/admin/codex/bindings Error]:", err);
    return NextResponse.json(
      { error: "Lỗi tải danh sách liên kết API Key" },
      { status: 500 }
    );
  }
}
