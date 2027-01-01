/**
 * Live Public Social Metrics Scanner (Stale-While-Revalidate + Non-Blocking)
 *
 * Fetches real, current public metrics (views, likes, saves, shares, subscribers)
 * directly from supported public links (TikTok Video/Photo, YouTube, Telegram)
 * without ever stalling API responses when upstream scrapers take 3–16 seconds.
 */

export type SocialMetricSource =
  | "TIKTOK_LIVE"
  | "YOUTUBE_LIVE"
  | "TELEGRAM_LIVE";

export interface LiveSocialMetricResult {
  count: number;
  source: SocialMetricSource;
  sourceLabel: string;
}

type MetricKind = "view" | "like" | "save" | "share" | "member";

interface CacheEntry {
  expiresAt: number;
  value: LiveSocialMetricResult | null;
}

const MAX_METRIC_CACHE_ENTRIES = 500;
const METRIC_CACHE = new Map<string, CacheEntry>();
function setMetricCache(key: string, entry: CacheEntry) {
  if (METRIC_CACHE.size >= MAX_METRIC_CACHE_ENTRIES) {
    const now = Date.now();
    for (const [k, v] of METRIC_CACHE) {
      if (v.expiresAt <= now) METRIC_CACHE.delete(k);
    }
    while (METRIC_CACHE.size >= MAX_METRIC_CACHE_ENTRIES) {
      const oldest = METRIC_CACHE.keys().next().value;
      if (!oldest) break;
      METRIC_CACHE.delete(oldest);
    }
  }
  METRIC_CACHE.set(key, entry);
}
const IN_FLIGHT = new Map<string, Promise<LiveSocialMetricResult | null>>();
const CACHE_TTL_MS = 10000; // Re-probe each active link in background at most every 10s
const FETCH_TIMEOUT_MS = 22000; // High ceiling so slow providers (e.g. TikWM 16s) complete reliably

export function clearSocialMetricsCache(): void {
  METRIC_CACHE.clear();
  IN_FLIGHT.clear();
}

export function detectSocialMetricKind(
  productTitle = "",
  productSlug = ""
): MetricKind | null {
  const text = `${productTitle} ${productSlug}`.toLowerCase();

  // Skip metrics that don't correspond cleanly to single-post/channel counters
  if (
    text.includes("livestream") ||
    text.includes("mắt xem live") ||
    text.includes("mắt live") ||
    text.includes("pk battle") ||
    text.includes("bình luận") ||
    text.includes("comment") ||
    text.includes("bot start") ||
    text.includes("story") ||
    text.includes("reaction") ||
    text.includes("cảm xúc")
  ) {
    return null;
  }

  if (text.includes("lưu") || text.includes("yêu thích") || text.includes("save")) {
    return "save";
  }
  if (text.includes("chia sẻ") || text.includes("share")) {
    return "share";
  }
  if (text.includes("view") || text.includes("lượt xem")) {
    return "view";
  }
  if (text.includes("tim") || text.includes("like")) {
    return "like";
  }
  if (text.includes("member") || text.includes("thành viên")) {
    return "member";
  }
  return null;
}

function extractYouTubeVideoId(rawUrl: string): string | null {
  try {
    const u = new URL(rawUrl.trim());
    const host = u.hostname.toLowerCase();
    if (!host.includes("youtube.com") && !host.includes("youtu.be")) {
      return null;
    }
    if (host.includes("youtu.be")) {
      return u.pathname.split("/").filter(Boolean)[0] || null;
    }
    const vParam = u.searchParams.get("v");
    if (vParam) return vParam;
    const parts = u.pathname.split("/").filter(Boolean);
    if ((parts[0] === "shorts" || parts[0] === "live") && parts[1]) {
      return parts[1];
    }
    return null;
  } catch {
    return null;
  }
}

