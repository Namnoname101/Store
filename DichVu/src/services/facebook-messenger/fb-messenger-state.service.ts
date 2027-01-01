import fs from "fs";
import path from "path";

export type FbPersonaStyle = "soulful" | "playful" | "professional";

export interface FbOwnerStyleSample {
  customer: string;
  reply: string;
  addedAt?: string;
}

export interface FbSmaxTriggerEntry {
  url: string;
  token: string;
}

export interface FbMessengerConfig {
  pageAccessToken: string;
  verifyToken: string;
  appSecret: string;
  pageId?: string;
  pageName?: string;
  smaxTriggerUrl?: string;
  smaxTriggerToken?: string;
  smaxPagePid?: string;
  smaxPageTriggers?: Record<string, FbSmaxTriggerEntry>;
  personaStyle: FbPersonaStyle;
  customPersonaPrompt?: string;
  ownerStyleSamples?: FbOwnerStyleSample[];
  updatedAt?: string;
}

export interface FbChatTurn {
  role: "user" | "model";
  text: string;
  ts: number;
}

export type FbAutoPushStage = "pending_manual" | "delivered";

export interface FbOrderOwnerRecord {
  psid: string;
  name?: string;
  pagePid?: string;
  createdAt: number;
}

export interface FbCustomerSession {
  psid: string;
  name?: string;
  pagePid?: string;
  lastMessageAt: number;
  messageCount?: number;
  humanPausedUntil?: number;
  supportChatUntil?: number;
  lastEscalatedAt?: number;
  lastProductSlug?: string;
  lastPresentedSlugs?: string[];
  lastImageKey?: string;
  lastImageSentAt?: number;
  awaitingInputForSlug?: string;
  awaitingCheckoutData?: {
    targetLink?: string;
    quantity?: number;
  };
  pendingOrderCode?: string;
  lastDeliveredOrderCode?: string;
  deliveredOrderCodes?: string[];
  autoPushStages?: Record<string, FbAutoPushStage>;
  history?: FbChatTurn[];
}

interface PersistedFbState {
  sessions: Record<string, FbCustomerSession>;
  orderOwners?: Record<string, FbOrderOwnerRecord>;
  updatedAt: string;
}

const DEFAULT_VERIFY_TOKEN =
  process.env.NODE_ENV === "test" || process.env.VITEST === "true"
    ? "daitruongstore_fb_verify_2026"
    : "";
const HISTORY_LIMIT = 14;
const HISTORY_TTL_MS = 24 * 60 * 60 * 1000;
const SEEN_MID_CAP = 1000;

// In-memory fast cache for webhook message dedup
const seenMessageIds = new Map<string, number>();
const recentBridgeCalls = new Map<string, number>();

function isTestRuntime(): boolean {
  return Boolean(
    process.env.NODE_ENV === "test" ||
      process.env.VITEST ||
      process.env.JEST_WORKER_ID !== undefined
  );
}

function resolveDataFile(prodName: string, testName: string): string {
  if (isTestRuntime()) {
    return path.join(process.cwd(), "prisma", testName);
  }
  if (fs.existsSync("/data")) {
    return path.join("/data", prodName);
  }
  return path.join(process.cwd(), "prisma", prodName);
}

export function getFbConfigFilePath(): string {
  return resolveDataFile("fb-messenger-config.json", "fb-messenger-config.test.json");
}

export function getFbStateFilePath(): string {
  return resolveDataFile("fb-messenger-state.json", "fb-messenger-state.test.json");
}

export function readStoredFbConfig(): Partial<FbMessengerConfig> {
  const filePath = getFbConfigFilePath();
  try {
    if (!fs.existsSync(filePath)) return {};
    return JSON.parse(fs.readFileSync(filePath, "utf8")) || {};
  } catch {
    return {};
  }
}

function normalizePersonaStyle(raw?: string): FbPersonaStyle {
  if (raw === "playful" || raw === "professional" || raw === "soulful") {
    return raw;
  }
  return "playful";
}

