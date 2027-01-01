import { NextRequest, NextResponse } from "next/server";
import { syncAllActiveSuppliers } from "@/services/pricing.service";
import { requireAdminAuth, verifyInternalDaemonSecret } from "@/lib/admin-auth";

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
  // GET does not allow cookie-only auth (prevents cross-site GET CSRF)
  return handleSync(req, false);
}

export async function POST(req: NextRequest) {
  return handleSync(req, true);
}

async function handleSync(req: NextRequest, allowCookieAuth: boolean) {
  if (!(await isAuthorized(req, allowCookieAuth))) {
    return NextResponse.json(
      { ok: false, error: "Unauthorized: Invalid or missing authorization credentials" },
      { status: 401 }
    );
  }

  const startTime = Date.now();

  try {
    const result = await syncAllActiveSuppliers();
    const durationMs = Date.now() - startTime;

    return NextResponse.json({
      ok: true,
      timestamp: new Date().toISOString(),
      durationMs,
      totalMappings: result.totalMappings,
      syncedCount: result.syncedCount,
      pausedCount: result.pausedCount,
      autoPilotEventsCount: result.events?.length || 0,
      errors: result.errors,
    });
  } catch (err: any) {
    return NextResponse.json(
      {
        ok: false,
        error: err?.message || "Internal supplier synchronization error",
      },
      { status: 500 }
    );
  }
}