async function fetchTikTokPostMetric(
  targetLink: string,
  kind: MetricKind
): Promise<LiveSocialMetricResult | null> {
  if (kind !== "view" && kind !== "like" && kind !== "save" && kind !== "share") {
    return null;
  }

  const lower = targetLink.toLowerCase();
  const isPostOrShortLink =
    lower.includes("/video/") ||
    lower.includes("/photo/") ||
    lower.includes("vt.tiktok.com") ||
    lower.includes("vm.tiktok.com");

  if (!isPostOrShortLink) {
    return null;
  }

  const res = await fetch(
    `https://www.tikwm.com/api/?url=${encodeURIComponent(targetLink.trim())}`,
    {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36",
      },
      cache: "no-store",
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    }
  );

  if (!res.ok) return null;
  const json = await res.json();
  if (json?.code !== 0 || !json?.data) return null;

  const stats = json.data;
  let rawCount: unknown;
  if (kind === "view") rawCount = stats.play_count;
  else if (kind === "like") rawCount = stats.digg_count;
  else if (kind === "save") rawCount = stats.collect_count;
  else if (kind === "share") rawCount = stats.share_count;

  const num = Number(rawCount);
  if (!Number.isFinite(num) || num < 0) return null;

  return {
    count: Math.floor(num),
    source: "TIKTOK_LIVE",
    sourceLabel: "Đo trực tiếp từ TikTok",
  };
}

async function fetchYouTubeMetric(
  targetLink: string,
  kind: MetricKind
): Promise<LiveSocialMetricResult | null> {
  if (kind !== "view" && kind !== "like") return null;
  const videoId = extractYouTubeVideoId(targetLink);
  if (!videoId) return null;

  const res = await fetch(
    `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`,
    {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36",
        "Accept-Language": "en-US,en;q=0.9",
      },
      cache: "no-store",
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    }
  );

  if (!res.ok) return null;
  const html = await res.text();

  if (kind === "view") {
    const match = html.match(/"viewCount"\s*:\s*"(\d+)"/);
    if (!match) return null;
    const count = Number(match[1]);
    if (!Number.isFinite(count) || count < 0) return null;
    return {
      count,
      source: "YOUTUBE_LIVE",
      sourceLabel: "Đo trực tiếp từ YouTube",
    };
  }

  const likeMatch = html.match(/"likeCount"\s*:\s*(\d+)/);
  if (!likeMatch) return null;
  const count = Number(likeMatch[1]);
  if (!Number.isFinite(count) || count < 0) return null;
  return {
    count,
    source: "YOUTUBE_LIVE",
    sourceLabel: "Đo trực tiếp từ YouTube",
  };
}

