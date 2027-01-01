import { NextRequest, NextResponse } from "next/server";
import { pushMessengerOrderAutoDelivery } from "@/services/facebook-messenger/fb-auto-deliver.service";
import {
  getEffectiveFbConfig,
  saveStoredFbConfig,
} from "@/services/facebook-messenger/fb-messenger-state.service";
import { requireAdminAuth } from "@/lib/admin-auth";
import { assertSafeExternalHttpsUrl } from "@/lib/url-safety";

export const dynamic = "force-dynamic";

function validateSmaxUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  return assertSafeExternalHttpsUrl(trimmed, {
    allowedHostSuffixes: ["smax.ai", "api.smax.ai", "bot.smax.ai"],
    allowHttpInTest: true,
  }).toString();
}

export async function GET(req: NextRequest) {
  const admin = await requireAdminAuth(req);
  if (!admin) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  const cfg = getEffectiveFbConfig();
  const pageTriggerKeys = Object.keys(cfg.smaxPageTriggers || {});
  return NextResponse.json({
    ok: true,
    configured: Boolean((cfg.smaxTriggerUrl && cfg.smaxTriggerToken) || pageTriggerKeys.length > 0),
    smaxTriggerUrl: cfg.smaxTriggerUrl || "",
    smaxPagePid: cfg.smaxPagePid || "fb1507082899155497",
    hasToken: Boolean(cfg.smaxTriggerToken),
    pageTriggerKeys,
  });
}

export async function POST(req: NextRequest) {
  const admin = await requireAdminAuth(req);
  if (!admin) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));

  let safeTriggerUrl: string | undefined;
  if (body?.smaxTriggerUrl !== undefined) {
    try {
      safeTriggerUrl = validateSmaxUrl(String(body.smaxTriggerUrl));
    } catch (err: any) {
      return NextResponse.json(
        { ok: false, error: err?.message || "Invalid smaxTriggerUrl" },
        { status: 400 }
      );
    }
  }

  let safePageTriggers: Record<string, any> | undefined;
  if (body?.smaxPageTriggers !== undefined && body.smaxPageTriggers && typeof body.smaxPageTriggers === "object") {
    safePageTriggers = {};
    try {
      for (const [pageId, entry] of Object.entries<any>(body.smaxPageTriggers)) {
        safePageTriggers[pageId] = {
          ...entry,
          url: entry?.url ? validateSmaxUrl(String(entry.url)) : "",
        };
      }
    } catch (err: any) {
      return NextResponse.json(
        { ok: false, error: err?.message || "Invalid smaxPageTriggers URL" },
        { status: 400 }
      );
    }
  }

  if (
    safeTriggerUrl !== undefined ||
    body?.smaxTriggerToken !== undefined ||
    body?.smaxPagePid !== undefined ||
    safePageTriggers !== undefined
  ) {
    saveStoredFbConfig({
      smaxTriggerUrl: safeTriggerUrl,
      smaxTriggerToken:
        body.smaxTriggerToken !== undefined ? String(body.smaxTriggerToken).trim() : undefined,
      smaxPagePid: body.smaxPagePid !== undefined ? String(body.smaxPagePid).trim() : undefined,
      smaxPageTriggers: safePageTriggers,
    });
  }

  let deliveryResult = null;
  if (body?.deliverOrderCode) {
    deliveryResult = await pushMessengerOrderAutoDelivery(String(body.deliverOrderCode), {
      force: Boolean(body.force),
      fallbackPsid: body.psid ? String(body.psid).trim() : undefined,
    });
  }

  const cfg = getEffectiveFbConfig();
  const pageTriggerKeys = Object.keys(cfg.smaxPageTriggers || {});
  return NextResponse.json({
    ok: true,
    configured: Boolean((cfg.smaxTriggerUrl && cfg.smaxTriggerToken) || pageTriggerKeys.length > 0),
    smaxTriggerUrl: cfg.smaxTriggerUrl || "",
    smaxPagePid: cfg.smaxPagePid || "fb1507082899155497",
    hasToken: Boolean(cfg.smaxTriggerToken),
    pageTriggerKeys,
    deliveryResult,
  });
}
