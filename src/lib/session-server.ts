import { cookies } from "next/headers";

// Whether the request carries no Convex Auth session cookie at all (lighthouse
// ticket 02, 2026-12-07; shared with the (app) layout since 2026-12-23). It is a
// hint, not an auth check: a cookie that turns out to be stale just means the
// skeleton shows until the client resolves the session.
// The names are Convex Auth's: `__Host-` prefixed except on localhost.
const SESSION_COOKIES = ["__convexAuthJWT", "__convexAuthRefreshToken"];

export async function isSignedOutRequest(): Promise<boolean> {
  const jar = await cookies();
  return !SESSION_COOKIES.some((n) => jar.has(n) || jar.has(`__Host-${n}`));
}
