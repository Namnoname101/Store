import fs from "fs";
import path from "path";

export interface AutoPilotState {
  lastDigestDate: string | null;
  dismissedKeys: string[];
  updatedAt: string;
}

const DEFAULT_STATE: AutoPilotState = {
  lastDigestDate: null,
  dismissedKeys: [],
  updatedAt: new Date(0).toISOString(),
};

function resolveStateFilePath(): string {
  if (process.env.AUTOPILOT_STATE_PATH) {
    return process.env.AUTOPILOT_STATE_PATH;
  }
  if (
    process.env.NODE_ENV === "test" ||
    process.env.VITEST ||
    process.env.JEST_WORKER_ID !== undefined
  ) {
    return path.join(process.cwd(), "prisma", "autopilot-state.test.json");
  }
  if (fs.existsSync("/data")) {
    return "/data/autopilot-state.json";
  }
  return path.join(process.cwd(), "prisma", "autopilot-state.json");
}

export function getVietnamDateKey(date: Date = new Date()): string {
  const vnTime = new Date(date.getTime() + 7 * 60 * 60 * 1000);
  return vnTime.toISOString().slice(0, 10);
}

export function getVietnamHour(date: Date = new Date()): number {
  const vnTime = new Date(date.getTime() + 7 * 60 * 60 * 1000);
  return vnTime.getUTCHours();
}

export function makeSupplierSkuKey(supplierCode: string, supplierProductCode: string): string {
  return `${String(supplierCode || "").trim().toUpperCase()}:${String(supplierProductCode || "").trim()}`;
}

export function readAutoPilotState(): AutoPilotState {
  const filePath = resolveStateFilePath();
  try {
    if (!fs.existsSync(filePath)) {
      return { ...DEFAULT_STATE, dismissedKeys: [] };
    }
    const raw = fs.readFileSync(filePath, "utf8");
    const parsed = JSON.parse(raw);
    return {
      lastDigestDate: typeof parsed?.lastDigestDate === "string" ? parsed.lastDigestDate : null,
      dismissedKeys: Array.isArray(parsed?.dismissedKeys)
        ? parsed.dismissedKeys.map((k: any) => String(k).trim()).filter(Boolean)
        : [],
      updatedAt: typeof parsed?.updatedAt === "string" ? parsed.updatedAt : new Date().toISOString(),
    };
  } catch {
    return { ...DEFAULT_STATE, dismissedKeys: [] };
  }
}

export function writeAutoPilotState(state: AutoPilotState): void {
  const filePath = resolveStateFilePath();
  try {
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    const next: AutoPilotState = {
      lastDigestDate: state.lastDigestDate || null,
      dismissedKeys: Array.from(new Set(state.dismissedKeys || [])).slice(-500),
      updatedAt: new Date().toISOString(),
    };
    const tmpPath = `${filePath}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(next, null, 2), "utf8");
    fs.renameSync(tmpPath, filePath);
  } catch (err: any) {
    console.warn("[AutoPilotState] Failed to persist state:", err?.message || err);
  }
}

export function isSupplierSkuDismissed(supplierCode: string, supplierProductCode: string): boolean {
  const key = makeSupplierSkuKey(supplierCode, supplierProductCode);
  const state = readAutoPilotState();
  return state.dismissedKeys.includes(key);
}

export function dismissSupplierSkus(
  items: Array<{ supplierCode: string; supplierProductCode: string }>
): { added: number; totalDismissed: number } {
  const state = readAutoPilotState();
  const set = new Set(state.dismissedKeys);
  const before = set.size;
  for (const item of items) {
    if (!item.supplierCode || !item.supplierProductCode) continue;
    set.add(makeSupplierSkuKey(item.supplierCode, item.supplierProductCode));
  }
  state.dismissedKeys = Array.from(set);
  writeAutoPilotState(state);
  return { added: set.size - before, totalDismissed: set.size };
}

export function markDailyDigestSent(dateKey?: string): void {
  const state = readAutoPilotState();
  state.lastDigestDate = dateKey || getVietnamDateKey();
  writeAutoPilotState(state);
}

export function clearAutoPilotTestState(): void {
  const filePath = resolveStateFilePath();
  if (filePath.endsWith(".test.json") && fs.existsSync(filePath)) {
    try {
      fs.unlinkSync(filePath);
    } catch {}
  }
}

/**
 * Filters out high-risk / high-dispute supplier items from automatic daily Telegram recommendations:
 * - High-ticket KBH / no-warranty items (>= 400k VND)
 * - Manual-DNS / contact-admin / card-verification traps
 * - Trial/offer raw accounts requiring buyer VPN + international credit card
 */
export function isRiskyAutoDigestProduct(
  rawName: string,
  costVnd: number,
  rawDescription?: string
): boolean {
  const lower = String(rawName || "").toLowerCase();
  const combinedLower = `${rawName || ""}\n${rawDescription || ""}`.toLowerCase();
  const isNoWarranty = /\bkbh\b|không\s*bảo\s*hành|ko\s*bảo\s*hành|no\s*warranty/i.test(lower);
  if (isNoWarranty && costVnd >= 400000) return true;
  if (/\bdns\b|nhắn\s*(?:với\s*|tin\s*)?admin|ib\s*admin|cần\s*add\s*thẻ|tự\s*add\s*thẻ|offer\s*-?50%/i.test(combinedLower)) {
    return true;
  }
  if (/\btrial\b/i.test(lower) && /\b(chatgpt|gpt|free|plan\s*free)\b/i.test(lower)) return true;
  return false;
}
