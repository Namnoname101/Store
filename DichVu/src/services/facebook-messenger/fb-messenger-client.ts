import crypto from "crypto";
import { getEffectiveFbConfig } from "./fb-messenger-state.service";

const GRAPH_API_BASE = "https://graph.facebook.com/v22.0";

export interface FbQuickReply {
  content_type: "text";
  title: string;
  payload: string;
}

export interface FbCarouselButton {
  type: "web_url" | "postback";
  title: string;
  url?: string;
  payload?: string;
}

export interface FbCarouselElement {
  title: string;
  subtitle?: string;
  image_url?: string;
  default_action?: {
    type: "web_url";
    url: string;
  };
  buttons: FbCarouselButton[];
}

function isTestRuntime(): boolean {
  return Boolean(
    process.env.NODE_ENV === "test" ||
      process.env.VITEST ||
      process.env.CI ||
      process.env.JEST_WORKER_ID !== undefined
  );
}

/**
 * Verifies Meta's X-Hub-Signature-256 header using timing-safe HMAC-SHA256 comparison.
 */
export function verifyMetaWebhookSignature(
  rawBody: string,
  signatureHeader?: string | null,
  explicitAppSecret?: string
): boolean {
  const appSecret = (explicitAppSecret ?? getEffectiveFbConfig().appSecret).trim();
  // If no App Secret is configured yet, allow webhook traffic during initial setup
  if (!appSecret) return true;
  if (!signatureHeader || !signatureHeader.startsWith("sha256=")) return false;

  const providedHex = signatureHeader.slice("sha256=".length).trim();
  const expectedHex = crypto
    .createHmac("sha256", appSecret)
    .update(rawBody, "utf8")
    .digest("hex");

  try {
    const a = Buffer.from(providedHex, "hex");
    const b = Buffer.from(expectedHex, "hex");
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

async function callSendApi(body: Record<string, any>): Promise<{ ok: boolean; error?: string; data?: any }> {
  if (isTestRuntime()) {
    return { ok: true, data: { message_id: "mock_fb_mid" } };
  }

  const { pageAccessToken } = getEffectiveFbConfig();
  if (!pageAccessToken) {
    return { ok: false, error: "Chưa cấu hình FB_PAGE_ACCESS_TOKEN" };
  }

  try {
    const res = await fetch(
      `${GRAPH_API_BASE}/me/messages?access_token=${encodeURIComponent(pageAccessToken)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(10000),
      }
    );
    const data = await res.json().catch(() => null);
    if (!res.ok || data?.error) {
      return {
        ok: false,
        error: data?.error?.message || `Meta Send API HTTP ${res.status}`,
        data,
      };
    }
    return { ok: true, data };
  } catch (err: any) {
    return { ok: false, error: err?.message || String(err) };
  }
}

export async function sendFbSenderAction(
  psid: string,
  action: "mark_seen" | "typing_on" | "typing_off"
): Promise<void> {
  await callSendApi({
    recipient: { id: psid },
    sender_action: action,
  });
}

function splitLongMessengerText(text: string, maxLen: number = 1900): string[] {
  const clean = String(text || "").trim();
  if (!clean) return [];
  if (clean.length <= maxLen) return [clean];

  const chunks: string[] = [];
  let rest = clean;
  while (rest.length > maxLen) {
    let splitIdx = rest.lastIndexOf("\n", maxLen);
    if (splitIdx < maxLen * 0.4) splitIdx = rest.lastIndexOf(" ", maxLen);
    if (splitIdx < maxLen * 0.4) splitIdx = maxLen;
    chunks.push(rest.slice(0, splitIdx).trim());
    rest = rest.slice(splitIdx).trim();
  }
  if (rest) chunks.push(rest);
  return chunks;
}

export async function sendFbTextMessage(
  psid: string,
  text: string,
  quickReplies?: FbQuickReply[]
): Promise<{ ok: boolean; error?: string }> {
  const chunks = splitLongMessengerText(text);
  if (chunks.length === 0) return { ok: true };

  let lastRes: { ok: boolean; error?: string } = { ok: true };
  for (let i = 0; i < chunks.length; i++) {
    const isLast = i === chunks.length - 1;
    const messagePayload: Record<string, any> = { text: chunks[i] };
    if (isLast && quickReplies && quickReplies.length > 0) {
      messagePayload.quick_replies = quickReplies.slice(0, 11).map((qr) => ({
        content_type: "text",
        title: qr.title.slice(0, 20),
        payload: qr.payload,
      }));
    }
    lastRes = await callSendApi({
      messaging_type: "RESPONSE",
      recipient: { id: psid },
      message: messagePayload,
    });
  }
  return lastRes;
}

export async function sendFbImageMessage(
  psid: string,
  imageUrl: string,
  quickReplies?: FbQuickReply[]
): Promise<{ ok: boolean; error?: string }> {
  if (!imageUrl || !/^https?:\/\//i.test(imageUrl)) return { ok: true };
  const messagePayload: Record<string, any> = {
    attachment: {
      type: "image",
      payload: {
        url: imageUrl,
        is_reusable: false,
      },
    },
  };
  if (quickReplies && quickReplies.length > 0) {
    messagePayload.quick_replies = quickReplies.slice(0, 11).map((qr) => ({
      content_type: "text",
      title: qr.title.slice(0, 20),
      payload: qr.payload,
    }));
  }
  return callSendApi({
    messaging_type: "RESPONSE",
    recipient: { id: psid },
    message: messagePayload,
  });
}

export async function sendFbProductCarousel(
  psid: string,
  elements: FbCarouselElement[],
  quickReplies?: FbQuickReply[]
): Promise<{ ok: boolean; error?: string }> {
  if (!elements || elements.length === 0) return { ok: true };

  const sanitizedElements = elements.slice(0, 8).map((el) => ({
    title: el.title.slice(0, 80),
    subtitle: el.subtitle ? el.subtitle.slice(0, 80) : undefined,
    image_url: el.image_url && /^https?:\/\//i.test(el.image_url) ? el.image_url : undefined,
    default_action: el.default_action,
    buttons: el.buttons.slice(0, 3).map((b) => ({
      ...b,
      title: b.title.slice(0, 20),
    })),
  }));

  const messagePayload: Record<string, any> = {
    attachment: {
      type: "template",
      payload: {
        template_type: "generic",
        elements: sanitizedElements,
      },
    },
  };

  if (quickReplies && quickReplies.length > 0) {
    messagePayload.quick_replies = quickReplies.slice(0, 11).map((qr) => ({
      content_type: "text",
      title: qr.title.slice(0, 20),
      payload: qr.payload,
    }));
  }

  return callSendApi({
    messaging_type: "RESPONSE",
    recipient: { id: psid },
    message: messagePayload,
  });
}

export async function fetchFbUserProfile(
  psid: string
): Promise<{ name: string; firstName?: string }> {
  if (isTestRuntime()) {
    return { name: "Khách Test FB", firstName: "Khách" };
  }

  const { pageAccessToken } = getEffectiveFbConfig();
  if (!pageAccessToken) return { name: "Khách Facebook" };

  try {
    const res = await fetch(
      `${GRAPH_API_BASE}/${encodeURIComponent(psid)}?fields=first_name,last_name&access_token=${encodeURIComponent(pageAccessToken)}`,
      { signal: AbortSignal.timeout(5000) }
    );
    if (!res.ok) return { name: "Khách Facebook" };
    const data = await res.json();
    const full = [data?.first_name, data?.last_name].filter(Boolean).join(" ").trim();
    return {
      name: full || "Khách Facebook",
      firstName: data?.first_name || undefined,
    };
  } catch {
    return { name: "Khách Facebook" };
  }
}

export async function verifyFbPageAccessToken(
  explicitToken?: string
): Promise<{ ok: boolean; pageId?: string; pageName?: string; error?: string }> {
  const token = (explicitToken ?? getEffectiveFbConfig().pageAccessToken).trim();
  if (!token) {
    return { ok: false, error: "Chưa cấu hình Page Access Token" };
  }
  if (isTestRuntime()) {
    return { ok: true, pageId: "123456789", pageName: "Kho DEE Test Page" };
  }

  try {
    const res = await fetch(
      `${GRAPH_API_BASE}/me?fields=id,name&access_token=${encodeURIComponent(token)}`,
      { signal: AbortSignal.timeout(8000) }
    );
    const data = await res.json().catch(() => null);
    if (!res.ok || data?.error || !data?.id) {
      return {
        ok: false,
        error: data?.error?.message || `Meta Graph API HTTP ${res.status}`,
      };
    }
    return {
      ok: true,
      pageId: String(data.id),
      pageName: String(data.name || "Fanpage"),
    };
  } catch (err: any) {
    return { ok: false, error: err?.message || String(err) };
  }
}

/**
 * Configures Fanpage Messenger Get Started button, Greeting text, and Ice Breakers
 * so first-time customers see instant category buttons when opening chat.
 */
export async function configureFbMessengerProfile(): Promise<{ ok: boolean; error?: string }> {
  const { pageAccessToken } = getEffectiveFbConfig();
  if (!pageAccessToken) {
    return { ok: false, error: "Chưa cấu hình FB_PAGE_ACCESS_TOKEN" };
  }
  if (isTestRuntime()) return { ok: true };

  try {
    const res = await fetch(
      `${GRAPH_API_BASE}/me/messenger_profile?access_token=${encodeURIComponent(pageAccessToken)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          get_started: { payload: "FB_GET_STARTED" },
          greeting: [
            {
              locale: "default",
              text: "Chào {{user_first_name}}! Shop Kho DEE (DaiTruong Store) trực 24/7 tự động — tư vấn ChatGPT, Gemini, Canva, Netflix, Spotify, Locket Gold & tra cứu đơn hàng ngay!",
            },
          ],
          ice_breakers: [
            { question: "🤖 Bảng giá ChatGPT / AI còn hàng", payload: "FB_CAT:AI" },
            { question: "🎬 Netflix, Spotify, YouTube giá sao?", payload: "FB_CAT:ENTERTAINMENT" },
            { question: "🎨 Canva Pro, CapCut, Adobe, Autodesk", payload: "FB_CAT:DESIGN" },
            { question: "📦 Tra cứu đơn hàng (ORD...)", payload: "FB_TRACK_PROMPT" },
          ],
        }),
        signal: AbortSignal.timeout(10000),
      }
    );
    const data = await res.json().catch(() => null);
    if (!res.ok || data?.error) {
      return { ok: false, error: data?.error?.message || `HTTP ${res.status}` };
    }
    return { ok: true };
  } catch (err: any) {
    return { ok: false, error: err?.message || String(err) };
  }
}