function normalizeSmaxPageTriggers(
  raw: unknown
): Record<string, FbSmaxTriggerEntry> {
  if (!raw) return {};
  let obj: unknown = raw;
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (!trimmed) return {};
    try {
      obj = JSON.parse(trimmed);
    } catch {
      return {};
    }
  }
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) return {};
  const out: Record<string, FbSmaxTriggerEntry> = {};
  for (const [k, v] of Object.entries(obj as Record<string, any>)) {
    const key = String(k || "").trim();
    const url = typeof v?.url === "string" ? v.url.trim() : "";
    const token = typeof v?.token === "string" ? v.token.trim() : "";
    if (key && url && token) {
      out[key] = { url, token };
    }
  }
  return out;
}

export function saveStoredFbConfig(patch: Partial<FbMessengerConfig>): FbMessengerConfig {
  const current = readStoredFbConfig();
  const mergedPageTriggers =
    patch.smaxPageTriggers !== undefined
      ? normalizeSmaxPageTriggers(patch.smaxPageTriggers)
      : normalizeSmaxPageTriggers(current.smaxPageTriggers);
  const next: FbMessengerConfig = {
    pageAccessToken:
      patch.pageAccessToken !== undefined
        ? patch.pageAccessToken.trim()
        : (current.pageAccessToken || "").trim(),
    verifyToken:
      patch.verifyToken !== undefined
        ? patch.verifyToken.trim()
        : (current.verifyToken || "").trim(),
    appSecret:
      patch.appSecret !== undefined
        ? patch.appSecret.trim()
        : (current.appSecret || "").trim(),
    pageId: patch.pageId !== undefined ? patch.pageId : current.pageId,
    pageName: patch.pageName !== undefined ? patch.pageName : current.pageName,
    smaxTriggerUrl:
      patch.smaxTriggerUrl !== undefined
        ? patch.smaxTriggerUrl.trim()
        : (current.smaxTriggerUrl || "").trim(),
    smaxTriggerToken:
      patch.smaxTriggerToken !== undefined
        ? patch.smaxTriggerToken.trim()
        : (current.smaxTriggerToken || "").trim(),
    smaxPagePid:
      patch.smaxPagePid !== undefined
        ? patch.smaxPagePid.trim()
        : (current.smaxPagePid || "").trim(),
    smaxPageTriggers:
      Object.keys(mergedPageTriggers).length > 0 ? mergedPageTriggers : undefined,
    personaStyle: normalizePersonaStyle(
      patch.personaStyle !== undefined ? patch.personaStyle : current.personaStyle
    ),
    customPersonaPrompt:
      patch.customPersonaPrompt !== undefined
        ? patch.customPersonaPrompt.trim().slice(0, 1200)
        : (current.customPersonaPrompt || "").trim(),
    ownerStyleSamples:
      patch.ownerStyleSamples !== undefined
        ? patch.ownerStyleSamples.slice(-20)
        : Array.isArray(current.ownerStyleSamples)
        ? current.ownerStyleSamples.slice(-20)
        : [],
    updatedAt: new Date().toISOString(),
  };

  const filePath = getFbConfigFilePath();
  try {
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    const tmp = `${filePath}.${process.pid}.${Math.random().toString(36).slice(2, 8)}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(next, null, 2), "utf8");
    fs.renameSync(tmp, filePath);
  } catch (err: any) {
    console.warn("[FbMessengerState] Failed to persist config:", err?.message || err);
  }

  return getEffectiveFbConfig();
}

export function addOwnerStyleSample(customer: string, reply: string): FbMessengerConfig {
  const cleanCustomer = customer.trim().slice(0, 200);
  const cleanReply = reply.trim().slice(0, 400);
  const current = readStoredFbConfig();
  const prev = Array.isArray(current.ownerStyleSamples) ? current.ownerStyleSamples : [];
  const next = [
    ...prev,
    { customer: cleanCustomer, reply: cleanReply, addedAt: new Date().toISOString() },
  ].slice(-20);
  return saveStoredFbConfig({ ownerStyleSamples: next });
}

export function clearOwnerStyleSamples(): FbMessengerConfig {
  return saveStoredFbConfig({ ownerStyleSamples: [] });
}

export function getEffectiveFbConfig(): FbMessengerConfig {
  const stored = readStoredFbConfig();
  const envPageTriggers = normalizeSmaxPageTriggers(process.env.SMAX_PAGE_TRIGGERS);
  const storedPageTriggers = normalizeSmaxPageTriggers(stored.smaxPageTriggers);
  const mergedPageTriggers: Record<string, FbSmaxTriggerEntry> = {
    ...envPageTriggers,
    ...storedPageTriggers,
  };
  return {
    pageAccessToken: (
      stored.pageAccessToken ||
      process.env.FB_PAGE_ACCESS_TOKEN ||
      process.env.FACEBOOK_PAGE_ACCESS_TOKEN ||
      ""
    ).trim(),
    verifyToken: (
      stored.verifyToken ||
      process.env.FB_VERIFY_TOKEN ||
      process.env.FACEBOOK_VERIFY_TOKEN ||
      DEFAULT_VERIFY_TOKEN
    ).trim(),
    appSecret: (
      stored.appSecret ||
      process.env.FB_APP_SECRET ||
      process.env.FACEBOOK_APP_SECRET ||
      ""
    ).trim(),
    pageId: stored.pageId || process.env.FB_PAGE_ID || undefined,
    pageName: stored.pageName || undefined,
    smaxTriggerUrl: (
      stored.smaxTriggerUrl ||
      process.env.SMAX_TRIGGER_URL ||
      ""
    ).trim() || undefined,
    smaxTriggerToken: (
      stored.smaxTriggerToken ||
      process.env.SMAX_TRIGGER_TOKEN ||
      ""
    ).trim() || undefined,
    smaxPagePid: (
      stored.smaxPagePid ||
      process.env.SMAX_PAGE_PID ||
      "fb1507082899155497"
    ).trim(),
    smaxPageTriggers:
      Object.keys(mergedPageTriggers).length > 0 ? mergedPageTriggers : undefined,
    personaStyle: normalizePersonaStyle(stored.personaStyle || process.env.FB_PERSONA_STYLE),
    customPersonaPrompt: (stored.customPersonaPrompt || "").trim() || undefined,
    ownerStyleSamples: Array.isArray(stored.ownerStyleSamples)
      ? stored.ownerStyleSamples.filter((s) => s && s.customer && s.reply).slice(-20)
      : [],
    updatedAt: stored.updatedAt,
  };
}

function readState(): PersistedFbState {
  const filePath = getFbStateFilePath();
  try {
    if (!fs.existsSync(filePath)) {
      return { sessions: {}, orderOwners: {}, updatedAt: new Date(0).toISOString() };
    }
    const parsed = JSON.parse(fs.readFileSync(filePath, "utf8"));
    return {
      sessions: parsed?.sessions && typeof parsed.sessions === "object" ? parsed.sessions : {},
      orderOwners:
        parsed?.orderOwners && typeof parsed.orderOwners === "object" ? parsed.orderOwners : {},
      updatedAt: parsed?.updatedAt || new Date().toISOString(),
    };
  } catch {
    return { sessions: {}, orderOwners: {}, updatedAt: new Date(0).toISOString() };
  }
}

function writeState(state: PersistedFbState): void {
  const filePath = getFbStateFilePath();
  try {
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    // Cap persisted sessions to 300 most recent customers and orderOwners to 500 most recent orders
    const entries = Object.entries(state.sessions)
      .sort((a, b) => (b[1].lastMessageAt || 0) - (a[1].lastMessageAt || 0))
      .slice(0, 300);
    const ownerEntries = Object.entries(state.orderOwners || {})
      .sort((a, b) => (b[1].createdAt || 0) - (a[1].createdAt || 0))
      .slice(0, 500);
    const trimmed: PersistedFbState = {
      sessions: Object.fromEntries(entries),
      orderOwners: Object.fromEntries(ownerEntries),
      updatedAt: new Date().toISOString(),
    };
    const tmp = `${filePath}.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2, 8)}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(trimmed, null, 2), "utf8");
    fs.renameSync(tmp, filePath);
  } catch (err: any) {
    console.warn("[FbMessengerState] Failed to persist state:", err?.message || err);
  }
}

