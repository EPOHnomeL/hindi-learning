"use client";

import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import type { Seeds } from "~/lib/seedKey";
import { SeedProvider, useAuthGate } from "~/lib/useQuery";
import type { GuestPreload } from "./guestSource";
import { CourseSkeleton, DashboardSkeleton } from "./ui";

// Both signed-out screens are their own chunks: a signed-in learner renders
// neither, and used to download the whole Guest reader and the sign-in form on
// every authed route. When the server renders one (`signedOut`), its chunk is
// preloaded by the HTML.
const PublicCourseFallback = dynamic(() => import("./PublicReader").then((m) => m.PublicCourseFallback), {
  loading: () => <CourseSkeleton />,
});
const SignIn = dynamic(() => import("./SignIn").then((m) => m.SignIn), { loading: () => <DashboardSkeleton /> });

// The auth gate for every route in the (app) group (ADR 0012). Lifted out of the
// old single page so a deep link like /courses/x/lessons/y renders <SignIn> *at
// that URL* while signed out, then re-renders into the content after sign-in,
// with no redirect, so the learner lands exactly where the link pointed.
//
// `signedOut` is the server's read of the request, exactly as on `/` (HomePage):
// no session cookie at all, so the signed-out screen is what the server renders
// and what shows while the client confirms, instead of a skeleton (2026-12-23).
// `seeds` is the signed-in half of the same idea: the data the server fetched with
// the reader's session, so the content itself is in the HTML (seed-server.ts).
export function AppGate({
  signedOut,
  guest,
  seeds,
  children,
}: {
  signedOut: boolean;
  guest?: GuestPreload;
  seeds?: Seeds;
  children: React.ReactNode;
}) {
  // Match the skeleton to the destination the deep link points at: a /courses/*
  // URL resolves into the course view, everything else into the dashboard.
  const pathname = usePathname();
  const onCourse = pathname?.startsWith("/courses/") ?? false;
  const gate = useAuthGate({ signedOut, seeded: seeds !== undefined });
  return (
    <main className="min-h-screen bg-paper text-ink">
      {gate === "in" ? (
        <SeedProvider seeds={seeds}>{children}</SeedProvider>
      ) : gate === "wait" ? (
        onCourse ? (
          <CourseSkeleton />
        ) : (
          <DashboardSkeleton />
        )
      ) : /* Signed out on a course URL, the course itself may be public: a published
          Edition that is priced (free Preview, 2026-09-08) or has its Public link
          on (full read, 2026-11-25) serves the Guest reader on `/courses/<slug>`,
          so a shared course link opens rather than walling. `PublicCourseFallback`
          renders `SignIn` itself for every other course, so a private course, or a
          published free one with no Public link, still asks for an account. */
      onCourse ? (
        <PublicCourseFallback preloaded={guest} />
      ) : (
        <SignIn />
      )}
    </main>
  );
}
