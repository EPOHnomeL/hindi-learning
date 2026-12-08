---
type: task
blocked_by: [01]
---
# Best Practices to 100 on the four public routes

## Question

The Best Practices category is the one whose failures are usually symptoms of something
real: a console error on a cold load is a bug a stranger is hitting, and a failed request
is a wasted round trip on the critical path.

Nothing is measured yet, so **01's failed-audit list is the scope.** What the tree
suggests will show up, read on 2026-09-21:

- **Console errors and failed requests on a signed-out cold load.** The landing page
  mounts PostHog (`PostHogClient`), registers the service worker
  (`RegisterServiceWorker`), and `Landing.tsx` renders an `Image onError` fallback for
  the founder portrait. `dropFramelessNetworkRejection` exists in
  `src/lib/posthogBeforeSend.ts` specifically because frameless unhandled network
  rejections "recur on every flaky connection", which says such rejections are real and
  routine. (Updated 2026-12-07: that quote is from the comment at the `before_send`
  wiring in `src/app/PostHogClient.tsx`, not from `posthogBeforeSend.ts`, whose own
  comment names the causes: an aborted fetch on lesson navigation and a service worker
  `Response.error()`.) Suppressing them in error tracking does not stop Lighthouse seeing them in
  the console.
- **The CSP audit.** `src/app/layout.tsx` emits two inline `script
  dangerouslySetInnerHTML` blocks and one inline `style id="tenant-theme"`. The inline
  style is load-bearing: the tenant palette is baked in pre-paint so a tenant host never
  flashes the default skin. So this is not "remove the inline code", it is "make a CSP
  that permits exactly these", which means nonces, which means deciding whether that is
  worth a point. **It may not be.** Ruling it out with a reason written down is a valid
  outcome for this bullet, and better than a nonce pipeline nobody maintains.
- **Source maps.** `withPostHogConfig` uploads browser source maps at build, gated on
  `POSTHOG_API_KEY` and `POSTHOG_PROJECT_ID` being present. Lighthouse has a "Missing
  source maps for large first-party JavaScript" audit. Whether the production deploy has
  those secrets set decides whether this passes, and that is worth knowing either way.
- **Third-party cookies and deprecated APIs.** PostHog is the only third party on the
  public path. Check what it sets and what it calls.
- **Image aspect ratio.** The founder portrait is `fill` inside an `aspect-square` box
  with `object-cover`, which should pass; 01 will say.

The service worker deserves its own caution. `public/sw.js` is hand-rolled, three rules,
and the comment block is explicit that rule 2 (network-first navigations, falling back to
a cached `/`) is "the deploy-safety mechanism, not a preference", and that `VERSION` must
be bumped on any change to the file. **A Best Practices fix is not a reason to touch that
file.** If one appears to be, it is a different ticket on `installable-app`.

**Measured by 01 (2026-12-07): Best Practices is already 100 on all four URLs**, on
every one of 40 runs. So none of the audits guessed at above fired, the CSP and source
map audits included, at least not as scored failures. What this ticket still owes is
its Done-when's walked claims: the console-open cold load of each URL, and the source
map statement.

## Done when

- The Best Practices category scores 100 on all four public URLs with the 01 harness, or
  the Answer names each remaining point and why it was deliberately not bought. The CSP
  audit is the expected candidate for the latter.
- A signed-out cold load of each of the four URLs produces no console error and no failed
  request, walked with the console open. Any error found is fixed at its cause, not
  silenced.
- The Answer states whether the production deploy uploads source maps, and therefore whether
  that audit passes in the environment being scored.
- `public/sw.js` is unchanged, or the Answer explains why it had to change and confirms
  `VERSION` was bumped.

## Answer

Resolved 2026-12-08 against production `https://www.my-course.app` at `6a74c12`.
Nothing needed fixing, so there is no code change. `public/sw.js` is unchanged (last
touched `e582163`, 2026-09-07).