export function registerMessengerOrderOwner(params: {
  orderCode: string;
  psid: string;
  customerName?: string;
  pagePid?: string;
}): void {
  const code = params.orderCode.trim().toUpperCase();
  const psid = params.psid.trim();
  if (!code || !psid) return;
  const state = readState();
  state.orderOwners = state.orderOwners || {};
  state.orderOwners[code] = {
    psid,
    name: params.customerName?.trim() || undefined,
    pagePid: params.pagePid?.trim() || undefined,
    createdAt: Date.now(),
  };
  writeState(state);
}

export function findMessengerOwnerForOrder(
  orderCode: string,
  customerNote?: string | null
): FbOrderOwnerRecord | null {
  const code = orderCode.trim().toUpperCase();
  if (!code) return null;
  const state = readState();

  // 1. Direct persistent orderCode -> psid mapping (covers ALL product types)
  const direct = state.orderOwners?.[code];
  if (direct?.psid) {
    return {
      ...direct,
      pagePid: direct.pagePid || state.sessions?.[direct.psid]?.pagePid,
    };
  }

  // 2. Scan existing customer sessions (covers orders created prior to orderOwners, e.g. ORD974968)
  for (const sess of Object.values(state.sessions)) {
    if (
      sess.pendingOrderCode?.toUpperCase() === code ||
      sess.deliveredOrderCodes?.some((c) => c.toUpperCase() === code)
    ) {
      return {
        psid: sess.psid,
        name: sess.name,
        pagePid: sess.pagePid,
        createdAt: sess.lastMessageAt || Date.now(),
      };
    }
  }

  // 3. Fallback: parse PSID embedded in Order.customerNote
  if (customerNote) {
    const m = String(customerNote).match(/PSID:\s*([a-zA-Z0-9_\-]+)/i);
    if (m?.[1]) {
      const parsedPsid = m[1].trim();
      return {
        psid: parsedPsid,
        pagePid: state.sessions?.[parsedPsid]?.pagePid,
        createdAt: Date.now(),
      };
    }
  }

  return null;
}

