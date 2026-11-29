import { NextRequest, NextResponse } from "next/server";
import {
  normalizeLocketUsername,
  parseLocketPublicProfileHtml,
  type LocketVerifiedProfile,
} from "@/lib/locket-username";

const profileCache = new Map<
  string,
  { timestamp: number; exists: boolean; profile?: LocketVerifiedProfile }
>();
const CACHE_TTL_MS = 60 * 1000;

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    const rawUsername = typeof body?.username === "string" ? body.username : "";

    const normalized = normalizeLocketUsername(rawUsername);
    if (!normalized.valid) {
      return NextResponse.json(
        {
          ok: false,
          exists: false,
          error: normalized.error || "Username Locket không hợp lệ.",
        },
        { status: 400 }
      );
    }

    const username = normalized.username;
    const cacheKey = username.toLowerCase();
    const now = Date.now();
    const cached = profileCache.get(cacheKey);
    if (cached && now - cached.timestamp < CACHE_TTL_MS) {
      if (!cached.exists) {
        return NextResponse.json({
          ok: true,
          exists: false,
          username,
          error: `Không tìm thấy tài khoản Locket @${username}. Vui lòng kiểm tra lại đúng username trong ứng dụng Locket.`,
        });
      }
      return NextResponse.json({
        ok: true,
        exists: true,
        profile: cached.profile,
      });
    }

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
      profileCache.set(cacheKey, { timestamp: now, exists: false });
      return NextResponse.json({
        ok: true,
        exists: false,
        username,
        error: `Không tìm thấy tài khoản Locket @${username}. Vui lòng kiểm tra lại đúng username trong ứng dụng Locket.`,
      });
    }

    if (!res.ok) {
      return NextResponse.json(
        {
          ok: false,
          exists: false,
          error: `Không thể kết nối máy chủ Locket lúc này (HTTP ${res.status}). Vui lòng thử lại sau ít giây.`,
        },
        { status: 502 }
      );
    }

    const html = await res.text();
    if (
      /<title>\s*Page Not Found\s*<\/title>/i.test(html) ||
      html.includes("Please check the URL for mistakes and try again.")
    ) {
      profileCache.set(cacheKey, { timestamp: now, exists: false });
      return NextResponse.json({
        ok: true,
        exists: false,
        username,
        error: `Không tìm thấy tài khoản Locket @${username}. Vui lòng kiểm tra lại đúng username trong ứng dụng Locket.`,
      });
    }

    const profile = parseLocketPublicProfileHtml(html, username);
    profileCache.set(cacheKey, { timestamp: now, exists: true, profile });

    return NextResponse.json({
      ok: true,
      exists: true,
      profile,
    });
  } catch (err: any) {
    console.error("[API /locket/verify-username] Error:", err?.message || err);
    return NextResponse.json(
      {
        ok: false,
        exists: false,
        error: "Hết thời gian kết nối khi kiểm tra tài khoản Locket. Vui lòng thử lại.",
      },
      { status: 504 }
    );
  }
}
