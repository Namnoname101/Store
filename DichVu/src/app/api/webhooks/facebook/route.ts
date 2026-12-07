import { NextRequest, NextResponse } from "next/server";
import { verifyMetaWebhookSignature } from "@/services/facebook-messenger/fb-messenger-client";
import {
  getEffectiveFbConfig,
  markMessageIdProcessed,
} from "@/services/facebook-messenger/fb-messenger-state.service";
import { handleIncomingFbMessagingEvent } from "@/services/facebook-messenger/fb-sales-ai.service";

export const dynamic = "force-dynamic";

/**
 * Meta Webhook Verification Challenge (GET /api/webhooks/facebook)
 */
export async function GET(req: NextRequest) {
  const mode = req.nextUrl.searchParams.get("hub.mode");
  const token = req.nextUrl.searchParams.get("hub.verify_token");
  const challenge = req.nextUrl.searchParams.get("hub.challenge");

  const { verifyToken } = getEffectiveFbConfig();

  if (mode === "subscribe" && token && token === verifyToken && challenge) {
    return new NextResponse(challenge, {
      status: 200,
      headers: { "Content-Type": "text/plain" },
    });
  }

  return NextResponse.json(
    { ok: false, error: "Facebook webhook verification failed" },
    { status: 403 }
  );
}

/**
 * Meta Messenger Webhook Receiver (POST /api/webhooks/facebook)
 */
export async function POST(req: NextRequest) {
  const rawBody = await req.text();
  const signature = req.headers.get("x-hub-signature-256");

  if (!verifyMetaWebhookSignature(rawBody, signature)) {
    console.warn("[FacebookWebhook] Rejected POST due to invalid X-Hub-Signature-256");
    return NextResponse.json(
      { ok: false, error: "Invalid X-Hub-Signature-256 signature" },
      { status: 401 }
    );
  }

  let body: any = null;
  try {
    body = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON payload" }, { status: 400 });
  }

  if (body?.object !== "page") {
    return NextResponse.json({ ok: false, error: "Unsupported webhook object" }, { status: 404 });
  }

  const entries: any[] = Array.isArray(body.entry) ? body.entry : [];
  const tasks: Promise<void>[] = [];

  for (const entry of entries) {
    const events: any[] = Array.isArray(entry?.messaging) ? entry.messaging : [];
    for (const ev of events) {
      const mid = ev?.message?.mid || (ev?.postback ? `pb:${ev?.sender?.id}:${ev?.timestamp}` : null);
      if (mid && markMessageIdProcessed(mid)) {
        continue; // deduplicate Meta webhook retries
      }
      tasks.push(
        handleIncomingFbMessagingEvent(ev).catch((err) => {
          console.error("[FacebookWebhook] Event processing error:", err?.message || err);
        })
      );
    }
  }

  // Wait up to 8s so replies finish before serverless/request lifecycle ends, without violating Meta's 20s timeout
  if (tasks.length > 0) {
    console.log(`[FacebookWebhook] Processing ${tasks.length} Messenger event(s)`);
    await Promise.race([
      Promise.allSettled(tasks),
      new Promise((resolve) => setTimeout(resolve, 8000)),
    ]);
  }

  return new NextResponse("EVENT_RECEIVED", {
    status: 200,
    headers: { "Content-Type": "text/plain" },
  });
}
