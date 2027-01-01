import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSupplierAdapter } from "@/services/suppliers/adapter.registry";
import { TelegramBotAdapter } from "@/services/suppliers/adapters/telegram-bot.adapter";
import { requireAdminAuth } from "@/lib/admin-auth";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const admin = await requireAdminAuth(req, { allowInternalDaemon: true });
    if (!admin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const supplier = await prisma.supplier.findFirst({
      where: { code: "XOAINON_TELE" },
    });

    if (!supplier) {
      return NextResponse.json({ error: "Supplier XOAINON_TELE not found" }, { status: 404 });
    }

    const adapter = getSupplierAdapter(supplier.type) as TelegramBotAdapter;
    const creds = {
      baseUrl: supplier.baseUrl,
      apiKey: supplier.apiKey,
      apiSecret: supplier.apiSecret,
    };

    const result = await adapter.exploreXoaiNonDeposit(creds);

    return NextResponse.json({
      success: true,
      result,
    });
  } catch (error: any) {
    console.error("[InspectDeposit] Error:", error);
    return NextResponse.json({ error: "Lỗi kiểm tra thông tin nạp sàn nguồn." }, { status: 500 });
  }
}
