import { NextRequest, NextResponse } from "next/server";
import {
  appendConversationTurn,
  getCustomerSession,
  getEffectiveFbConfig,
  isAiPausedForCustomer,
  isDuplicateBridgeCall,
  upsertCustomerSession,
} from "@/services/facebook-messenger/fb-messenger-state.service";
import {
  buildFbCustomerReplyPlan,
  FbReplyPlan,
} from "@/services/facebook-messenger/fb-sales-ai.service";
import { notifyFacebookCustomerEscalation } from "@/services/telegram-assistant/notification-dispatcher";

export const dynamic = "force-dynamic";

interface BridgeInput {
  psid: string;
  customerName: string;
  text: string;
  payload: string;
  format: string;
  key: string;
}

function pickFirstString(...vals: unknown[]): string {
  for (const v of vals) {
    if (typeof v === "string" && v.trim()) return v.trim();
    if (typeof v === "number" && Number.isFinite(v)) return String(v);
  }
  return "";
}

function extractBridgeKey(req: NextRequest, body: Record<string, any>): string {
  const authHeader = req.headers.get("authorization") || "";
  const bearer = authHeader.toLowerCase().startsWith("bearer ")
    ? authHeader.slice(7).trim()
    : "";
  return pickFirstString(
    req.nextUrl.searchParams.get("key"),
    req.nextUrl.searchParams.get("token"),
    req.headers.get("x-bridge-key"),
    req.headers.get("x-api-key"),
    bearer,
    body?.key,
    body?.verify_token
  );
}

async function parseBridgeRequest(req: NextRequest): Promise<BridgeInput> {
  let body: Record<string, any> = {};

  if (req.method === "POST") {
    const contentType = (req.headers.get("content-type") || "").toLowerCase();
    try {
      if (contentType.includes("application/json")) {
        body = (await req.json()) || {};
      } else if (contentType.includes("application/x-www-form-urlencoded")) {
        const raw = await req.text();
        const params = new URLSearchParams(raw);
        params.forEach((value, k) => {
          body[k] = value;
        });
      } else {
        const raw = await req.text();
        if (raw.trim().startsWith("{")) {
          body = JSON.parse(raw) || {};
        }
      }
    } catch {
      body = {};
    }
  }

  const sp = req.nextUrl.searchParams;
  const nestedUser =
    body?.user && typeof body.user === "object"
      ? body.user
      : body?.customer && typeof body.customer === "object"
      ? body.customer
      : {};

  const psid = pickFirstString(
    body?.psid,
    body?.user_id,
    body?.subscriber_id,
    body?.sender_id,
    body?.messenger_user_id,
    body?.customer_id,
    body?.pid,
    body?.id,
    nestedUser?.psid,
    nestedUser?.id,
    sp.get("psid"),
    sp.get("user_id"),
    sp.get("subscriber_id"),
    sp.get("sender_id"),
    sp.get("id")
  );

  const combinedName = [
    pickFirstString(body?.first_name, nestedUser?.first_name, sp.get("first_name")),
    pickFirstString(body?.last_name, nestedUser?.last_name, sp.get("last_name")),
  ]
    .filter(Boolean)
    .join(" ")
    .trim();

  const customerName =
    pickFirstString(
      body?.name,
      body?.full_name,
      body?.customer_name,
      body?.user_name,
      nestedUser?.full_name,
      nestedUser?.name,
      combinedName,
      sp.get("name"),
      sp.get("full_name")
    ) || "Khách Facebook";

  const text = pickFirstString(
    body?.text,
    body?.message,
    body?.last_input,
    body?.last_text_input,
    body?.last_message,
    body?.content,
    body?.question,
    body?.input,
    sp.get("text"),
    sp.get("message"),
    sp.get("last_input"),
    sp.get("last_text_input")
  );

  const payload = pickFirstString(
    body?.payload,
    body?.postback,
    body?.action_payload,
    sp.get("payload")
  );

  const format = (
    pickFirstString(sp.get("format"), body?.format) || "universal"
  ).toLowerCase();

  const key = extractBridgeKey(req, body);

  return {
    psid: psid || "bridge_guest",
    customerName,
    text,
    payload,
    format,
    key,
  };
}

function buildBridgeMessages(plan: FbReplyPlan): Array<Record<string, any>> {
  const bubbles =
    plan.messages && plan.messages.length > 0
      ? plan.messages
      : plan.text
      ? [plan.text]
      : [];

  const out: Array<Record<string, any>> = bubbles.map((b) => ({ text: b }));

  if (plan.imageUrl) {
    out.push({
      attachment: {
        type: "image",
        payload: {
          url: plan.imageUrl,
          is_reusable: false,
        },
      },
    });
  }

  return out;
}

