export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import {
  syncProductFromSupplier,
  syncAllActiveSuppliers,
} from "@/services/pricing.service";
import { requireAdminAuth } from "@/lib/admin-auth";

export async function POST(request: NextRequest) {
  try {
    const admin = await requireAdminAuth(request, { allowInternalDaemon: true });
    if (!admin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    const mappingId = body?.mappingId;

    if (mappingId && typeof mappingId === "string") {
      const result = await syncProductFromSupplier(mappingId);
      return NextResponse.json({ success: true, result }, { status: 200 });
    }

    const result = await syncAllActiveSuppliers();
    return NextResponse.json({ success: true, result }, { status: 200 });
  } catch {
    return NextResponse.json(
      { error: "Failed to sync suppliers" },
      { status: 500 }
    );
  }
}
