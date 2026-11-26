import { NextResponse, type NextRequest } from "next/server";
import { GUEST_COOKIE, GUEST_COOKIE_MAX_AGE } from "@/server/session-cookie";
import { newToken } from "@/server/tokens";

/**
 * Gives every visitor an anonymous guest token on their first request, so plans can be saved
 * without an account. The token is also forwarded on this same request, so the page rendered
 * right now already sees it. The database row is created lazily, keyed by the token's hash.
 */
export function proxy(request: NextRequest) {
  if (request.cookies.has(GUEST_COOKIE)) return NextResponse.next();

  const token = newToken();
  request.cookies.set(GUEST_COOKIE, token);
  const response = NextResponse.next({ request: { headers: request.headers } });
  response.cookies.set(GUEST_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: GUEST_COOKIE_MAX_AGE,
  });
  return response;
}

export const config = {
  // Pages and server actions only: skip static assets, images and share links (read-only, no session).
  matcher: ["/((?!_next/static|_next/image|favicon.ico|s/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|txt)$).*)"],
};
