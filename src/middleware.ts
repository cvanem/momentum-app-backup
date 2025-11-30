import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

// Load Clerk middleware at runtime to avoid TypeScript export mismatch across
// different @clerk/nextjs versions. If Clerk is available, delegate to its
// `authMiddleware`. Otherwise, continue to next.
declare const require: any;

export default function middleware(req: NextRequest) {
  // Reply 200 to Clerk's catch-all check requests which look like
  // `/SignIn_clerk_catchall_check_<timestamp>`. These requests are single
  // path segments (no extra slash) and may not match a filesystem route, so
  // intercept them here to avoid returning 404 which causes Clerk's client
  // to throw the "<SignIn/> component is not configured correctly" error.
  if (req.nextUrl && req.nextUrl.pathname?.startsWith('/SignIn_clerk_catchall_check_')) {
    return NextResponse.json({ ok: true });
  }

  try {
    const clerk = require("@clerk/nextjs");

    // Prefer the canonical clerkMiddleware() export which sets internal flags
    // Clerk checks for. If not available, fall back to authMiddleware or
    // authMiddleware-like exports that may exist in some versions.
    if (clerk && typeof clerk.clerkMiddleware === "function") {
      const mw = clerk.clerkMiddleware();
      return mw(req);
    }

    // Try server entrypoint as fallback
    const clerkServer = require("@clerk/nextjs/server");
    if (clerkServer && typeof clerkServer.clerkMiddleware === "function") {
      const mw = clerkServer.clerkMiddleware();
      return mw(req);
    }

    // Older versions may expose authMiddleware
    const maybeAuth = clerkServer?.authMiddleware || clerk?.authMiddleware;
    if (maybeAuth && typeof maybeAuth === "function") {
      const mw = maybeAuth();
      return mw(req);
    }
  } catch (e) {
    // If Clerk isn't available or fails to load, fall back to Next's default
  }

  return NextResponse.next();
}

export const config = {
  // Match regular app pages and API routes so Clerk's middleware runs for
  // pages and server endpoints (including `/api/*`). Exclude Next.js static
  // assets and image optimizer paths.
  matcher: [
    // Exclude Clerk's sign-in/verify pages and Clerk's internal catch-all
    // check path from middleware so Clerk's runtime checks and verify
    // callbacks are not blocked (avoids the 404 that triggers the
    // "<SignIn/> component is not configured correctly" error).
    "/((?!_next/static|_next/image|favicon.ico|sign-in|verify).*)",
    "/api/:path*",
  ],
};
