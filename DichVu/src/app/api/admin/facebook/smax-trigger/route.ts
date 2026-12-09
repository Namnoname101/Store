import { NextRequest, NextResponse } from "next/server";
import { pushMessengerOrderAutoDelivery } from "@/services/facebook-messenger/fb-auto-deliver.service";
import {
  getEffectiveFbConfig,
  saveStoredFbConfig,
} from "@/services/facebook-messenger/fb-messenger-state.service";

export const dynamic = "force-dynamic";

export async function GET() {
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
  const body = await req.json().catch(() => ({}));

  if (
    body?.smaxTriggerUrl !== undefined ||
    body?.smaxTriggerToken !== undefined ||
    body?.smaxPagePid !== undefined ||
    body?.smaxPageTriggers !== undefined
  ) {
    saveStoredFbConfig({
      smaxTriggerUrl:
        body.smaxTriggerUrl !== undefined ? String(body.smaxTriggerUrl).trim() : undefined,
      smaxTriggerToken:
        body.smaxTriggerToken !== undefined ? String(body.smaxTriggerToken).trim() : undefined,
      smaxPagePid: body.smaxPagePid !== undefined ? String(body.smaxPagePid).trim() : undefined,
      smaxPageTriggers:
        body.smaxPageTriggers !== undefined ? body.smaxPageTriggers : undefined,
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
