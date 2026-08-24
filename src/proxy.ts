import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, configuredPassword, verifySessionToken } from "@/lib/auth";

/**
 * Password gate for the whole app.
 *
 * Opt-in: with no APP_PASSWORD set, every request passes through and the app
 * behaves exactly as it did before. Set the variable and everything except the
 * login screen requires a session.
 *
 * This app is single-tenant with no user accounts, so a shared password is the
 * proportionate control — it stops a public URL being world-writable.
 */
export function proxy(request: NextRequest) {
  const password = configuredPassword();
  if (!password) return NextResponse.next();

  const { pathname } = request.nextUrl;

  // The login screen and its endpoint must stay reachable, or there is no way in.
  if (pathname === "/login" || pathname === "/api/login") {
    return NextResponse.next();
  }

  if (verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value, password)) {
    return NextResponse.next();
  }

  // APIs get a status they can act on; pages get sent to the login screen.
  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ code: "UNAUTHORIZED", error: "Sign in first." }, { status: 401 });
  }

  return NextResponse.redirect(new URL("/login", request.url));
}

export const config = {
  // Everything except Next's own assets and the favicon — without this the gate
  // would block the CSS and JS the login page itself needs.
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
