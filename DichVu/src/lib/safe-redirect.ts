/**
 * Strict safe internal redirect sanitizer.
 * Blocks open redirects (https://evil.com, //evil.com, /\evil.com) and javascript: / data: URIs.
 */
export function sanitizeCallbackUrl(
  raw: string | null | undefined,
  fallback = "/profile",
  requiredPrefix?: string
): string {
  if (!raw || typeof raw !== "string") return fallback;
  const trimmed = raw.trim();
  if (!/^\/(?!\/|\\)/.test(trimmed)) return fallback;
  // Reject control characters or embedded scheme tricks
  if (/[\r\n\t\0]/.test(trimmed)) return fallback;
  if (requiredPrefix && !trimmed.startsWith(requiredPrefix)) {
    return fallback;
  }
  return trimmed;
}
