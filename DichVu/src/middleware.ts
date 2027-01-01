import { NextRequest, NextResponse } from "next/server";
import {
  ADMIN_COOKIE_NAME,
  verifyAdminSessionToken,
  verifyInternalDaemonSecret,
} from "@/lib/admin-auth";

export const config = {
  matcher: ["/admin/:path*", "/api/admin/:path*"],
};

const INTERNAL_DAEMON_EXACT_PATHS = new Set([
  "/api/admin/assistant",
  "/api/admin/suppliers/sync",
  "/api/admin/locket-auto/trigger-now",
]);

const INTERNAL_DAEMON_PATTERNS = [
  /^\/api\/admin\/orders\/[^/]+\/retry-upstream$/,
  /^\/api\/admin\/suppliers\/[^/]+\/balance$/,
];

function isAllowedInternalDaemonPath(pathname: string): boolean {
  if (INTERNAL_DAEMON_EXACT_PATHS.has(pathname)) return true;
  return INTERNAL_DAEMON_PATTERNS.some((pattern) => pattern.test(pathname));
}

export async function middleware(req: NextRequest) {
  const pathname = req.nextUrl.pathname;

  // Allow login page and login API without auth
  if (
    pathname === "/admin/login" ||
    pathname === "/api/admin/auth/login" ||
    pathname.startsWith("/_next")
  ) {
    return NextResponse.next();
  }

  // Strictly scoped internal daemon auth (loopback only, allowlisted paths only)
  if (isAllowedInternalDaemonPath(pathname)) {
    if (await verifyInternalDaemonSecret(req)) {
      return NextResponse.next();
    }
  }

  const token = req.cookies.get(ADMIN_COOKIE_NAME)?.value;
  const isValid = token ? await verifyAdminSessionToken(token) : false;

  if (!isValid) {
    if (pathname.startsWith("/api/admin")) {
      return NextResponse.json(
        { error: "Unauthorized: Vui lòng đăng nhập quyền quản trị" },
        { status: 401 }
      );
    }

    const loginUrl = new URL("/admin/login", req.url);
    loginUrl.searchParams.set("callbackUrl", pathname);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}
