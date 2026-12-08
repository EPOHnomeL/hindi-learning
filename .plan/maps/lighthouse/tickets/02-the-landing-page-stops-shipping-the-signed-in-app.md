---
type: task
blocked_by: [01]
---
# The landing page stops shipping the signed-in app to strangers

## Question

`src/app/page.tsx` is a `"use client"` module, and it **statically imports the entire
signed-in application** (read 2026-09-21):

```
import { Dashboard }            from "~/app/_components/Dashboard";       // 1016 lines
import { DonationHashRedirect } from "~/app/_components/DonationHashRedirect";
import { InstallSheet }         from "~/app/_components/InstallSheet";
import { OfflineHome, useOffline } from "~/app/_components/OfflineHome";
import { Landing }             from "~/app/_components/Landing";
```

`<Unauthenticated>`, `<Authenticated>` and `<AuthLoading>` are runtime gates, not build
boundaries. A logged-out stranger who opens `/` therefore downloads, parses and
evaluates the Dashboard tree, the Offline Catalogue and the install sheet, and renders
none of them. The 2026-09-09 build scan measured `/` at 16.1 kB route size and **282 kB
First Load JS**, against 102 kB shared by all routes, which is a large number for a
marketing page whose job is to convert a stranger on mobile data.

Lighthouse charges for this twice: as "Reduce unused JavaScript" and, more expensively,
as Total Blocking Time, because parse and evaluate happen on the main thread before the
page is interactive. Both are Performance-category line items on the one URL that
matters most commercially.

The shape of the fix is a dynamic boundary around the authed tree, so the Landing is
what a stranger downloads and the Dashboard arrives only once auth has resolved. What to
get right rather than guess:

- **The tenant landing registry.** `landingFor(slug)` (`src/app/_landing/registry.ts`)
  already swaps in a bespoke per-tenant landing. Whatever boundary is drawn has to keep
  that working, and a tenant landing is the *more* important one to keep cheap.
- **The offline swap must not regress.** `useOffline()` swaps the whole gated tree for
  the Offline Catalogue, and the comment in `page.tsx` records why (walked 2026-08-24:
  an offline boot makes Convex Auth resolve UNAUTHENTICATED and would otherwise hand a
  signed-in learner the marketing page with a dead sign-in form). A lazily-loaded
  `OfflineHome` that needs the network to load is a contradiction. Decide deliberately
  whether it stays eager and say why.
- **No skeleton flash for a signed-in learner.** `<AuthLoading>` already draws
  `DashboardSkeleton` sized by `useCourseGridCount`. A chunk fetch inserted after auth
  resolves must land under that skeleton, not after it, or this trades a stranger's TBT
  for a returning learner's extra wait. That is a bad trade and the ticket does not
  want it.
- **Do not touch what `perceived-performance` owns.** Its ticket 06 is the dashboard's
  section-by-section pop-in and its 08 grills server-side first paint. This ticket is
  only about what crosses the wire to a visitor who never authenticates.

**Built 2026-12-07, not yet resolved.** `6ce470d`: `page.tsx` is a server shell that
checks only for a Convex Auth cookie; with none, the Landing is server rendered and the
Dashboard is a dynamic chunk (First Load JS of `/` 288 to 277 kB on a local build).
`bbf1197`: the landing pages hold the `.cert-stage` backdrop still (`.cert-stage-still`);
its two endless loops were most of the main-thread work. Measured on production
`e35c7d9` (`../assets/2026-12-07-after/`), mobile `/` performance 65 median (62 to 81)
against the baseline's 50 (46 to 59); LCP 3.5 to 3.7 s against 3.5 to 6.0 s; the two runs
on a quiet host scored 80 and 81. Signed-in path walked 2026-12-07 in the human's browser (an
existing session, production `e35c7d9`): with the session cookie the server sent
skeleton HTML and no Landing, and a reload ended on the Dashboard with all 35 course
cards and no Landing in the page. The 8 console entries of that load were not read.
PostHog deferral decided by the agent on the human's delegation and built 2026-12-07
(`3170958`): on the four public paths PostHog starts at the first interaction or 5 s
after load. Checked on production: no PostHog request in the first 3 s, PostHog loads on
a scroll, and untouched it starts 5.1 s after load; none of 20 Lighthouse runs fetched it.
Mobile on production `3170958` (`../assets/2026-12-07-posthog/`): `/` 67 median (50 to
85), `/terms` 82, `/privacy` 89, `/refunds` 83, on a host whose CPU benchmark sat mostly
under 1,200; the quiet runs scored 85 on `/` and 99 on `/privacy`. `/` LCP holds at 3.5
to 3.6 s in Lantern's simulation, so `/` is not shown at 90 on this machine.

