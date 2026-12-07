import { NextRequest, NextResponse } from "next/server";
import { verifyAdminSessionToken, ADMIN_COOKIE_NAME } from "@/lib/admin-auth";
import { runDailyNewProductDigestAction } from "@/services/telegram-assistant/assistant-hub.service";

export const dynamic = "force-dynamic";

async function isAuthorized(req: NextRequest): Promise<boolean> {
  const cronSecret = process.env.CRON_SECRET || "internal_sync_secret_token";
  const providedSecret =
    req.headers.get("x-cron-secret") ||
    req.headers.get("x-cron-key") ||
    req.nextUrl.searchParams.get("secret");

  if (providedSecret && providedSecret === cronSecret) {
    return true;
  }

  const host = req.headers.get("host") || "";
  const forwardedFor = req.headers.get("x-forwarded-for") || "";
  const isLocalHost =
    host.startsWith("localhost") ||
    host.startsWith("127.0.0.1") ||
    host.startsWith("::1") ||
    req.ip === "127.0.0.1" ||
    req.ip === "::1";

  if (
    isLocalHost &&
    (!forwardedFor || forwardedFor.startsWith("127.0.0.1") || forwardedFor.startsWith("::1"))
  ) {
    return true;
  }

  const adminCookie = req.cookies.get(ADMIN_COOKIE_NAME)?.value;
  if (adminCookie) {
    return await verifyAdminSessionToken(adminCookie);
  }

  return false;
}

export async function GET(req: NextRequest) {
  return handleDigest(req);
}

export async function POST(req: NextRequest) {
  return handleDigest(req);
}

async function handleDigest(req: NextRequest) {
  if (!(await isAuthorized(req))) {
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
