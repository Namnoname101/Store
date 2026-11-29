import { CategoryType, ClarifyQuestion } from "./prompt-master-constants";

export interface CachedClarifyPayload {
  detectedCategory: CategoryType;
  isSufficient: boolean;
  reason?: string;
  questions: ClarifyQuestion[];
}

interface CacheEntry {
  value: CachedClarifyPayload;
  expiresAt: number;
}

const TTL_MS = 15 * 60 * 1000;
const MAX_ENTRIES = 200;
const clarifyCache = new Map<string, CacheEntry>();

export function buildClarifyCacheKey(prompt: string, category: CategoryType): string {
  const normalizedPrompt = prompt.toLowerCase().replace(/\s+/g, " ").trim();
  return `${category}::${normalizedPrompt}`;
}

export function getCachedClarify(
  prompt: string,
  category: CategoryType
): CachedClarifyPayload | null {
  const key = buildClarifyCacheKey(prompt, category);
  const entry = clarifyCache.get(key);
  if (!entry) return null;

  if (entry.expiresAt <= Date.now()) {
    clarifyCache.delete(key);
    return null;
  }

  // Refresh insertion order for lightweight LRU eviction
  clarifyCache.delete(key);
  clarifyCache.set(key, entry);
  return entry.value;
}

export function setCachedClarify(
  prompt: string,
  category: CategoryType,
  value: CachedClarifyPayload
): void {
  const key = buildClarifyCacheKey(prompt, category);
  if (clarifyCache.has(key)) {
    clarifyCache.delete(key);
  } else if (clarifyCache.size >= MAX_ENTRIES) {
    const oldestKey = clarifyCache.keys().next().value;
    if (oldestKey) clarifyCache.delete(oldestKey);
  }
  clarifyCache.set(key, {
    value,
    expiresAt: Date.now() + TTL_MS,
  });
}

export function resetClarifyCache(): void {
  clarifyCache.clear();
}
