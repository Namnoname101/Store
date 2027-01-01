import { OrderStatus } from "@/lib/prisma";
import { getOrderDetails } from "@/services/order.service";
import { notifyFacebookCustomerEscalation } from "@/services/telegram-assistant/notification-dispatcher";
import { sendFbTextMessage } from "./fb-messenger-client";
import {
  appendConversationTurn,
  FbAutoPushStage,
  FbMessengerConfig,
  FbSmaxTriggerEntry,
  findMessengerOwnerForOrder,
  getCustomerSession,
  getEffectiveFbConfig,
  getOrderAutoPushStage,
  setOrderAutoPushStage,
} from "./fb-messenger-state.service";

const inFlightAutoDeliveries = new Set<string>();

export interface MessengerPushResult {
  pushed: boolean;
  via?: "smax_trigger" | "meta_graph";
  stage?: FbAutoPushStage;
  psid?: string;
  orderCode: string;
  reason?: string;
  error?: string;
}

function stripFbPrefix(id: string): string {
  return String(id || "").trim().replace(/^fb/i, "");
}

function ensureFbPrefix(id: string): string {
  const clean = String(id || "").trim();
  if (!clean) return "";
  return /^fb/i.test(clean) ? clean : `fb${clean}`;
}

export function resolveSmaxTriggerForPage(
  cfg: FbMessengerConfig,
  pagePid?: string
): FbSmaxTriggerEntry | null {
  const map = cfg.smaxPageTriggers;
  const rawPage = String(pagePid || "").trim();
  if (map && rawPage) {
    const candidates = [
      rawPage,
      rawPage.toLowerCase(),
      ensureFbPrefix(rawPage),
      ensureFbPrefix(rawPage).toLowerCase(),
      stripFbPrefix(rawPage),
    ];
    const lowerIndex = new Map<string, FbSmaxTriggerEntry>();
    for (const [k, v] of Object.entries(map)) {
      if (v?.url && v?.token) {
        lowerIndex.set(k.trim().toLowerCase(), v);
      }
    }
    for (const c of candidates) {
      const hit = lowerIndex.get(c.toLowerCase());
      if (hit) return hit;
    }
  }
  if (cfg.smaxTriggerUrl && cfg.smaxTriggerToken) {
    return { url: cfg.smaxTriggerUrl, token: cfg.smaxTriggerToken };
  }
  return null;
}

