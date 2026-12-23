import { AppGate } from "~/app/_components/AppGate";
import { guestRoute } from "~/app/_components/guestSource";
import { InstallSheet } from "~/app/_components/InstallSheet";
import { seedAppRoute } from "~/lib/seed-server";
import { preloadGuest, requestUrl } from "~/lib/guestPreload";
import { isSignedOutRequest } from "~/lib/session-server";
import { getCourseTenant } from "~/lib/tenant-server";

// Every route in this group is behind the auth gate (ADR 0012). The ungated
// public share route (issue 07) will live OUTSIDE this group.
//
// `InstallSheet armed` renders NOTHING unless a one-shot flag was left in
// localStorage, which today happens only when somebody takes a place with an
// Organisation Voucher (2026-08-25). That member lands straight in the reader and
// never passes through "/", where the sheet normally lives, so the platform's best
// install candidate was the one person who could not be asked: they arrived from a
// WhatsApp link on a phone and hold no email and no password, so a home-screen icon
// is the only bookmark that survives them closing the tab. Armed is a permission to
// ask on one screen, not a bypass: the standalone check and the 30-day dismissal
// still gate it.
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const signedOut = await isSignedOutRequest();
  // The course layout below needs this, and cannot start until this one is done.
  const route = guestRoute((await requestUrl())?.pathname ?? "");
  if (route) void getCourseTenant(route.slug);
  return (
    <AppGate
      signedOut={signedOut}
      guest={signedOut ? await guestCourse() : undefined}
      seeds={signedOut ? undefined : await seedAppRoute()}
    >
      {children}
      <InstallSheet armed />
    </AppGate>
  );
}

// A stranger on a course URL may be looking at a public course, so fetch it with
// the page instead of after JS, the auth check and the socket (guestPreload.ts).
async function guestCourse() {
  const url = await requestUrl();
  const route = url && guestRoute(url.pathname);
  if (!route) return undefined;
  return preloadGuest(
    { slug: route.slug, lang: url.searchParams.get("lang") || null },
    route.kind === "lesson" ? route.key : null,
  );
}