/**
 * Automatically subscribes Meta App Webhook fields (messages, messaging_postbacks, message_echoes)
 * and binds the connected Fanpage to receive live Messenger webhook events.
 */
export async function subscribeFbWebhookFields(callbackUrl?: string): Promise<{
  ok: boolean;
  appSubscribed?: boolean;
  pageSubscribed?: boolean;
  error?: string;
}> {
  if (isTestRuntime()) {
    return { ok: true, appSubscribed: true, pageSubscribed: true };
  }

  const { pageAccessToken, appSecret, verifyToken } = getEffectiveFbConfig();
  if (!pageAccessToken) {
    return { ok: false, error: "Chưa cấu hình FB_PAGE_ACCESS_TOKEN" };
  }

  const fields = "messages,messaging_postbacks,message_echoes";
  const resolvedCallbackUrl =
    callbackUrl ||
    `${(process.env.NEXT_PUBLIC_APP_URL || "https://daitruongstore.fly.dev").replace(/\/+$/, "")}/api/webhooks/facebook`;

  let pageSubscribed = false;
  let appSubscribed = false;
  let lastError: string | undefined;

  // 1. Bind Page -> App subscribed fields
  try {
    const pageForm = new URLSearchParams({
      subscribed_fields: fields,
      access_token: pageAccessToken,
    });
    const pRes = await fetch(`${GRAPH_API_BASE}/me/subscribed_apps`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: pageForm.toString(),
      signal: AbortSignal.timeout(10000),
    });
    const pData = await pRes.json().catch(() => null);
    if (pRes.ok && pData?.success) {
      pageSubscribed = true;
    } else if (pData?.error?.message) {
      lastError = pData.error.message;
    }
  } catch (err: any) {
    lastError = err?.message || String(err);
  }

  // 2. If App Secret is configured, discover app_id and ensure App-level Webhook fields are subscribed
  if (appSecret) {
    try {
      const dbgRes = await fetch(
        `${GRAPH_API_BASE}/debug_token?input_token=${encodeURIComponent(pageAccessToken)}&access_token=${encodeURIComponent(pageAccessToken)}`,
        { signal: AbortSignal.timeout(8000) }
      );
      const dbgData = await dbgRes.json().catch(() => null);
      const appId = dbgData?.data?.app_id ? String(dbgData.data.app_id) : "";
      if (appId) {
        const appToken = `${appId}|${appSecret}`;
        const appForm = new URLSearchParams({
          object: "page",
          callback_url: resolvedCallbackUrl,
          verify_token: verifyToken,
          fields,
          access_token: appToken,
        });
        const aRes = await fetch(`${GRAPH_API_BASE}/${encodeURIComponent(appId)}/subscriptions`, {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: appForm.toString(),
          signal: AbortSignal.timeout(10000),
        });
        const aData = await aRes.json().catch(() => null);
        if (aRes.ok && aData?.success) {
          appSubscribed = true;
        } else if (aData?.error?.message) {
          lastError = aData.error.message;
        }
      }
    } catch (err: any) {
      lastError = err?.message || String(err);
    }
  }

  return {
    ok: pageSubscribed || appSubscribed,
    appSubscribed,
    pageSubscribed,
    error: pageSubscribed || appSubscribed ? undefined : lastError,
  };
}
