---
type: task
blocked_by: []
---
# A repeatable Lighthouse run, and the baseline every other ticket is measured against

## Question

**There is no Lighthouse harness in this repo.** `grep -ri lighthouse` over the tree on
2026-09-21 hits only `.next/` build artefacts (Next's own `htmlLimitedBots` regex) and
an unrelated skill description. So "optimise for a great Lighthouse score" currently has
no number in it, for any route, ever.

Every other ticket on this map claims to move a score. Without this one they each
resolve on "it should score better" rather than "it does", which is precisely the
distinction CLAUDE.md insists on. That is why all six are blocked by this ticket, and
why this is a prefactor rather than a fix: make the change easy, then make the easy
change.

Two things are already settled by the human at charter (2026-09-21) and are **not** to
be re-litigated in this session:

- **The target is a Vercel preview URL.** Not a local `next start`. Brotli, the CDN and
  the Vercel image optimizer exist only on the deploy, and a local build's absolute
  numbers read pessimistically enough to mislead. The harness takes a base URL so a
  preview, production or a tenant host can each be pointed at.
- **Four URLs, all ungated:** `/` signed out, `/terms`, `/privacy`, `/refunds`. No
  authenticated run, no cookie injection. Everything behind `AppGate` is client-rendered
  against Convex and scores a skeleton.

What to get right rather than guess:

- **Signed out means signed out.** `/` serves the Landing only to an unauthenticated
  visitor; signed in it is the Dashboard at the same URL, no redirect
  (`src/app/page.tsx`). A run that carries a session cookie scores the wrong page
  entirely and the report will not say so. Assert on something Landing-only before
  trusting a score.
- **The browser.** `playwright` is already a devDependency, so its Chromium is on disk
  and needs no new download. Prefer it to a second browser install.
- **Mobile, and say so.** Lighthouse's default preset is mobile with CPU and network
  throttling, and it is the right one here: the product's audience is mid-range Android
  phones on South African mobile data. Record which preset produced the baseline, since
  a desktop number is not comparable and someone will otherwise quote one at the other.
- **Run-to-run noise.** A single Lighthouse run against a URL over a real network is
  not a stable number. Establish how much it moves before ticket 07 tries to put a
  floor under it.

The baseline is the deliverable, not the script. It goes under the map's `assets/`
alongside the report JSON, and it is the "before" that tickets 02 to 06 each quote.
Capture it **before** any of them lands, because once 02 ships the comparison is gone.

## Done when

- One documented command produces Lighthouse reports for all four URLs against a given
  base URL, using Playwright's Chromium, without touching port 3000.
- The four category scores per URL are written into the Answer **and** into a dated
  asset under `../assets/`, with the raw report JSON committed beside it.
- The Answer states the Lighthouse version and preset used, and how much the scores
  moved across repeated runs of the same URL.
- The Answer confirms, with how it was checked, that `/` was scored signed out and
  rendered the Landing rather than the Dashboard.
- The Answer lists which specific audits failed per URL, since that list is what tickets
  02 to 06 are scoped against and a category score alone does not name them.

## Answer

Built and measured on 2026-12-07. The baseline of record is mobile, below; tickets 02 to
06 quote it as their "before".

**The command.** `pnpm lighthouse <baseUrl> [--runs 5] [--preset both|mobile|desktop] [--out .lighthouse]`
(`scripts/lighthouse.mjs`, commit `1ea3b55`). It runs Lighthouse 13.6.0 (a pinned
devDependency) through its CLI in Playwright's own Chromium (`chromium-1234`,
HeadlessChrome/158, Playwright 1.62.1), each run in a fresh temp profile, against
`/`, `/terms`, `/privacy`, `/refunds` under the given base URL. Nothing touches port
3000 unless you pass it as the base. Raw reports and a `summary.md`/`summary.json`
(median per category, min-max spread, failing audits of the median run) land in
`.lighthouse/` (gitignored); a baseline worth keeping is copied into this map's
`assets/`.

**What was measured, exactly.** `https://www.my-course.app`, which served Vercel
production deployment `dpl_3zVDwALk9F2FmtaYjiRDX8VSHjR2`, commit `22b4a93`, for the
whole run (checked with the Vercel MCP before and after; no newer production deploy
landed). 5 runs per URL per preset, 2026-12-07 between 07:39 and 08:02 UTC, from the
owner's Windows machine on a South African connection. Raw reports of each median run
and the summary are in `../assets/2026-12-07-baseline/`.