**Walked 2026-12-08 on production `0b9af06`, agent browser, incognito profile (no session
cookie).** The Dashboard is two chunks, read off production's `app/page-4ab39308bebc233e.js`
and webpack runtime: `9289-3180e347a80acc68.js` and `5857.4e4190742433913d.js` (the latter
fetched by hand to confirm it holds the Dashboard, 28,316 B). The YwamPotch landing is
`677.62e39c7df279da8b.js`.
- *Signed-out `/` on `www.my-course.app`, walked:* the resource timing list after 9 s held
  27 scripts, none of them 9289, 5857 or 677. This is the browser's own network record read
  by script, not a DevTools panel screenshot. Landing h1 rendered.
- *Bespoke tenant landing, walked:* `ywampotch.my-course.app/` (the only registry entry)
  renders the YwamPotch page ("Discover your calling, walk in your creation design.",
  "Evangelism. Training. Mercy.") with its sign-in form, fetches chunk 677 and neither
  Dashboard chunk. `curl` of the same URL shows the YwamPotch headings in the server HTML;
  the default Landing's headline appears there only inside the message catalogue payload.
- *Offline swap, signed out, simulated:* forcing `navigator.onLine` false and dispatching
  `offline` on the ywampotch page swapped the Landing for the Offline Catalogue ("You are
  offline. Showing the last saved list." plus the empty state). This proves the swap is
  wired in the production build; it is not a real network cut and not a signed-in learner.
- *`OfflineHome` stays eager, decided 2026-12-08.* `public/sw.js` caches `/_next/static/*`
  cache-first, but only what the browser has already fetched. A lazy `OfflineHome` chunk is
  never fetched online (it renders only offline), so on the first offline boot it would be
  missing from the cache and the swap would fail exactly when it is needed. Eager, it rides
  in `app/page-*.js`, which every visit to `/` caches. Inferred from reading `sw.js`, not
  walked with the chunk split out.
- *Quiet-hardware reading: out of scope for 02, recorded 2026-12-08.* This workstation's CPU
  benchmark is the noise source, and 07 owns the runner and its tolerance; the two quiet runs
  above (80, 81, then 85 on `/`) are the best reading this machine gives.

The offline swap for a **signed-in** learner on a real network cut was walked by the human
on 2026-12-08; see the Answer.

## Done when

- First Load JS for `/` is materially lower than the 282 kB baseline, with the before
  and after numbers from `pnpm build` quoted in the Answer.
- Lighthouse's "Reduce unused JavaScript" finding on `/` is gone or materially smaller,
  and TBT has improved, measured with the 01 harness against production (map Notes, 2026-12-07 ruling).
- A signed-out load of `/` requests no Dashboard chunk. Verified in the network panel,
  not inferred from the import graph.
- A signed-in load still lands on the Dashboard with no new visible wait after the
  skeleton, and a bespoke tenant landing still renders. Both walked in a browser, and
  the Answer says which hosts were walked.
- Going offline still swaps to the Offline Catalogue, and the Answer states what was
  decided about loading it eagerly and why.

## Answer

Resolved 2026-12-08. Built in `6ce470d` (server shell plus a dynamic Dashboard chunk),
`bbf1197` (the `.cert-stage` backdrop held still on landing pages) and `3170958` (PostHog
starts at first interaction or 5 s on the public paths). Each line below says whether it
was walked or inferred.

- **First Load JS of `/`:** 288 to 277 kB on a local `pnpm build` (2026-12-07, before and
  after `6ce470d`), against the 282 kB baseline of the 2026-09-09 scan. Measured, local build.
- **TBT, mobile `/` median run, production:** 4,630 ms at baseline (`22b4a93`, host CPU
  benchmark 804) to 1,120 ms (`e35c7d9`, benchmark 1490) and 1,030 ms (`3170958`, benchmark
  834.5). The last pair is on comparable host load. Measured with the 01 harness
  (`../assets/2026-12-07-baseline/`, `-after/`, `-posthog/`); the drop is the sum of all
  three commits, not 02's chunk split alone.
- **"Reduce unused JavaScript", mobile `/`: not smaller, and the Done-when is not met as
  written.** Baseline flagged 28 KiB (PostHog `surveys.js` only); after `3170958` it flags
  79 KiB, all of it chunk `59ef1d6f-*.js` (89 KiB), which is the `posthog-js` SDK (274 KB
  file, 72 `posthog` identifiers; read 2026-12-08). The Dashboard never appeared in this
  finding, before or after. What changed is that the SDK still ships in the first load,
  statically imported by ten modules (`PostHogClient`, `ConvexClientProvider`, `SignIn`,
  `TenantContext` and others), while its start is now deferred past the Lighthouse window,
  so its bytes count as unused. Making it a lazy import is a separate change from 02's
  boundary and is left as a lead for whoever owns PostHog loading; not ticketed here.
- **Signed-out `/` requests no Dashboard chunk:** walked 2026-12-08 on production `0b9af06`,
  agent browser, incognito. The Dashboard is `9289-3180e347a80acc68.js` plus
  `5857.4e4190742433913d.js` (read off the production page chunk and webpack runtime); the
  resource timing record after 9 s held 27 scripts and neither of them.
- **Signed-in load lands on the Dashboard with no new wait:** walked 2026-12-07 by the human
  on `www.my-course.app` (production `e35c7d9`): skeleton HTML from the server, Dashboard
  with all 35 course cards after reload, no Landing.
- **Bespoke tenant landing still renders:** walked 2026-12-08 on `ywampotch.my-course.app`
  (the only registry entry), production `0b9af06`, agent browser signed out: the YwamPotch
  page and its sign-in form, server rendered, its own chunk 677 fetched, no Dashboard chunk.
- **Offline swap:** walked 2026-12-08 by the human on their phone, signed in, real airplane
  mode, production: the Dashboard, then on reopening offline the Offline Catalogue with his
  saved courses and not the marketing page, then one reload back to the Dashboard on
  reconnecting. Also simulated signed out by the agent on the ywampotch host the same day.
- **`OfflineHome` stays eager, decided 2026-12-08.** `public/sw.js` caches `/_next/static/*`
  cache-first but only once fetched. A lazy `OfflineHome` chunk is never fetched online, so
  the first offline boot would find it missing and the swap would fail exactly when needed.
  Eager, it rides in `app/page-*.js`, cached by every visit to `/`. Inferred from `sw.js`;
  the human's offline walk exercised the eager path, not a split one.
- **Quiet-hardware reading: out of scope for 02.** This workstation's CPU is the noise
  source; 07 owns the runner and its tolerance. Best readings here: 80 and 81 on `e35c7d9`,
  85 on `3170958`.
- **Out of scope, noted 2026-12-08:** the human remarked that the offline page's styling does
  not match the home page. Not restyled here; queued by the chief of staff as its own step
  (offline page styling to match the home page).
