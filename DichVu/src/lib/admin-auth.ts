export const ADMIN_COOKIE_NAME = "admin_session";
const SESSION_DURATION_MS = 24 * 60 * 60 * 1000; // 24 hours

function isStrictProduction(): boolean {
  return (
    process.env.NODE_ENV === "production" &&
    process.env.VITEST !== "true" &&
    process.env.NEXT_PHASE !== "phase-production-build"
  );
}

function getSecretKey(): string {
  const secret = process.env.ADMIN_SESSION_SECRET?.trim();
  if (secret && secret.length >= 16) {
    return secret;
  }
  if (isStrictProduction()) {
    throw new Error(
      "SECURITY_CONFIG_ERROR: ADMIN_SESSION_SECRET must be set (>= 16 chars) in production."
    );
  }
  return (
    secret ||
    process.env.ADMIN_PASSWORD ||
    "digistore-admin-dev-test-secret-only-2026"
  );
}

export function getAdminPassword(): string {
  const pwd = process.env.ADMIN_PASSWORD;
  if (pwd && pwd.trim().length > 0) {
    return pwd;
  }
  if (isStrictProduction()) {
    throw new Error(
      "SECURITY_CONFIG_ERROR: ADMIN_PASSWORD must be set in production."
    );
  }
  return "admin123";
}

async function sha256Bytes(input: string): Promise<Uint8Array> {
  const enc = new TextEncoder();
  const digest = await crypto.subtle.digest("SHA-256", enc.encode(input));
  return new Uint8Array(digest);
}

export async function constantTimeEqualStr(a: string, b: string): Promise<boolean> {
  const [hashA, hashB] = await Promise.all([sha256Bytes(a), sha256Bytes(b)]);
  let mismatch = 0;
  for (let i = 0; i < hashA.length; i++) {
    mismatch |= hashA[i] ^ hashB[i];
  }
  return mismatch === 0;
}

export async function verifyAdminPassword(password: string): Promise<boolean> {
  if (!password || typeof password !== "string") return false;
  const expected = getAdminPassword();
  return constantTimeEqualStr(password, expected);
}

/**
 * Verifies internal daemon/cron secret strictly for loopback/internal requests.
 * Rejects any request carrying fly-client-ip (external Fly Proxy traffic).
 */
export async function verifyInternalDaemonSecret(
  req: Request | { headers?: { get(name: string): string | null } } | undefined
): Promise<boolean> {
  if (!req || typeof req.headers?.get !== "function") return false;

  // Never allow external internet requests routed via Fly Proxy to authenticate as internal daemon
  if (req.headers.get("fly-client-ip")) return false;

  const expectedSecret = process.env.CRON_SECRET?.trim();
  if (!expectedSecret || expectedSecret.length < 16) return false;

  const provided =
    req.headers.get("x-internal-secret") ||
    req.headers.get("x-cron-secret") ||
    "";
  if (!provided) return false;

  return constantTimeEqualStr(provided, expectedSecret);
}

export interface AdminSessionPayload {
  role: "ADMIN";
  exp: number;
}

// Helper: base64url encode a buffer / string
function toBase64Url(buffer: ArrayBuffer | Uint8Array | string): string {
  let binary = "";
  if (typeof buffer === "string") {
    const enc = new TextEncoder().encode(buffer);
    for (let i = 0; i < enc.length; i++) {
      binary += String.fromCharCode(enc[i]);
    }
  } else {
    const bytes = new Uint8Array(buffer);
    for (let i = 0; i < bytes.byteLength; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
  }

  const b64 =
    typeof btoa === "function"
      ? btoa(binary)
      : Buffer.from(binary, "binary").toString("base64");

  return b64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

// Helper: base64url decode to string
function fromBase64Url(str: string): string {
  let b64 = str.replace(/-/g, "+").replace(/_/g, "/");
  while (b64.length % 4) {
    b64 += "=";
  }
  return typeof atob === "function"
    ? atob(b64)
    : Buffer.from(b64, "base64").toString("utf-8");
}

async function hmacSha256(secret: string, data: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const signature = await crypto.subtle.sign("HMAC", key, enc.encode(data));
  return toBase64Url(signature);
}

export async function createAdminSessionToken(): Promise<string> {
  const secret = getSecretKey();
  const exp = Date.now() + SESSION_DURATION_MS;
  const payload: AdminSessionPayload = {
    role: "ADMIN",
    exp,
  };

  const payloadStr = JSON.stringify(payload);
  const payloadB64 = toBase64Url(payloadStr);
  const signature = await hmacSha256(secret, payloadB64);

  return `${payloadB64}.${signature}`;
}

export async function verifyAdminSessionToken(token: string): Promise<boolean> {
  if (!token || typeof token !== "string" || !token.includes(".")) {
    return false;
  }

  const parts = token.split(".");
  if (parts.length !== 2) return false;
  const [payloadB64, signature] = parts;
  if (!payloadB64 || !signature) return false;

  try {
    const secret = getSecretKey();
    const expectedSig = await hmacSha256(secret, payloadB64);
    const sigOk = await constantTimeEqualStr(signature, expectedSig);
    if (!sigOk) return false;

    const jsonStr = fromBase64Url(payloadB64);
    const payload = JSON.parse(jsonStr) as AdminSessionPayload;
    if (payload.role !== "ADMIN") return false;
    if (typeof payload.exp !== "number" || Date.now() > payload.exp) return false;
    return true;
  } catch {
    return false;
  }
}

export function getAdminCookieOptions() {
  return {
    name: ADMIN_COOKIE_NAME,
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: Math.floor(SESSION_DURATION_MS / 1000),
  };
}

export async function requireAdminAuth(
  req?: any,
  options?: { allowInternalDaemon?: boolean }
): Promise<{ id: string; username: string; role: "ADMIN" } | null> {
  try {
    if (options?.allowInternalDaemon && req) {
      if (await verifyInternalDaemonSecret(req)) {
        return { id: "internal-daemon", username: "daemon", role: "ADMIN" };
      }
    }

    let token: string | undefined;
    if (req && typeof req.cookies?.get === "function") {
      token = req.cookies.get(ADMIN_COOKIE_NAME)?.value;
    } else if (req && typeof req.headers?.get === "function") {
      const cookieHeader = req.headers.get("cookie");
      if (cookieHeader) {
        const match = cookieHeader.match(
          new RegExp(`(?:^|;\\s*)${ADMIN_COOKIE_NAME}=([^;]+)`)
        );
        if (match) token = match[1];
      }
    }

    if (!token && typeof document === "undefined") {
      try {
        const { cookies } = await import("next/headers");
        token = cookies().get(ADMIN_COOKIE_NAME)?.value;
      } catch {
        // next/headers may not be invoked outside request context
      }
    }
    if (!token) return null;
    const isValid = await verifyAdminSessionToken(token);
    if (!isValid) return null;
    return { id: "admin", username: "admin", role: "ADMIN" };
  } catch {
    return null;
  }
}
