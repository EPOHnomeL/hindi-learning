# Lighthouse: the public front door scores like the product it sells

<!-- INDEX, not a store. Each unit lives in its own ticket; this map gists and
     links. Load once per session, zoom into tickets on demand. -->

Chartered 2026-09-21 from a request to "optimise the website for a great Lighthouse
score", after an investigation of the tree at `8d721a5`.

## Destination

The four **ungated** URLs (`/` signed out, `/terms`, `/privacy`, `/refunds`) score in
the green on all four Lighthouse categories against the production deploy
(`https://www.my-course.app`, see the 2026-12-07 ruling in Notes), and cannot silently
fall back out.

Done when tickets 01 to 06 are resolved and 07 holds the floor they reached.

Scope is fixed by one test: **would Lighthouse fire on it, on a URL a stranger can
open?** Bundle weight on the landing page, image encoding, accessible names, crawl
metadata and console errors all pass. The cold-start chain behind the auth gate does
not: Lighthouse scores a Convex skeleton there, and that surface belongs to
`perceived-performance` (see Out of scope).

## Notes

- **This map carries build tickets, deliberately.** wayfinder's default is
  plan-don't-do, and this is the Notes override the convention requires. 01 is a
  prefactor ("make the change easy, then make the easy change"); 02 to 07 are
  execution, each a tracer-bullet slice sized for one session.
- **Two rulings were taken from the human at charter time (2026-09-21), and neither is
  reopenable without them:**
  - **The score of record comes from a Vercel preview URL**, not a local
    `next start`. Brotli, the CDN and the Vercel image optimizer only exist on the
    deploy, and a local build reads pessimistically enough that its absolute numbers
    would mislead.
    **Superseded by the human on 2026-12-07:** the score of record comes from
    **production**, `https://www.my-course.app` (the apex 308s to `www`). This repo
    commits straight to `main` and every push deploys production, so a change in this
    map never gets a preview to score; production has the Brotli, CDN and optimizer the
    original ruling cared about. No Vercel protection-bypass secret is added: it would
    be a standing credential for a run nobody needs today. If 07 wants a pre-merge
    gate on PRs, that is where the secret gets decided.
  - **Authed surfaces are out of scope.** No cookie injection, no authenticated run.
- **Nothing here is scored yet.** The findings in the tickets are structural facts read
  off the tree, not audit output. Ticket 01 exists to produce the first real score, and
  every other ticket is blocked by it so that no fix lands before the number it claims
  to move has been observed once. (Updated 2026-12-07: 01 is resolved and the first
  real score exists; its Answer lists the failing audits per URL. The score of record
  came from production `www.my-course.app`, not a preview, because every unique
  `*.vercel.app` deploy URL sits behind Vercel SSO; the Answer says why and what a
  preview run would need.)
- **`perceived-performance` is the adjacent map and it was checked ticket by ticket on
  2026-09-21 so nobody merges the two.** It was chartered 2026-09-09 from a measured
  build scan and already owns: font preload weight (02), the reader's three serial
  round trips (03, 05), optimistic writes (04, 09), the message catalogue (07), the
  dashboard's pop-in (06), field web vitals (01) and server-side first paint (08).
  **None of that is repeated here.** If a Lighthouse finding lands on one of those,
  it belongs on that map, not this one.
- **Three claims on that map are stale as of 2026-09-21**, noted here because a session
  working this map will read it and be misled. They are *its* to fix, not this map's.
  Ticket 01 there asks for `capture_performance`, which `src/app/PostHogClient.tsx`
  already sets. Ticket 02 asks for `preload: false`, which `src/app/layout.tsx` already
  has on both escape-hatch faces. Ticket 03 states there is no `loading.tsx` anywhere
  in `src/app`, but `(app)/courses/loading.tsx` and `share/loading.tsx` both exist. All
  three tickets are still open. Built is not resolved, and an unresolved ticket sitting
  over built code is exactly the trap CLAUDE.md's "verify the claim" section is about.
  (Updated 2026-12-07: fixed on that map. Its 01 and 02 now record what is built and
  what is still owed (a field reading; a human walk of a Hindi load), and its 03 to 06
  carry Answers recording the 2026-09-09 builds. This bullet is history, not a live
  warning.)
- **Skills per session:** `/implement` with `/tdd` and a `/ponytail` posture. `pnpm
  typecheck` is the cheap whole-repo verification and needs no dev server. **Never
  start or stop a dev server**; the user runs their own on port 3000.
