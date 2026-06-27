import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, decryptSession } from "@/lib/session";

/**
 * Proxy (Next.js 16's renamed Middleware). Optimistic auth gating:
 * verifies the session cookie and redirects based on auth + role.
 * Real authorization is still enforced inside each route handler.
 */
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const session = await decryptSession(token);

  const home = (role?: string) =>
    new URL(role === "admin" ? "/admin" : "/dashboard", request.url);

  // Logged-in users shouldn't see the login page.
  if (pathname === "/login") {
    return session
      ? NextResponse.redirect(home(session.role))
      : NextResponse.next();
  }

  // Root redirects by auth state.
  if (pathname === "/") {
    return NextResponse.redirect(
      session ? home(session.role) : new URL("/login", request.url),
    );
  }

  // All remaining matched routes require a session.
  if (!session) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  // Admin area is admin-only.
  if (pathname.startsWith("/admin") && session.role !== "admin") {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/",
    "/login",
    "/dashboard/:path*",
    "/history/:path*",
    "/admin/:path*",
  ],
};
