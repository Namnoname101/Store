import { NextRequest, NextResponse } from "next/server";
import { requireAdminAuth, verifyInternalDaemonSecret } from "@/lib/admin-auth";
import { runDailyNewProductDigestAction } from "@/services/telegram-assistant/assistant-hub.service";

export const dynamic = "force-dynamic";

async function isAuthorized(req: NextRequest, allowCookieAuth: boolean): Promise<boolean> {
  if (await verifyInternalDaemonSecret(req)) {
    return true;
  }
  if (allowCookieAuth) {
    const admin = await requireAdminAuth(req);
    if (admin) return true;
  }
  return false;
}

export async function GET(req: NextRequest) {
  return handleDigest(req, false);
}

export async function POST(req: NextRequest) {
  return handleDigest(req, true);
}

async function handleDigest(req: NextRequest, allowCookieAuth: boolean) {
  if (!(await isAuthorized(req, allowCookieAuth))) {
    return NextResponse.json(
      { ok: false, error: "Unauthorized: Invalid or missing authorization credentials" },
      { status: 401 }
    );
  }

  const force = req.nextUrl.searchParams.get("force") === "true";

  try {
    const result = await runDailyNewProductDigestAction({ force });
    return NextResponse.json({
      ok: true,
      timestamp: new Date().toISOString(),
      ...result,
    });
  } catch (err: any) {
    return NextResponse.json(
      {
        ok: false,
        error: err?.message || "Failed to run Auto-Pilot daily digest",
      },
      { status: 500 }
    );
  }
}
