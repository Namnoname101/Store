/**
 * Lightweight, in-memory sliding-window rate limiter for Next.js API routes.
 * Designed for serverless/single-instance containers (e.g. Fly.io).
 */

interface RateLimitRecord {
  timestamps: number[];
  maxWindowMs: number;
}

interface RateLimitConfig {
  limit: number;
  windowMs: number;
}

const cache = new Map<string, RateLimitRecord>();
const MAX_CACHE_ENTRIES = 10_000;

// Cleanup stale entries every 5 minutes
const CLEANUP_INTERVAL_MS = 5 * 60 * 1000;
let lastCleanup = Date.now();

function performCleanup() {
  const now = Date.now();
  if (now - lastCleanup < CLEANUP_INTERVAL_MS && cache.size < MAX_CACHE_ENTRIES) {
    return;
  }
  lastCleanup = now;

  for (const [key, record] of cache.entries()) {
    const ttl = Math.max(record.maxWindowMs || 60_000, 60_000);
    const validTimestamps = record.timestamps.filter((ts) => now - ts < ttl);
    if (validTimestamps.length === 0) {
      cache.delete(key);
    } else {
      record.timestamps = validTimestamps;
    }
  }

  // Hard cap to prevent memory exhaustion on 512MB containers
  if (cache.size >= MAX_CACHE_ENTRIES) {
    const overflow = cache.size - Math.floor(MAX_CACHE_ENTRIES * 0.8);
    let removed = 0;
    for (const key of cache.keys()) {
      cache.delete(key);
      removed += 1;
      if (removed >= overflow) break;
    }
  }
}

export interface RateLimitResult {
  success: boolean;
  limit: number;
  remaining: number;
  reset: number; // Unix timestamp in seconds
}

/**
 * Checks and records a request against the rate limit.
 */
export function checkRateLimit(key: string, config: RateLimitConfig): RateLimitResult {
  if (process.env.DISABLE_RATE_LIMIT === "true") {
    return {
      success: true,
      limit: config.limit,
      remaining: config.limit,
      reset: Math.floor((Date.now() + config.windowMs) / 1000),
    };
  }

  performCleanup();

  const now = Date.now();
  const windowStart = now - config.windowMs;

  const existing = cache.get(key);
  const record: RateLimitRecord = existing || {
    timestamps: [],
    maxWindowMs: config.windowMs,
  };
  record.maxWindowMs = Math.max(record.maxWindowMs, config.windowMs);

  const recentTimestamps = record.timestamps.filter((ts) => ts > windowStart);

  const resetTimeSeconds = Math.ceil(
    (recentTimestamps[0] ? recentTimestamps[0] + config.windowMs : now + config.windowMs) / 1000
  );

  if (recentTimestamps.length >= config.limit) {
    record.timestamps = recentTimestamps;
    cache.set(key, record);
    return {
      success: false,
      limit: config.limit,
      remaining: 0,
      reset: resetTimeSeconds,
    };
  }

  recentTimestamps.push(now);
  record.timestamps = recentTimestamps;
  cache.set(key, record);

  return {
    success: true,
    limit: config.limit,
    remaining: config.limit - recentTimestamps.length,
    reset: resetTimeSeconds,
  };
}

/**
 * Clears the in-memory rate limit store (used in test suites).
 */
export function resetRateLimitStore(): void {
  cache.clear();
}

/**
 * Extracts client IP safely.
 * On Fly.io, Fly-Client-IP is authoritative and cannot be spoofed by clients.
 * Otherwise uses the rightmost X-Forwarded-For hop (appended by the trusted reverse proxy).
 */
export function getClientIp(req: Request): string {
  const flyClientIp = req.headers.get("fly-client-ip");
  if (flyClientIp && flyClientIp.trim()) {
    return flyClientIp.trim();
  }
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    const parts = forwarded
      .split(",")
      .map((p) => p.trim())
      .filter(Boolean);
    if (parts.length > 0) {
      return parts[parts.length - 1];
    }
  }
  const realIp = req.headers.get("x-real-ip");
  if (realIp && realIp.trim()) return realIp.trim();
  return "127.0.0.1";
}