*Why production and not a preview URL, a deviation from the charter ruling that
should be read as such:* every deployment's unique `*.vercel.app` URL, preview or
production, sits behind Vercel SSO (it 302s to `vercel.com/sso-api`), and the only
ways through were a 23-hour public share link or a new protection-bypass secret on the
project, both outward-facing changes nobody asked for. The ruling's reason was "not a
local build": Brotli, the CDN and the image optimizer. Production is the same kind of
Vercel deploy and has all three. A future run against a real preview needs one of
those two unlocks; the harness itself is unchanged by it. Also found: the apex
`https://my-course.app/` answers `308` to `https://www.my-course.app/`, so the base URL
of record is `www`; a run against the apex would score the redirect too.

**Signed out, and how it was checked.** Two checks, both in the harness, both passed
on every run. (1) Before any scoring, `/` is loaded in a fresh Playwright context with
an asserted empty cookie jar, and the run aborts unless `section#get-started` renders;
that section only exists in the Landing, which `src/app/page.tsx` mounts under
`<Unauthenticated>`. It rendered with h1 "Turn dense books and notes into interactive
courses you'll actually finish." (2) Every `/` Lighthouse report is searched for that
h1 text and the run aborts if it is missing, so Lighthouse's own page load is checked,
not just Playwright's.

**Baseline, mobile preset (score of record).** Lighthouse's default mobile config:
simulated throttling, 150 ms RTT, 1.6 Mbps, 4x CPU slowdown. Median of 5, min-max in
brackets.

| URL | Performance | Accessibility | Best practices | SEO |
| --- | --- | --- | --- | --- |
| `/` | 50 (46-59) | 93 | 100 | 82 |
| `/terms` | 84 (74-88) | 95 | 100 | 90 |
| `/privacy` | 92 (76-93) | 95 | 100 | 90 |
| `/refunds` | 92 (77-95) | 95 | 100 | 90 |

Mobile `/` median run: FCP 1.4 s, LCP 4.5 s, TBT 4,630 ms (2,120 to 4,630 across runs),
CLS 0, Speed Index 5.4 s, server response 40 ms. The legal pages' LCP is 1.1 s on
every run; their whole performance loss is TBT.

Desktop (`--preset=desktop`), for reference only and **not comparable** to the
above: `/` 78 (43-99), `/terms` 92 (85-97), `/privacy` 99 (99-100), `/refunds` 90
(87-95); accessibility, best practices and SEO identical to mobile.

**Run-to-run noise (measured).** Accessibility, best practices and SEO did not move
at all across 40 runs. Performance did, a lot: up to 13 points on mobile `/`, 17 on
mobile `/privacy`, and 56 on desktop `/` (99 down to 43). Lighthouse's host CPU
`benchmarkIndex` swung from 315 to 2,585 over the same runs, and the worst scores sit
on the lowest indexes (desktop `/` run 5: index 315, score 43). That the noise is
host load (this machine runs the owner's dev server and other sessions) rather than
the network is *inferred* from that correlation, not proved. For ticket 07: the three
deterministic categories can carry a hard floor today; a performance floor cannot
come from a single run on a shared workstation and wants a median of several runs on
a quiet or dedicated runner.

**Failing audits per URL (measured, mobile median run; full lists with values in
`../assets/2026-12-07-baseline/summary.md`).** "Failing" means score below 0.9,
excluding manual, informative and not-applicable audits.

- **All four URLs:** `total-blocking-time`, `interactive`, `max-potential-fid`,
  `unused-javascript`, `legacy-javascript-insight` (57 KiB: a Next chunk plus PostHog's
  `posthog-recorder.js`, `surveys.js`, `conversations.js`, `web-vitals-with-attribution.js`
  from `t.my-course.app`), `duplicated-javascript-insight` (preact twice inside PostHog
  bundles), `cache-insight` (PostHog's `config.js`, 1 KiB), `render-blocking-insight`,
  `network-dependency-tree-insight`, `bf-cache` (`cache-control: no-store` on the
  document, and a WebSocket, i.e. Convex), accessibility `link-in-text-block`, SEO
  `meta-description`.
- **`/` only, on top:** `largest-contentful-paint`, `speed-index`, `bootup-time`,
  `mainthread-work-breakdown`, `lcp-breakdown-insight`, `forced-reflow-insight`,
  accessibility `color-contrast` (small `text-accent`/`text-soft` spans in the Landing's
  product mock), SEO `link-text` (one non-descriptive link to `/join`). Desktop `/` adds
  `image-delivery-insight`.

**What this settles in the map's fog (measured).** TTFB is not costing points: server
response was 40 to 50 ms on every legal page run, so the "legal pages stop being
dynamic" patch has no score behind it and is dropped. Tenant hosts were not measured;
the harness takes any base URL, so scoring one is `pnpm lighthouse https://<slug>.my-course.app`.