- **Ticket 04 wants a human at a keyboard**, not a green audit. axe catches a missing
  accessible name; it does not catch a control that is reachable but lands focus
  somewhere nonsensical.

## Decisions so far

<!-- one line per resolved ticket: gist + link -->

- [01, the harness and the baseline](tickets/01-a-repeatable-lighthouse-run-and-a-baseline.md):
  `pnpm lighthouse <baseUrl>`; mobile baseline 2026-12-07 on production `22b4a93`:
  `/` 50/93/100/82, `/terms` 84/95/100/90, `/privacy` and `/refunds` 92/95/100/90
  (perf/a11y/BP/SEO). Only performance is noisy run to run.
- [06, best practices and the console walk](tickets/06-best-practices-to-100.md):
  BP already 100 everywhere; signed-out cold loads of all four URLs walked 2026-12-08 with
  0 console errors; source maps go to PostHog only (`.map` 403), the audit still passes;
  CSP not built (informative, zero points).
- [03, the founder photo](tickets/03-the-public-images-weigh-what-they-render.md):
  only finding was desktop `/` "increase compression" (7 KiB); `founder.png` 2,346,006 B became
  `founder.jpg` 148,823 B (1024x768, same left crop) served at q60, 17,178 B at w=384; production
  re-score 2026-12-08 shows no image finding on any URL. Face framing confirmed by Jonathan.
- [02, the landing stops shipping the signed-in app](tickets/02-the-landing-page-stops-shipping-the-signed-in-app.md):
  Dashboard is a dynamic chunk behind a server cookie check; First Load JS 288 to 277 kB (local);
  mobile `/` TBT 4,630 to 1,030 ms on production; no Dashboard chunk signed out, ywampotch landing and
  signed-in offline swap walked 2026-12-08; `OfflineHome` stays eager. Unused JS grew, now the posthog-js SDK.
- [07, the floor holds](tickets/07-the-score-cannot-silently-regress.md):
  GitHub Actions scores production after every deploy and weekly (mobile, median of 3); a11y/BP/SEO
  below 100 or bytes over budget +2% fail, performance only warns 10 under; floor from production
  `0b9af06` in `scripts/lighthouse-budget.json`; no PR gate, no bypass secret. Failure demonstrated locally.
- [08, posthog-js loads when analytics starts](tickets/08-the-analytics-sdk-loads-when-analytics-starts.md):
  the SDK is a dynamic import behind a `posthog` wrapper that holds calls until it lands; First Load JS of
  `/` 278 to 190 kB (local); production re-score and tightening `/`'s byte budget wait on the push.

## Not yet specified

<!-- fog patches: named, but not yet sharp enough to be a ticket -->

- **Whether a tenant host scores the same as the bare domain.** Every route is dynamic
  because the root layout resolves the tenant from `Host`, a tenant may ship a bespoke
  landing (`src/app/_landing/registry.ts`) and its own uploaded logo at an arbitrary
  aspect. So there is not one landing page to score, there are as many as there are
  tenants, and the worst one is the real number. 01's harness takes one base URL per
  invocation, so a tenant can be scored by hand; no tenant has been scored yet (as of
  2026-12-07), and whether one should join the score of record is undecided.

## Out of scope

- **Every authenticated surface.** Ruled by the human at charter, 2026-09-21. The
  dashboard and the reader are client-rendered against Convex behind `AppGate`, so
  Lighthouse scores a skeleton; the real cost there is the cold-start chain, which is
  `perceived-performance` 01, 06 and 08.
- **Everything `perceived-performance` already owns.** See the Notes for the
  ticket-by-ticket list.
- **The token-gated routes' SEO.** `/share/[token]`, `/certificate/[token]` and
  `/poster/[token]` all set `robots: { index: false, follow: false }` deliberately
  (ADR 0013: the token is the credential and must not be indexed or leaked via
  `Referer`). Their SEO score is moot by design and must stay that way.
- **Backend read amplification and the Convex bill.** `technical-foundation`'s subject.
  Invisible to Lighthouse on a public route, which asks no authed query.
- **The PWA category.** Lighthouse removed it in v12. The service worker and the
  manifest are `installable-app`'s subject and no score depends on them.
- **Replacing the skeletons, the motion vocabulary or `useMutationRun`.** They are the
  part that already works.