export function getOrderAutoPushStage(
  psid: string,
  orderCode: string
): FbAutoPushStage | undefined {
  const code = orderCode.trim().toUpperCase();
  const sess = getCustomerSession(psid);
  return sess.autoPushStages?.[code];
}

export function setOrderAutoPushStage(
  psid: string,
  orderCode: string,
  stage: FbAutoPushStage
): void {
  const code = orderCode.trim().toUpperCase();
  const sess = getCustomerSession(psid);
  const nextStages: Record<string, FbAutoPushStage> = {
    ...(sess.autoPushStages || {}),
    [code]: stage,
  };
  const trimmedStages = Object.fromEntries(Object.entries(nextStages).slice(-30));
  const nextDelivered = Array.from(
    new Set([...(sess.deliveredOrderCodes || []), code])
  ).slice(-15);
  upsertCustomerSession(psid, {
    pendingOrderCode:
      sess.pendingOrderCode?.toUpperCase() === code ? undefined : sess.pendingOrderCode,
    lastDeliveredOrderCode: stage === "delivered" ? code : sess.lastDeliveredOrderCode,
    deliveredOrderCodes: nextDelivered,
    autoPushStages: trimmedStages,
  });
}

export function isSupportChatActive(psid: string): boolean {
  const session = getCustomerSession(psid);
  return Boolean(session.supportChatUntil && session.supportChatUntil > Date.now());
}

export function enableSupportChatMode(
  psid: string,
  durationMinutes: number = 20
): FbCustomerSession {
  const until = Date.now() + Math.max(1, durationMinutes) * 60 * 1000;
  return upsertCustomerSession(psid, {
    supportChatUntil: until,
    awaitingInputForSlug: undefined,
    awaitingCheckoutData: undefined,
  });
}

export function disableSupportChatMode(psid: string): FbCustomerSession {
  return upsertCustomerSession(psid, { supportChatUntil: 0 });
}

export function markMessageIdProcessed(mid?: string | null): boolean {
  if (!mid) return false;
  if (seenMessageIds.has(mid)) return true; // already seen (duplicate)
  seenMessageIds.set(mid, Date.now());
  if (seenMessageIds.size > SEEN_MID_CAP) {
    const oldestKey = seenMessageIds.keys().next().value;
    if (oldestKey) seenMessageIds.delete(oldestKey);
  }
  return false;
}

/**
 * Deduplicates identical Smax.ai / bridge retries for the same customer + exact message text within 6 seconds.
 */
