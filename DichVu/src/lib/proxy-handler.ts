import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit, getClientIp } from "@/lib/rate-limiter";

const BLOCKED_REQUEST_HEADERS = new Set([
  "cookie",
  "host",
  "connection",
  "keep-alive",
  "transfer-encoding",
  "upgrade",
  "proxy-authorization",
  "proxy-authenticate",
  "x-internal-secret",
  "x-cron-secret",
  "x-forwarded-for",
  "x-forwarded-host",
  "x-forwarded-proto",
  "x-real-ip",
  "fly-client-ip",
  "fly-forwarded-port",
]);

const BLOCKED_RESPONSE_CONTENT_TYPES = [
  "text/html",
  "application/xhtml+xml",
  "image/svg+xml",
];

export interface SafeProxyOptions {
  upstreamOrigin: string;
  upstreamPrefix: string;
  allowedPathPrefixes: string[];
  rateLimitPrefix: string;
  rateLimitPerMinute?: number;
}

export async function handleSafeApiProxy(
  req: NextRequest,
  pathSegments: string[],
  options: SafeProxyOptions
): Promise<Response> {
  const clientIp = getClientIp(req);
  const rate = checkRateLimit(`${options.rateLimitPrefix}:${clientIp}`, {
    limit: options.rateLimitPerMinute ?? 120,
    windowMs: 60 * 1000,
  });
  if (!rate.success) {
    return NextResponse.json(
      { error: "Rate limit exceeded" },
      { status: 429, headers: { "Retry-After": "60" } }
    );
  }

  // Require an API key header (prevents anonymous cookie/open-proxy abuse)
  const hasApiAuth = Boolean(
    req.headers.get("authorization") || req.headers.get("x-api-key")
  );
  if (!hasApiAuth) {
    return NextResponse.json(
      { error: "Missing API key header (Authorization or x-api-key)" },
      { status: 401 }
    );
  }

  const normalizedPath = pathSegments
    .filter((s) => s && s !== "." && s !== "..")
    .join("/");

  const isAllowed = options.allowedPathPrefixes.some((prefix) => {
    const clean = prefix.replace(/^\/+|\/+$/g, "");
    return normalizedPath === clean || normalizedPath.startsWith(`${clean}/`);
  });

  if (!isAllowed || normalizedPath.includes("..")) {
    return NextResponse.json(
      { error: "Endpoint not allowed through proxy" },
      { status: 403 }
    );
  }

  const targetUrl = new URL(
    `${options.upstreamPrefix.replace(/\/+$/, "")}/${normalizedPath}`,
    options.upstreamOrigin
  );
  targetUrl.search = req.nextUrl.search;

  // Build sanitized header set (explicitly strips Cookie & internal headers)
  const upstreamHeaders = new Headers();
  req.headers.forEach((value, key) => {
    const lower = key.toLowerCase();
    if (!BLOCKED_REQUEST_HEADERS.has(lower)) {
      upstreamHeaders.set(key, value);
    }
  });

  const method = req.method.toUpperCase();
  const hasBody = method !== "GET" && method !== "HEAD";

  try {
    const upstreamRes = await fetch(targetUrl.toString(), {
      method,
      headers: upstreamHeaders,
      body: hasBody ? req.body : undefined,
      // @ts-expect-error duplex required by Node 20 fetch when streaming request body
      duplex: hasBody ? "half" : undefined,
      cache: "no-store",
      redirect: "manual",
    });

    const contentType = (upstreamRes.headers.get("content-type") || "").toLowerCase();
    if (BLOCKED_RESPONSE_CONTENT_TYPES.some((t) => contentType.includes(t))) {
      return NextResponse.json(
        { error: "Upstream returned disallowed content type" },
        { status: 502, headers: { "X-Content-Type-Options": "nosniff" } }
      );
    }

    const resHeaders = new Headers();
    const passThrough = [
      "content-type",
      "cache-control",
      "x-request-id",
      "openai-processing-ms",
      "anthropic-ratelimit-requests-remaining",
      "anthropic-ratelimit-tokens-remaining",
      "retry-after",
    ];
    for (const h of passThrough) {
      const val = upstreamRes.headers.get(h);
      if (val) resHeaders.set(h, val);
    }
    resHeaders.set("X-Content-Type-Options", "nosniff");
    resHeaders.set("Cache-Control", resHeaders.get("cache-control") || "no-store");

    return new Response(upstreamRes.body, {
      status: upstreamRes.status,
      headers: resHeaders,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: "Upstream gateway temporarily unavailable" },
      { status: 502 }
    );
  }
}
