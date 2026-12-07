import fs from "fs";
import path from "path";

export interface FbMessengerConfig {
  pageAccessToken: string;
  verifyToken: string;
  appSecret: string;
  pageId?: string;
  pageName?: string;
  updatedAt?: string;
}

export interface FbChatTurn {
  role: "user" | "model";
  text: string;
  ts: number;
}

export interface FbCustomerSession {
  psid: string;
  name?: string;
  lastMessageAt: number;
  humanPausedUntil?: number;
  lastEscalatedAt?: number;
  lastProductSlug?: string;
}

interface PersistedFbState {
  sessions: Record<string, FbCustomerSession>;
  updatedAt: string;
}

const DEFAULT_VERIFY_TOKEN = "daitruongstore_fb_verify_2026";
const HISTORY_LIMIT = 6;
const HISTORY_TTL_MS = 2 * 60 * 60 * 1000;
const SEEN_MID_CAP = 1000;

// In-memory fast caches (dedup + short conversational turns)
const seenMessageIds = new Map<string, number>();
const conversationMemory = new Map<string, FbChatTurn[]>();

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

export function saveStoredFbConfig(patch: Partial<FbMessengerConfig>): FbMessengerConfig {
  const current = readStoredFbConfig();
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
    updatedAt: new Date().toISOString(),
  };

  const filePath = getFbConfigFilePath();
  try {
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    const tmp = `${filePath}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(next, null, 2), "utf8");
    fs.renameSync(tmp, filePath);
  } catch (err: any) {
    console.warn("[FbMessengerState] Failed to persist config:", err?.message || err);
  }

  return getEffectiveFbConfig();
}

export function getEffectiveFbConfig(): FbMessengerConfig {
  const stored = readStoredFbConfig();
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
    updatedAt: stored.updatedAt,
  };
}

function readState(): PersistedFbState {
  const filePath = getFbStateFilePath();
  try {
    if (!fs.existsSync(filePath)) {
      return { sessions: {}, updatedAt: new Date(0).toISOString() };
    }
    const parsed = JSON.parse(fs.readFileSync(filePath, "utf8"));
    return {
      sessions: parsed?.sessions && typeof parsed.sessions === "object" ? parsed.sessions : {},
      updatedAt: parsed?.updatedAt || new Date().toISOString(),
    };
  } catch {
    return { sessions: {}, updatedAt: new Date(0).toISOString() };
  }
}

function writeState(state: PersistedFbState): void {
  const filePath = getFbStateFilePath();
  try {
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    // Cap persisted sessions to 300 most recent customers
    const entries = Object.entries(state.sessions)
      .sort((a, b) => (b[1].lastMessageAt || 0) - (a[1].lastMessageAt || 0))
      .slice(0, 300);
    const trimmed: PersistedFbState = {
      sessions: Object.fromEntries(entries),
      updatedAt: new Date().toISOString(),
    };
    const tmp = `${filePath}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(trimmed, null, 2), "utf8");
    fs.renameSync(tmp, filePath);
  } catch (err: any) {
    console.warn("[FbMessengerState] Failed to persist state:", err?.message || err);
  }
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

export function appendConversationTurn(
  psid: string,
  role: "user" | "model",
  text: string
): void {
  const now = Date.now();
  const prev = (conversationMemory.get(psid) || []).filter((t) => now - t.ts < HISTORY_TTL_MS);
  prev.push({ role, text: text.slice(0, 600), ts: now });
  conversationMemory.set(psid, prev.slice(-HISTORY_LIMIT));
}

export function getConversationHistory(psid: string): FbChatTurn[] {
  const now = Date.now();
  return (conversationMemory.get(psid) || []).filter((t) => now - t.ts < HISTORY_TTL_MS);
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
  conversationMemory.clear();
  for (const p of [getFbConfigFilePath(), getFbStateFilePath()]) {
    if (p.endsWith(".test.json") && fs.existsSync(p)) {
      try {
        fs.unlinkSync(p);
      } catch {}
    }
  }
}
