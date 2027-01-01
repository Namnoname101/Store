export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { executeAssistantHubAction } from "@/services/telegram-assistant/assistant-hub.service";
import { requireAdminAuth } from "@/lib/admin-auth";

export async function POST(req: NextRequest) {
  try {
    const admin = await requireAdminAuth(req, { allowInternalDaemon: true });
    if (!admin) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object" || typeof body.action !== "string") {
      return NextResponse.json(
        { success: false, error: "Thiếu action hợp lệ" },
        { status: 400 }
      );
    }

    const result = await executeAssistantHubAction(body.action, body.payload || {});
    return NextResponse.json(result, { status: 200 });
  } catch (err: any) {
    return NextResponse.json(
      {
        success: false,
        error: err?.message || "Assistant action failed",
        text: `❌ ${err?.message || "Thao tác thất bại"}`,
      },
      { status: 400 }
    );
  }
}
