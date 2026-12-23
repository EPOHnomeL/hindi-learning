"use client";

import dynamic from "next/dynamic";
import { DonationHashRedirect } from "~/app/_components/DonationHashRedirect";
import { InstallSheet } from "~/app/_components/InstallSheet";
import { Landing } from "~/app/_components/Landing";
import { OfflineHome, useOffline } from "~/app/_components/OfflineHome";
import { DashboardSkeleton } from "~/app/_components/ui";
import { useTenantSlug } from "~/app/_components/TenantContext";
import { useCourseGridCount } from "~/app/_components/useCourseGridCount";
import { useEffect, useRef } from "react";
import type { Seeds } from "~/lib/seedKey";
import { SeedProvider, useAuthGate } from "~/lib/useQuery";
import { landingFor } from "~/app/_landing/registry";

// The signed-in app is its own chunk (lighthouse ticket 02, 2026-12-07): a
// stranger on `/` never authenticates, so they no longer download, parse and
// evaluate the Dashboard tree just to render the Landing. A returning learner
// starts the fetch on mount (the effect in HomePage), under the skeleton they
// were already looking at, so the chunk lands inside the auth wait, not after it.
const loadDashboard = () => import("~/app/_components/Dashboard");
const Dashboard = dynamic(() => loadDashboard().then((m) => m.Dashboard), {
  loading: () => <DashboardSkeleton />,
});

// The Landing stays a plain import (tried and measured, 2026-12-23): behind
// next/dynamic React streams a boundary this large after its fallback, so a
// stranger saw the skeleton first and first paint on `/` got 44% slower.

// `/` — the public front door (landing-page/01). Lives OUTSIDE the (app) group
// so it is ungated: signed out it markets the product (the Landing embeds the
// SignIn flow), signed in it is the home dashboard — same URL, no redirect.
//
// `signedOut` is the server's read of the request (page.tsx): no Convex Auth
// cookie at all. Then the Landing is what the server renders and what shows
// while the client confirms, instead of the Dashboard skeleton. Before this a
// stranger got skeleton HTML and the Landing only after hydration plus the auth
// round trip, which made its h1 the slowest paint on the site (LCP 4.5 s on the
// mobile baseline of 2026-12-07). With a cookie present, `seeds` holds the
// dashboard's data and the dashboard itself is in the HTML (2026-12-23); if the
// server could not fetch it, the skeleton shows until Convex Auth resolves.
export default function HomePage({ signedOut, seeds }: { signedOut: boolean; seeds?: Seeds }) {
  const gate = useAuthGate({ signedOut, seeded: seeds !== undefined });
  // Signed out, a tenant may ship a bespoke landing page (issue 16); otherwise
  // fall back to the default <Landing/>, which still re-skins via the SSR palette.
  const slug = useTenantSlug();
  const TenantLanding = landingFor(slug) ?? Landing;
  // Offline, the auth gate is a trap: Convex Auth resolves UNAUTHENTICATED with
  // no server (walked 2026-08-24), which would hand a signed-in learner the
  // marketing landing with a dead sign-in form. So offline swaps the whole
  // gated tree for the Offline Catalogue (installable-app 05); reconnecting
  // swaps back without a reload.
  const offline = useOffline();
  // How many placeholder cards the course grid draws while it waits. Six was a
  // guess that disagreed with Dashboard's own three (ticket 06).
  const gridCards = useCourseGridCount(6);

  useEffect(() => {
    if (!signedOut) void loadDashboard();
  }, [signedOut]);

  // Coming back online after an offline spell reloads the document once. Not
  // cosmetic: an offline BOOT makes the Convex Auth client drop its localStorage
  // tokens and resolve signed out (walked 2026-08-24), while the real session
  // survives in the httpOnly cookie; only a document load re-mints the client
  // tokens from it. Without this, reconnecting lands a signed-in learner on the
  // marketing page. The sessionStorage stamp is a loop guard for a flapping
  // connection.
  const wasOffline = useRef(false);
  useEffect(() => {
    if (offline) {
      wasOffline.current = true;
      return;
    }
    if (!wasOffline.current) return;
    wasOffline.current = false;
    try {
      const last = Number(window.sessionStorage.getItem("hindi:offline-reload") ?? 0);
      if (Date.now() - last < 15000) return;
      window.sessionStorage.setItem("hindi:offline-reload", String(Date.now()));
    } catch {
      /* storage unavailable: reload anyway, the guard is best-effort */
    }
    window.location.reload();
  }, [offline]);

  return (
    <main className="min-h-screen bg-paper text-ink">
      {offline ? (
        <OfflineHome />
      ) : (
        <>
          {gate === "in" ? (
            <SeedProvider seeds={seeds}>
              {/* A shared `#donations` link has no target here, since the
                  Dashboard has no donation section, so hand it to /donate, which
                  works in both auth states (marketplace/11). Renders nothing when
                  there's no hash. */}
              <DonationHashRedirect />
              <Dashboard />
            </SeedProvider>
          ) : gate === "wait" ? (
            /* Sized from the last-known-good list, exactly as Dashboard's own
               in-flight grid is, so the auth wait and the query wait draw the
               same shape and the load no longer jumps between them
               (perceived-performance ticket 06). */
            <DashboardSkeleton cards={gridCards} />
          ) : (
            /* One position in the tree for both "loading, but no cookie" and
               "unauthenticated", so the server-rendered Landing hydrates in place
               and is never remounted, which would replay its entrance and drop a
               half-typed sign-in. */
            <TenantLanding />
          )}
        </>
      )}
      {/* The install sheet lives on "/" only, in BOTH auth states, so it mounts
          outside the auth gates (installable-app ticket 03). */}
      <InstallSheet />
    </main>
  );
}
