import type { Metadata } from "next";
import { RouteMessages } from "~/i18n/RouteMessages";
import { isSignedOutRequest } from "~/lib/session-server";
import HomePage from "./HomePage";

// `/` itself is client code (HomePage); this server shell only tells it whether
// the request carries a Convex Auth session cookie at all (session-server.ts,
// lighthouse ticket 02). No cookie means a stranger, so the Landing is rendered on the
// server instead of a Dashboard skeleton that hydration later swaps out.

// The landing page's canonical (lighthouse 05), resolved against the request's host
// by the root layout's metadataBase. Only the public pages set one.
export const metadata: Metadata = { alternates: { canonical: "/" } };

export default async function Page() {
  return (
    <RouteMessages ns={["Landing", "Donate", "Editions"]}>
      <HomePage signedOut={await isSignedOutRequest()} />
    </RouteMessages>
  );
}
