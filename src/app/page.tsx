import type { Metadata } from "next";
import { cookies } from "next/headers";
import HomePage from "./HomePage";

// `/` itself is client code (HomePage); this server shell only tells it whether
// the request carries a Convex Auth session cookie at all (lighthouse ticket 02,
// 2026-12-07). No cookie means a stranger, so the Landing is rendered on the
// server instead of a Dashboard skeleton that hydration later swaps out. It is a
// hint, not an auth check: a cookie that turns out to be stale just means the
// old skeleton-then-Landing path, which is what every visitor got before.
// The names are Convex Auth's: `__Host-` prefixed except on localhost.
const SESSION_COOKIES = ["__convexAuthJWT", "__convexAuthRefreshToken"];

// The landing page's canonical (lighthouse 05), resolved against the request's host
// by the root layout's metadataBase. Only the public pages set one.
export const metadata: Metadata = { alternates: { canonical: "/" } };

export default async function Page() {
  const jar = await cookies();
  const signedOut = !SESSION_COOKIES.some((n) => jar.has(n) || jar.has(`__Host-${n}`));
  return <HomePage signedOut={signedOut} />;
}