**Score (from 01's files, not rerun).** Best Practices is 100 on all four URLs, mobile
and desktop. `.plan/maps/lighthouse/assets/2026-12-07-04-production/` shows
`errors-in-console`, `third-party-cookies`, `deprecations` and `inspector-issues` all
passing, and `valid-source-maps` passing with no scripts flagged. `csp-xss` reports "No
CSP found in enforcement mode", but it is `informative`, so it costs no points.
**The CSP is deliberately not built**: a nonce pipeline for the inline theme style and
the two inline scripts in `src/app/layout.tsx` would buy zero score and add upkeep.

**Console walk (walked).** T3 browser, Incognito profile, signed out, 1280x800. Before
each load I unregistered the service worker and cleared Cache Storage, local and session
storage, and cookies. The HTTP disk cache can't be cleared from the page, so it was not.
Each load was given about 12 s, enough to pass PostHog's 5 s deferral, with a scroll to
the bottom and back. The tool's console capture was proven with a deliberate
`console.error` probe, which it caught.

| URL | Console errors | Failed requests (Resource Timing, non-2xx/3xx) | Requests |
|---|---|---|---|
| `/` | 0 | 0 | 43, founder portrait decoded (`naturalWidth` 256) |
| `/terms` | 0 | 0 | 34 (10 PostHog via `t.my-course.app`) |
| `/privacy` | 0 | 0 | 35 (11 PostHog) |
| `/refunds` | 0 | 0 | 35 (11 PostHog) |

The only hosts contacted are `www.my-course.app` and the first-party PostHog proxy
`t.my-course.app`. The cookies set are `hindi_lang` and PostHog's first-party
`ph_..._posthog`, with no third-party cookies.

Two things showed up that are not console errors. Neither was fixed:

- **Warnings: "preloaded using link preload but not used within a few seconds"** for
  the four Spectral latin faces (400 and 600, normal and italic,
  `*-s.p.woff2`), after loads of `/`, `/terms` and `/refunds`. These are warnings, which
  `errors-in-console` does not count. Font preload weight is `perceived-performance`
  02's subject (see this map's Notes), so it is left to that map.
- **An `ERR_ABORTED` twin of a Next prefetch on `/refunds`.** On both `/refunds` loads,
  the RSC prefetch of `/privacy?_rsc=` and of `/?_rsc=` each logged a 200 and a
  `net::ERR_ABORTED` with the same timestamp. The `/terms?_rsc=` prefetch did not. The
  200 delivers the payload, nothing reaches the console, and Resource Timing records no
  failure. The cause is **not pinned**, and two candidates are ruled out by test. It is
  not Next's own abort in `fetch-server-response.js`, which fires only on `pagehide`, and
  the page never unloaded. It is not the service worker's rule 3 fall-through either: a
  hand-sent `/privacy?_rsc=` and `/robots.txt` from the same controlled page both logged a
  clean single 200. Fixing this at its cause would mean digging into Next 15.5.19's link
  prefetch, and that is not worth it for a request that succeeds. Turning off prefetch on
  these links would only silence it, and that is not done either.

**Source maps (verified by curl and the reports, not walked).** The production build
does upload browser source maps to PostHog. Thread 1 recorded this from the 2026-12-07
deploy log as "57 chunk(s) uploaded", with 187 symbol sets in PostHog. That upload is
gated on `POSTHOG_API_KEY` and `POSTHOG_PROJECT_ID` in `next.config`. The maps are **not
public**: the three largest chunks carry no `sourceMappingURL`, and their `.map` URLs
return 403. So stack traces symbolicate in PostHog and nowhere else.
Lighthouse's `valid-source-maps` audit still passes in the environment being scored. It
flags no script, and its weight in the Best Practices category is 0. One part of this is
**inferred, not checked**: why no script is flagged. Lighthouse only demands maps for
large first-party scripts, and the biggest chunk here is about 92 KB over the wire.