async function handleBridge(req: NextRequest) {
  const input = await parseBridgeRequest(req);
  const { verifyToken } = getEffectiveFbConfig();

  if (!input.key || input.key !== verifyToken) {
    return NextResponse.json(
      { ok: false, error: "Invalid or missing bridge key" },
      { status: 401 }
    );
  }

  if (!input.text && !input.payload) {
    return NextResponse.json(
      {
        ok: true,
        paused: false,
        reply: "",
        reply_1: "",
        reply_2: "",
        reply_3: "",
        image_url: "",
        has_r1: "no",
        has_r2: "no",
        has_r3: "no",
        has_image: "no",
        messages: [],
      },
      { status: 200 }
    );
  }

  // Deduplicate rapid identical retries from Smax.ai / bridge within 6 seconds
  if (input.text && isDuplicateBridgeCall(input.psid, input.text)) {
    return NextResponse.json(
      {
        ok: true,
        deduped: true,
        paused: false,
        reply: "",
        reply_1: "",
        reply_2: "",
        reply_3: "",
        image_url: "",
        has_r1: "no",
        has_r2: "no",
        has_r3: "no",
        has_image: "no",
        messages: [],
      },
      { status: 200 }
    );
  }

  // Respect human-takeover pause (e.g., owner pressed reply or customer escalated to owner)
  if (isAiPausedForCustomer(input.psid) && input.payload !== "FB_GET_STARTED") {
    const sess = getCustomerSession(input.psid);
    upsertCustomerSession(input.psid, {
      name: sess.name || input.customerName,
      lastMessageAt: Date.now(),
    });
    if (input.text) {
      await notifyFacebookCustomerEscalation({
        psid: input.psid,
        customerName: sess.name || input.customerName,
        messageText: input.text,
        isFollowUp: true,
      }).catch(() => {});
    }

    if (input.format === "manychat") {
      return NextResponse.json({ version: "v2", content: { messages: [] } });
    }
    return NextResponse.json({
      ok: true,
      paused: true,
      reply: "",
      reply_1: "",
      reply_2: "",
      reply_3: "",
      image_url: "",
      has_r1: "no",
      has_r2: "no",
      has_r3: "no",
      has_image: "no",
      messages: [],
    });
  }

  upsertCustomerSession(input.psid, {
    name: input.customerName,
    lastMessageAt: Date.now(),
  });

  const plan = await buildFbCustomerReplyPlan({
    psid: input.psid,
    customerName: input.customerName,
    text: input.text,
    payload: input.payload,
    mode: "bridge",
  });

  const bubbles = (
    plan.messages && plan.messages.length > 0
      ? [...plan.messages]
      : plan.text
      ? [plan.text]
      : []
  )
    .map((b) => b.trim())
    .filter(Boolean)
    .slice(0, 3);

  if (input.text) {
    appendConversationTurn(input.psid, "user", input.text);
  }
  if (bubbles.length > 0) {
    appendConversationTurn(input.psid, "model", bubbles.join(" "));
  }

  const imageUrl = plan.imageUrl || "";
  const messages = buildBridgeMessages(plan);

  if (input.format === "manychat") {
    return NextResponse.json({
      version: "v2",
      content: {
        messages: [
          ...bubbles.map((b) => ({ type: "text", text: b })),
          ...(imageUrl ? [{ type: "image", url: imageUrl }] : []),
        ],
      },
    });
  }

  return NextResponse.json({
    ok: true,
    paused: false,
    escalated: Boolean(plan.escalated),
    matched_order: plan.matchedOrderCode || "",
    pending_order: plan.createdOrderCode || "",
    delivered_order: plan.deliveredOrderCode || "",
    matched_count: plan.matchedProductsCount || 0,
    reply: bubbles.join("\n\n"),
    reply_1: bubbles[0] || "",
    reply_2: bubbles[1] || "",
    reply_3: bubbles[2] || "",
    image_url: imageUrl,
    has_r1: bubbles[0] ? "yes" : "no",
    has_r2: bubbles[1] ? "yes" : "no",
    has_r3: bubbles[2] ? "yes" : "no",
    has_image: imageUrl ? "yes" : "no",
    messages,
  });
}

export async function GET(req: NextRequest) {
  return handleBridge(req);
}

export async function POST(req: NextRequest) {
  return handleBridge(req);
}
