export const LOCKET_USERNAME_MARKER = "LOCKET_USERNAME";

export interface LocketVerifiedProfile {
  username: string;
  displayName: string | null;
  avatarUrl: string | null;
  initials: string | null;
  uid: string | null;
  profileUrl: string;
}

export interface LocketVerifyClientResult {
  ok: boolean;
  profile?: LocketVerifiedProfile;
  error?: string;
}

/**
 * Client-side helper to verify a Locket username against /api/locket/verify-username.
 */
export async function verifyLocketUsernameClient(
  rawUsername: string
): Promise<LocketVerifyClientResult> {
  const parsed = normalizeLocketUsername(rawUsername);
  if (!parsed.valid) {
    return {
      ok: false,
      error: parsed.error || "Vui lòng nhập Username Locket hợp lệ.",
    };
  }

  try {
    const res = await fetch("/api/locket/verify-username", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: parsed.username }),
    });

    const data = await res.json().catch(() => null);

    if (!res.ok || !data?.ok) {
      return {
        ok: false,
        error:
          data?.error ||
          "Không thể kiểm tra tài khoản Locket lúc này. Vui lòng thử lại.",
      };
    }

    if (!data.exists || !data.profile) {
      return {
        ok: false,
        error:
          data.error ||
          `Không tìm thấy tài khoản Locket @${parsed.username}. Vui lòng kiểm tra lại.`,
      };
    }

    return { ok: true, profile: data.profile };
  } catch {
    return {
      ok: false,
      error: "Lỗi mạng khi kiểm tra tài khoản Locket. Vui lòng thử lại.",
    };
  }
}

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
}

/**
 * Extracts public profile avatar, initials, display name, and UID
 * from a 200 OK https://locket.cam/<username> HTML response.
 */
export function parseLocketPublicProfileHtml(
  html: string,
  username: string
): LocketVerifiedProfile {
  const imgMatch = html.match(
    /<img[^>]*class=["'][^"']*profile-pic-img[^"']*["'][^>]*src=["']([^"']+)["']/i
  );
  const imgReverseMatch = !imgMatch
    ? html.match(
        /<img[^>]*src=["']([^"']+)["'][^>]*class=["'][^"']*profile-pic-img[^"']*["']/i
      )
    : null;
  const rawAvatar = imgMatch?.[1] || imgReverseMatch?.[1] || null;
  const avatarUrl = rawAvatar ? decodeHtmlEntities(rawAvatar.trim()) : null;

  const initMatch = html.match(
    /class=["'][^"']*profile-pic-initials[^"']*["'][^>]*>([^<]+)</i
  );
  const initials = initMatch?.[1]
    ? decodeHtmlEntities(initMatch[1].trim())
    : null;

  const titleMatch = html.match(
    /<h2[^>]*class=["'][^"']*title[^"']*["'][^>]*>([^<]+)<\/h2>/i
  );
  const rawTitle = titleMatch?.[1]
    ? decodeHtmlEntities(titleMatch[1].trim())
    : null;

  let displayName: string | null = null;
  if (
    rawTitle &&
    !/^add\s+me\s+on\s+locket$/i.test(rawTitle) &&
    !/^404$/i.test(rawTitle) &&
    !/^page\s+not\s+found$/i.test(rawTitle)
  ) {
    // Strip "Add <Name> on Locket" wrapper if present
    const stripped = rawTitle
      .replace(/^add\s+/i, "")
      .replace(/\s+on\s+locket$/i, "")
      .trim();
    displayName = stripped || rawTitle;
  }

  let uid: string | null = null;
  const uidFromAvatar = avatarUrl?.match(/users(?:%2F|\/)([A-Za-z0-9_-]{16,40})(?:%2F|\/)/i);
  if (uidFromAvatar?.[1]) {
    uid = uidFromAvatar[1];
  } else {
    const uidFromInvite = html.match(/invites(?:%2F|\/)([A-Za-z0-9]{20,28})/i);
    if (uidFromInvite?.[1]) {
      uid = uidFromInvite[1];
    }
  }

  return {
    username,
    displayName,
    avatarUrl,
    initials,
    uid,
    profileUrl: `https://locket.cam/${encodeURIComponent(username)}`,
  };
}

/**
 * Returns true if a product is a Locket Gold iOS DNS package
 * that requires the customer's Locket username to activate.
 */
export function isLocketDnsProduct(params: {
  slug?: string | null;
  title?: string | null;
}): boolean {
  const slugLower = (params.slug || "").toLowerCase();
  const titleLower = (params.title || "").toLowerCase();
  return slugLower.includes("locket") || titleLower.includes("locket");
}

/**
 * Normalizes and validates a Locket username (strips leading @ and whitespace).
 */
export function normalizeLocketUsername(raw?: string | null): {
  valid: boolean;
  username: string;
  error?: string;
} {
  if (!raw || typeof raw !== "string") {
    return {
      valid: false,
      username: "",
      error: "Vui lòng nhập Username Locket cần kích hoạt.",
    };
  }

  let cleaned = raw.trim();
  // Support pasting locket.cam/username links
  const urlMatch = cleaned.match(/locket\.cam\/@?([a-zA-Z0-9._-]+)/i);
  if (urlMatch && urlMatch[1]) {
    cleaned = urlMatch[1];
  }

  cleaned = cleaned.replace(/^@+/, "").trim();

  if (!cleaned) {
    return {
      valid: false,
      username: "",
      error: "Vui lòng nhập Username Locket hợp lệ (VD: dai_truong).",
    };
  }

  if (/\s/.test(cleaned)) {
    return {
      valid: false,
      username: "",
      error: "Username Locket không được chứa khoảng trắng.",
    };
  }

  if (cleaned.length < 2 || cleaned.length > 40) {
    return {
      valid: false,
      username: "",
      error: "Username Locket phải có độ dài từ 2 đến 40 ký tự.",
    };
  }

  if (!/^[a-zA-Z0-9._-]+$/.test(cleaned)) {
    return {
      valid: false,
      username: "",
      error: "Username Locket chỉ gồm chữ cái không dấu, số và ký tự . _ -",
    };
  }

  return { valid: true, username: cleaned };
}

/**
 * Extracts normalized Locket username from order customerNote or link fallback.
 */
export function extractLocketUsernameFromNote(
  customerNote?: string | null,
  fallbackLink?: string | null
): string | undefined {
  const raw = (customerNote || "").trim();
  if (raw) {
    const lines = raw
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    if (lines[0]?.toUpperCase() === LOCKET_USERNAME_MARKER && lines[1]) {
      const parsed = normalizeLocketUsername(lines[1]);
      if (parsed.valid) return parsed.username;
    }

    // Inline format: "LOCKET_USERNAME: username" or "Username: @xxx"
    for (const line of lines) {
      if (line.toUpperCase() === LOCKET_USERNAME_MARKER) continue;
      const prefixStripped = line
        .replace(/^(?:LOCKET_USERNAME|username|locket)\s*[:=-]\s*/i, "")
        .trim();
      const parsed = normalizeLocketUsername(prefixStripped);
      if (parsed.valid) return parsed.username;
    }
  }

  if (fallbackLink) {
    const parsed = normalizeLocketUsername(fallbackLink);
    if (parsed.valid) return parsed.username;
  }

  return undefined;
}
