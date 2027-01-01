/**
 * SSRF guard for admin-configured outbound HTTPS URLs (supplier baseUrl, Smax trigger URLs).
 */

function isPrivateOrLocalHostname(hostname: string): boolean {
  const h = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (!h) return true;
  if (
    h === "localhost" ||
    h.endsWith(".localhost") ||
    h.endsWith(".local") ||
    h.endsWith(".internal") ||
    h === "0.0.0.0" ||
    h === "::1" ||
    h === "::"
  ) {
    return true;
  }

  // IPv6 private / link-local / Fly 6PN (fdaa::/16, fc00::/7, fe80::/10)
  if (h.includes(":")) {
    if (/^(fc|fd|fe8|fe9|fea|feb)/i.test(h)) return true;
    if (/^::ffff:(127\.|10\.|192\.168\.|169\.254\.|0\.)/i.test(h)) return true;
    if (/^::ffff:172\.(1[6-9]|2\d|3[0-1])\./i.test(h)) return true;
    return false;
  }

  // IPv4 literal check
  const ipv4Match = h.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const [a, b] = [Number(ipv4Match[1]), Number(ipv4Match[2])];
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
  }

  return false;
}

export function assertSafeExternalHttpsUrl(
  rawUrl: string,
  options?: { allowedHostSuffixes?: string[]; allowHttpInTest?: boolean }
): URL {
  if (!rawUrl || typeof rawUrl !== "string") {
    throw new Error("URL không hợp lệ.");
  }
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new Error("URL không đúng định dạng.");
  }

  const allowHttp =
    options?.allowHttpInTest &&
    (process.env.NODE_ENV === "test" || process.env.VITEST === "true");

  if (parsed.protocol !== "https:" && !(allowHttp && parsed.protocol === "http:")) {
    throw new Error("Chỉ cho phép URL sử dụng giao thức HTTPS.");
  }

  if (parsed.username || parsed.password) {
    throw new Error("URL không được chứa thông tin xác thực nhúng.");
  }

  if (isPrivateOrLocalHostname(parsed.hostname)) {
    throw new Error("Không cho phép URL trỏ tới địa chỉ nội bộ hoặc loopback.");
  }

  if (options?.allowedHostSuffixes && options.allowedHostSuffixes.length > 0) {
    const host = parsed.hostname.toLowerCase();
    const ok = options.allowedHostSuffixes.some((suffix) => {
      const s = suffix.toLowerCase().replace(/^\./, "");
      return host === s || host.endsWith(`.${s}`);
    });
    if (!ok) {
      throw new Error(`Tên miền ${parsed.hostname} không nằm trong danh sách cho phép.`);
    }
  }

  return parsed;
}

/**
 * Masks a secret string for safe display in admin UI/APIs.
 */
export function maskSecretValue(value: string | null | undefined): string {
  if (!value || typeof value !== "string") return "";
  const trimmed = value.trim();
  if (!trimmed) return "";
  if (trimmed.length <= 6) return "••••••";
  return `••••${trimmed.slice(-4)}`;
}

/**
 * Returns true if the submitted value looks like a masked placeholder that should NOT overwrite stored DB secret.
 */
export function isMaskedSecretPlaceholder(value: unknown): boolean {
  if (typeof value !== "string") return true;
  const trimmed = value.trim();
  if (!trimmed) return true;
  return /^•{3,}|^\*{4,}/.test(trimmed);
}
