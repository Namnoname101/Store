import {
  normalizeLocketUsername,
  parseLocketPublicProfileHtml,
  type LocketVerifiedProfile,
} from "@/lib/locket-username";

export interface LocketLiveVerifyResult {
  ok: boolean;
  exists: boolean;
  statusCode: number;
  username?: string;
  profile?: LocketVerifiedProfile;
  error?: string;
}

const profileCache = new Map<
  string,
  { timestamp: number; exists: boolean; profile?: LocketVerifiedProfile }
>();
const MAX_PROFILE_CACHE_ENTRIES = 500;
const CACHE_TTL_MS = 60 * 1000;
function setProfileCache(key: string, entry: { timestamp: number; exists: boolean; profile?: LocketVerifiedProfile }) {
  if (profileCache.size >= MAX_PROFILE_CACHE_ENTRIES) {
    const now = Date.now();
    for (const [k, v] of profileCache) {
      if (now - v.timestamp >= CACHE_TTL_MS) profileCache.delete(k);
    }
    while (profileCache.size >= MAX_PROFILE_CACHE_ENTRIES) {
      const oldest = profileCache.keys().next().value;
      if (!oldest) break;
      profileCache.delete(oldest);
    }
  }
  profileCache.set(key, entry);
}

export function clearLocketVerifyCache(): void {
  profileCache.clear();
}

/**
 * Shared server-side verifier for Locket public profiles (https://locket.cam/<username>).
 * Used identically by both the website API (/api/locket/verify-username) and Facebook Messenger checkout.
 */
export async function verifyLocketUsernameLive(
  rawUsername: string
): Promise<LocketLiveVerifyResult> {
  const normalized = normalizeLocketUsername(rawUsername);
  if (!normalized.valid) {
    return {
      ok: false,
      exists: false,
      statusCode: 400,
      error: normalized.error || "Username Locket không hợp lệ.",
    };
  }

  const username = normalized.username;
  const cacheKey = username.toLowerCase();
  const now = Date.now();
  const cached = profileCache.get(cacheKey);
  if (cached && now - cached.timestamp < CACHE_TTL_MS) {
    if (!cached.exists) {
      return {
        ok: true,
        exists: false,
        statusCode: 200,
        username,
        error: `Không tìm thấy tài khoản Locket @${username}. Vui lòng kiểm tra lại đúng username trong ứng dụng Locket.`,
      };
    }
    return {
      ok: true,
      exists: true,
      statusCode: 200,
      username,
      profile: cached.profile,
    };
  }

  try {
    const res = await fetch(`https://locket.cam/${encodeURIComponent(username)}`, {
      method: "GET",
      headers: {
        "User-Agent":
          "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      },
      redirect: "follow",
      signal: AbortSignal.timeout(8000),
    });

    if (res.status === 404) {
      setProfileCache(cacheKey, { timestamp: now, exists: false });
      return {
        ok: true,
        exists: false,
        statusCode: 200,
        username,
        error: `Không tìm thấy tài khoản Locket @${username}. Vui lòng kiểm tra lại đúng username trong ứng dụng Locket.`,
      };
    }

    if (!res.ok) {
      return {
        ok: false,
        exists: false,
        statusCode: 502,
        username,
        error: `Không thể kết nối máy chủ Locket lúc này (HTTP ${res.status}). Vui lòng thử lại sau ít giây.`,
      };
    }

    const html = await res.text();
    if (
      /<title>\s*Page Not Found\s*<\/title>/i.test(html) ||
      html.includes("Please check the URL for mistakes and try again.")
    ) {
      setProfileCache(cacheKey, { timestamp: now, exists: false });
      return {
        ok: true,
        exists: false,
        statusCode: 200,
        username,
        error: `Không tìm thấy tài khoản Locket @${username}. Vui lòng kiểm tra lại đúng username trong ứng dụng Locket.`,
      };
    }

    const profile = parseLocketPublicProfileHtml(html, username);
    setProfileCache(cacheKey, { timestamp: now, exists: true, profile });

    return {
      ok: true,
      exists: true,
      statusCode: 200,
      username,
      profile,
    };
  } catch (err: any) {
    console.error("[LocketVerifyService] Error:", err?.message || err);
    return {
      ok: false,
      exists: false,
      statusCode: 504,
      username,
      error: "Hết thời gian kết nối khi kiểm tra tài khoản Locket. Vui lòng thử lại.",
    };
  }
}