async function fetchTelegramMetric(
  targetLink: string,
  kind: MetricKind
): Promise<LiveSocialMetricResult | null> {
  let u: URL;
  try {
    u = new URL(targetLink.trim());
  } catch {
    return null;
  }

  if (!u.hostname.toLowerCase().endsWith("t.me")) return null;
  const segments = u.pathname.split("/").filter(Boolean);
  if (segments.length === 0) return null;

  // Post view URL: t.me/<channel>/<postId>
  if (kind === "view" && segments.length >= 2 && /^\d+$/.test(segments[1])) {
    const res = await fetch(
      `https://t.me/${encodeURIComponent(segments[0])}/${encodeURIComponent(segments[1])}?embed=1`,
      {
        headers: { "User-Agent": "Mozilla/5.0" },
        cache: "no-store",
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      }
    );
    if (!res.ok) return null;
    const html = await res.text();
    const match = html.match(/tgme_widget_message_views">([^<]+)</);
    if (!match) return null;
    const raw = match[1].trim();
    if (/[kmKM]/i.test(raw)) return null;
    const digits = raw.replace(/\s+/g, "");
    if (!/^\d+$/.test(digits)) return null;
    return {
      count: Number(digits),
      source: "TELEGRAM_LIVE",
      sourceLabel: "Đo trực tiếp từ Telegram",
    };
  }

  // Channel subscriber URL: t.me/<channel>
  if (kind === "member" && segments.length === 1) {
    const res = await fetch(`https://t.me/${encodeURIComponent(segments[0])}`, {
      headers: { "User-Agent": "Mozilla/5.0" },
      cache: "no-store",
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
    if (!res.ok) return null;
    const html = await res.text();
    const match = html.match(/tgme_page_extra">([\d\s]+)\s+subscribers?</i);
    if (!match) return null;
    const digits = match[1].replace(/\s+/g, "");
    if (!/^\d+$/.test(digits)) return null;
    return {
      count: Number(digits),
      source: "TELEGRAM_LIVE",
      sourceLabel: "Đo trực tiếp từ Telegram",
    };
  }

  return null;
}

function triggerBackgroundProbe(
  cacheKey: string,
  cleanLink: string,
  kind: MetricKind,
  onResolved?: (result: LiveSocialMetricResult) => void | Promise<void>
): Promise<LiveSocialMetricResult | null> {
  const existing = IN_FLIGHT.get(cacheKey);
  if (existing) {
    return existing;
  }

  const task = (async (): Promise<LiveSocialMetricResult | null> => {
    try {
      const lower = cleanLink.toLowerCase();
      let result: LiveSocialMetricResult | null = null;

      if (lower.includes("tiktok.com")) {
        result = await fetchTikTokPostMetric(cleanLink, kind);
      } else if (lower.includes("youtube.com") || lower.includes("youtu.be")) {
        result = await fetchYouTubeMetric(cleanLink, kind);
      } else if (lower.includes("t.me/")) {
        result = await fetchTelegramMetric(cleanLink, kind);
      }

      if (result) {
        setMetricCache(cacheKey, {
          expiresAt: Date.now() + CACHE_TTL_MS,
          value: result,
        });
        if (onResolved) {
          await Promise.resolve(onResolved(result)).catch(() => {});
        }
      } else {
        // Keep last valid count if transient null, just bump expiry slightly
        const prev = METRIC_CACHE.get(cacheKey)?.value ?? null;
        setMetricCache(cacheKey, {
          expiresAt: Date.now() + 4000,
          value: prev,
        });
      }
      return result;
    } catch {
      const prev = METRIC_CACHE.get(cacheKey)?.value ?? null;
      setMetricCache(cacheKey, {
        expiresAt: Date.now() + 4000,
        value: prev,
      });
      return prev;
    } finally {
      IN_FLIGHT.delete(cacheKey);
    }
  })();

  IN_FLIGHT.set(cacheKey, task);
  return task;
}

/**
 * Stale-while-revalidate fetcher:
 * - Returns cached/stale metric immediately (0ms) and refreshes in background if stale.
 * - On cold miss, waits up to `maxWaitMs` (default 550ms) so fast platforms (YouTube/Telegram)
 *   return synchronously while slow platforms (TikWM 3–16s) keep running cleanly in background
 *   and fire `onResolved` as soon as ready.
 */
export async function fetchLiveSocialMetric(params: {
  targetLink?: string | null;
  productTitle?: string | null;
  productSlug?: string | null;
  maxWaitMs?: number;
  onResolved?: (result: LiveSocialMetricResult) => void | Promise<void>;
}): Promise<LiveSocialMetricResult | null> {
  const {
    targetLink,
    productTitle = "",
    productSlug = "",
    maxWaitMs = 550,
    onResolved,
  } = params;
  if (!targetLink || !/^https?:\/\//i.test(targetLink.trim())) {
    return null;
  }

  // Never perform external network scraping inside unit tests
  if (process.env.VITEST === "true" || process.env.NODE_ENV === "test") {
    return null;
  }

  const kind = detectSocialMetricKind(productTitle || "", productSlug || "");
  if (!kind) return null;

  const cleanLink = targetLink.trim();
  const cacheKey = `${kind}:${cleanLink}`;
  const now = Date.now();
  const cached = METRIC_CACHE.get(cacheKey);

  // Fresh hit
  if (cached && cached.expiresAt > now) {
    return cached.value;
  }

  // Kick off / reuse background probe (does NOT abort at maxWaitMs)
  const bgPromise = triggerBackgroundProbe(cacheKey, cleanLink, kind, onResolved);

  // Stale hit -> return stale value immediately while background refresh runs
  if (cached && cached.value !== null) {
    return cached.value;
  }

  if (maxWaitMs <= 0) {
    return null;
  }

  // Cold miss -> wait up to maxWaitMs without cancelling bgPromise
  return await Promise.race([
    bgPromise,
    new Promise<null>((resolve) => setTimeout(() => resolve(null), maxWaitMs)),
  ]);
}