export function isDuplicateBridgeCall(psid: string, text: string, windowMs: number = 6000): boolean {
  if (isTestRuntime()) return false;
  const key = `${psid}::${text.trim().toLowerCase()}`;
  const now = Date.now();
  const prev = recentBridgeCalls.get(key);
  if (prev && now - prev < windowMs) {
    return true;
  }
  recentBridgeCalls.set(key, now);
  if (recentBridgeCalls.size > 500) {
    const oldestKey = recentBridgeCalls.keys().next().value;
    if (oldestKey) recentBridgeCalls.delete(oldestKey);
  }
  return false;
}

export function getCustomerSession(psid: string): FbCustomerSession {
  const state = readState();
  return (
    state.sessions[psid] || {
      psid,
      lastMessageAt: 0,
    }
  );
}

export function upsertCustomerSession(
  psid: string,
  patch: Partial<FbCustomerSession>
): FbCustomerSession {
  const state = readState();
  const prev = state.sessions[psid] || { psid, lastMessageAt: Date.now() };
  const next: FbCustomerSession = {
    ...prev,
    ...patch,
    psid,
    lastMessageAt: patch.lastMessageAt ?? Date.now(),
  };
  state.sessions[psid] = next;
  writeState(state);
  return next;
}

export function isAiPausedForCustomer(psid: string): boolean {
  const session = getCustomerSession(psid);
  return Boolean(session.humanPausedUntil && session.humanPausedUntil > Date.now());
}

export function pauseAiForCustomer(psid: string, durationMinutes: number = 30): FbCustomerSession {
  const until = Date.now() + Math.max(1, durationMinutes) * 60 * 1000;
  return upsertCustomerSession(psid, { humanPausedUntil: until });
}

export function resumeAiForCustomer(psid: string): FbCustomerSession {
  return upsertCustomerSession(psid, { humanPausedUntil: 0 });
}

function redactSensitiveTurnText(raw: string): string {
  let out = String(raw || "");
  if (/Bàn giao đơn ORD/i.test(out)) {
    return out.split("\n")[0] + "\n[ĐÃ ẨN NỘI DUNG BÀN GIAO NHẠY CẢM]";
  }
  out = out.replace(/sk-[a-zA-Z0-9_\-]{8,}/g, "sk-[REDACTED]");
  out = out.replace(/\b([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})\s*\|\s*[^\n|]{3,}(\s*\|\s*[^\n]+)?/g, "$1|[REDACTED]");
  return out;
}

export function appendConversationTurn(
  psid: string,
  role: "user" | "model",
  text: string
): void {
  const now = Date.now();
  const state = readState();
  const existing = state.sessions[psid] || { psid, lastMessageAt: now };
  const prev = (existing.history || []).filter((t) => now - t.ts < HISTORY_TTL_MS);
  prev.push({ role, text: redactSensitiveTurnText(text).slice(0, 500), ts: now });
  state.sessions[psid] = {
    ...existing,
    psid,
    lastMessageAt: now,
    messageCount:
      role === "user" ? (existing.messageCount || 0) + 1 : existing.messageCount || 0,
    history: prev.slice(-HISTORY_LIMIT),
  };
  writeState(state);
}

export function getConversationHistory(psid: string): FbChatTurn[] {
  const now = Date.now();
  const session = getCustomerSession(psid);
  return (session.history || []).filter((t) => now - t.ts < HISTORY_TTL_MS);
}

export function getFbMessengerStats(): {
  totalSessions: number;
  activeHandoverCount: number;
  recentCustomers: FbCustomerSession[];
} {
  const state = readState();
  const all = Object.values(state.sessions).sort(
    (a, b) => (b.lastMessageAt || 0) - (a.lastMessageAt || 0)
  );
  const now = Date.now();
  const activeHandoverCount = all.filter(
    (s) => s.humanPausedUntil && s.humanPausedUntil > now
  ).length;
  return {
    totalSessions: all.length,
    activeHandoverCount,
    recentCustomers: all.slice(0, 5),
  };
}

export function clearFbTestFiles(): void {
  seenMessageIds.clear();
  recentBridgeCalls.clear();
  for (const p of [getFbConfigFilePath(), getFbStateFilePath()]) {
    if (p.endsWith(".test.json") && fs.existsSync(p)) {
      try {
        fs.unlinkSync(p);
      } catch {}
    }
  }
}