async function callSmaxTriggerOnce(params: {
  triggerUrl: string;
  triggerToken: string;
  customerId: string;
  pageId: string;
  messages: string[];
}): Promise<{ ok: boolean; status: number; bodyText: string }> {
  const bubbles = params.messages.map((m) => m.trim()).filter(Boolean).slice(0, 3);
  const attrs = [
    { name: "ai_reply_1", value: bubbles[0] || "" },
    { name: "ai_reply_2", value: bubbles[1] || "" },
    { name: "ai_reply_3", value: bubbles[2] || "" },
    { name: "ai_has_r1", value: bubbles[0] ? "yes" : "no" },
    { name: "ai_has_r2", value: bubbles[1] ? "yes" : "no" },
    { name: "ai_has_r3", value: bubbles[2] ? "yes" : "no" },
    { name: "ai_has_image", value: "no" },
    { name: "ai_image_url", value: "" },
    { name: "ai_btn_mode", value: "delivered" },
    { name: "ai_btn_text", value: bubbles[0] || "" },
    { name: "ai_payload", value: "" },
  ];

  const res = await fetch(params.triggerUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${params.triggerToken}`,
    },
    body: JSON.stringify({
      customer: {
        id: params.customerId,
        page_id: params.pageId,
      },
      attrs,
    }),
    signal: AbortSignal.timeout(8000),
  });

  const bodyText = await res.text().catch(() => "");
  let ok = res.ok;
  if (ok && bodyText) {
    try {
      const parsed = JSON.parse(bodyText);
      if (parsed?.success === false || parsed?.error || parsed?.status === "ERROR") {
        ok = false;
      }
    } catch {
      // non-JSON 2xx is acceptable
    }
  }
  return { ok, status: res.status, bodyText: bodyText.slice(0, 300) };
}

/**
 * Proactively pushes 1-3 Messenger bubbles to a customer via Smax.ai Bot API Trigger
 * (reusing the existing AI_Send_1 -> AI_Send_2 -> AI_Send_3 block chain),
 * falling back to direct Meta Graph API if Page Access Token is configured.
 */
export async function pushMessagesToMessenger(params: {
  psid: string;
  pagePid?: string;
  messages: string[];
}): Promise<{ ok: boolean; via?: "smax_trigger" | "meta_graph"; error?: string }> {
  const bubbles = params.messages.map((m) => m.trim()).filter(Boolean).slice(0, 3);
  if (bubbles.length === 0) {
    return { ok: false, error: "empty_messages" };
  }

  const cfg = getEffectiveFbConfig();
  const rawPage = params.pagePid || cfg.smaxPagePid || "fb1507082899155497";
  const resolvedTrigger = resolveSmaxTriggerForPage(cfg, rawPage);

  if (resolvedTrigger) {
    const candidates: Array<{ customerId: string; pageId: string }> = [
      // Smax.ai Bot API schema: customer.id = "<customer_fbid here>", customer.page_id = "<page_id here>"
      { customerId: stripFbPrefix(params.psid), pageId: stripFbPrefix(rawPage) },
      { customerId: ensureFbPrefix(params.psid), pageId: ensureFbPrefix(rawPage) },
    ];

    let lastErr = "";
    const tried = new Set<string>();
    for (const cand of candidates) {
      const key = `${cand.customerId}|${cand.pageId}`;
      if (!cand.customerId || !cand.pageId || tried.has(key)) continue;
      tried.add(key);

      try {
        const res = await callSmaxTriggerOnce({
          triggerUrl: resolvedTrigger.url,
          triggerToken: resolvedTrigger.token,
          customerId: cand.customerId,
          pageId: cand.pageId,
          messages: bubbles,
        });
        if (res.ok) {
          return { ok: true, via: "smax_trigger" };
        }
        lastErr = `HTTP ${res.status}: ${res.bodyText}`;
      } catch (err: any) {
        lastErr = err?.message || String(err);
      }
    }

    if (!cfg.pageAccessToken) {
      return { ok: false, error: lastErr || "smax_trigger_failed" };
    }
  }

  if (cfg.pageAccessToken) {
    const recipientId = stripFbPrefix(params.psid);
    for (const msg of bubbles) {
      const sent = await sendFbTextMessage(recipientId, msg);
      if (!sent.ok) {
        return { ok: false, error: sent.error || "meta_graph_failed" };
      }
    }
    return { ok: true, via: "meta_graph" };
  }

  return { ok: false, error: "no_push_channel_configured" };
}

/**
 * Automatically pushes delivered product credentials (or manual-upgrade confirmation)
 * back to the customer's Facebook Messenger chat immediately after SePay payment confirmation
 * or Admin manual fulfillment. Safe & no-op for non-Messenger website orders.
 */
export async function pushMessengerOrderAutoDelivery(
  orderCode: string,
  options?: { force?: boolean; fallbackPsid?: string }
): Promise<MessengerPushResult> {
  const code = String(orderCode || "").trim().toUpperCase();
  if (!code) {
    return { pushed: false, orderCode: code, reason: "invalid_order_code" };
  }

  if (inFlightAutoDeliveries.has(code)) {
    return { pushed: false, orderCode: code, reason: "in_flight_duplicate" };
  }
  inFlightAutoDeliveries.add(code);
  try {
    return await pushMessengerOrderAutoDeliveryInner(code, options);
  } finally {
    inFlightAutoDeliveries.delete(code);
  }
}

async function pushMessengerOrderAutoDeliveryInner(
  code: string,
  options?: { force?: boolean; fallbackPsid?: string }
): Promise<MessengerPushResult> {
  const details = await getOrderDetails(code);
  if (!details) {
    return { pushed: false, orderCode: code, reason: "order_not_found" };
  }

  if (details.status !== OrderStatus.PAID) {
    return { pushed: false, orderCode: code, reason: `order_status_${details.status}` };
  }

  const owner =
    findMessengerOwnerForOrder(code, details.customerNote) ||
    (options?.fallbackPsid ? { psid: options.fallbackPsid.trim(), createdAt: Date.now() } : null);

  if (!owner?.psid) {
    return { pushed: false, orderCode: code, reason: "not_messenger_order" };
  }

  const deliveredSecrets = (details.deliveredItems || [])
    .map((it) => String(it.secretContent || "").trim())
    .filter(Boolean);

  const prevStage = getOrderAutoPushStage(owner.psid, code);
  let targetStage: FbAutoPushStage;
  let bubbles: string[] = [];

  if (deliveredSecrets.length > 0) {
    targetStage = "delivered";
    if (!options?.force && prevStage === "delivered") {
      return {
        pushed: false,
        orderCode: code,
        psid: owner.psid,
        stage: targetStage,
        reason: "already_delivered",
      };
    }

    const firstProd = details.orderItems[0]?.product;
    const itemTitle = firstProd?.title || "Sản phẩm";
    const itemsBlock = deliveredSecrets
      .map((s, idx) => (deliveredSecrets.length > 1 ? `${idx + 1}. ${s}` : s))
      .join("\n");

    // Ultra-clean 1-bubble handover (0 setup-guide wall of text; buyer taps [📖 Xem hướng dẫn] only if needed!)
    const b1 = `✅ Bàn giao đơn ${code} (${itemTitle}):\n${itemsBlock}`;
    bubbles = [b1];
  } else if (
    details.upstreamStatus === "PENDING_MANUAL" ||
    details.upstreamStatus === "AWAITING_SUPPLIER_PAYMENT"
  ) {
    targetStage = "pending_manual";
    if (!options?.force && (prevStage === "pending_manual" || prevStage === "delivered")) {
      return {
        pushed: false,
        orderCode: code,
        psid: owner.psid,
        stage: targetStage,
        reason: "already_notified_pending_manual",
      };
    }

    const b1 =
      details.upstreamStatus === "PENDING_MANUAL"
        ? `✅ Đã nhận tiền đơn ${code} — đang xử lý nâng cấp (5-15p), xong e tự giao ngay tại đây!`
        : `✅ Đã nhận tiền đơn ${code} — hệ thống đang cấp đơn, vài phút nữa e tự gửi tại đây!`;
    bubbles = [b1];
  } else {
    targetStage = "pending_manual";
    if (!options?.force && (prevStage === "pending_manual" || prevStage === "delivered")) {
      return {
        pushed: false,
        orderCode: code,
        psid: owner.psid,
        stage: targetStage,
        reason: "already_notified_fallback",
      };
    }

    await notifyFacebookCustomerEscalation({
      psid: owner.psid,
      customerName: owner.name || "Khách Facebook",
      messageText: `Đơn ${code} đã thanh toán (auto-deliver) nhưng chưa thấy item bàn giao (upstreamStatus=${details.upstreamStatus || "N/A"})`,
      matchedOrderCode: code,
    }).catch(() => {});

    bubbles = [
      `✅ Đã nhận tiền đơn ${code} — e báo chủ shop gửi hàng tay trong 2-3 phút nha!`,
    ];
  }

  const resolvedPagePid = owner.pagePid || getCustomerSession(owner.psid).pagePid;
  const pushRes = await pushMessagesToMessenger({
    psid: owner.psid,
    pagePid: resolvedPagePid,
    messages: bubbles,
  });

  if (pushRes.ok) {
    setOrderAutoPushStage(owner.psid, code, targetStage);
    appendConversationTurn(owner.psid, "model", bubbles.join(" "));
    if (process.env.NODE_ENV !== "test" && !process.env.VITEST) {
      console.log(
        `[FbAutoDeliver] Pushed ${code} (${targetStage}) to psid=${owner.psid} page=${resolvedPagePid || "-"} via ${pushRes.via}`
      );
    }
    return {
      pushed: true,
      via: pushRes.via,
      stage: targetStage,
      psid: owner.psid,
      orderCode: code,
    };
  }

  if (process.env.NODE_ENV !== "test" && !process.env.VITEST) {
    console.warn(
      `[FbAutoDeliver] Failed to push ${code} to psid=${owner.psid}: ${pushRes.error}`
    );
    await notifyFacebookCustomerEscalation({
      psid: owner.psid,
      customerName: owner.name || "Khách Facebook",
      messageText: `⚠️ Không thể tự động gửi đơn ${code} qua Messenger (${pushRes.error || "Meta 24h window / trigger lỗi"}). Vui lòng gửi tay cho khách!`,
      matchedOrderCode: code,
    }).catch(() => {});
  }
  return {
    pushed: false,
    stage: targetStage,
    psid: owner.psid,
    orderCode: code,
    reason: "push_failed",
    error: pushRes.error,
  };
}
