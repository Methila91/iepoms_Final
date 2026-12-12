// Next.js "proxy" (formerly called middleware). Runs before a page is sent. Without the sign-in cookie, app pages go straight to /login.
// This is only a fast first check: the real checks (valid signature, idle timeout, role) happen in
// the backend on every API request (lib/api.js) and in the AppShell for each page.
import { NextResponse } from "next/server";

const APP_PATHS = ["/dashboard", "/tasks", "/qc", "/board", "/calendar", "/orders", "/clients", "/services", "/users", "/reports", "/audit", "/notifications", "/account", "/portal", "/signups", "/reviews"];

export function proxy(req) {
  const { pathname, search } = req.nextUrl;
  if (APP_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`)) && !req.cookies.get("iepoms_session")) {
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    url.search = `?next=${encodeURIComponent(pathname + search)}`;
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = { matcher: ["/((?!api|_next|favicon.ico).*)"] };
