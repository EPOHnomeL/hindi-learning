---
type: task
blocked_by: []
---
# Turn on field measurement, so the rest of this map is verifiable

## Question

Every number in the scan
([assets](../assets/2026-09-09-client-performance-scan.md)) came from a local
`pnpm build` on a developer machine on a developer connection. None of it is observed
against the devices and networks the learners actually use, which for this product means
mid-range Android phones on South African mobile data.

The consequence is not academic. Six build tickets on this map each claim an effect, and
without field data every one of them resolves on "it should be faster" rather than "it
is". That is the difference the repo's own conventions insist on elsewhere: evidence
over inference, and say which you had.

PostHog is already initialised and already captures exceptions
(`src/app/PostHogClient.tsx`), with source maps uploaded at build so client errors
symbolicate.

(Updated 2026-12-07: the instrumentation half is built. `7e0a06c` (2026-09-09) set
`capture_performance: { web_vitals: true }` in `src/app/PostHogClient.tsx`, with
`network_timing` deliberately left off, added no person property, and added a "How fast
the site is for you" bullet to `src/app/(legal)/privacy/page.tsx` in the same commit. All
three are still in the tree. What is NOT done is the baseline: no field reading of LCP,
INP or CLS has been written into this ticket or anywhere else under `.plan/`.)

**Turn it on, and record a before baseline while the tree is still unoptimised**, because
once ticket 02 lands the comparison is gone.

(Updated 2026-12-07: that window has closed. Tickets 02 to 06 were all built on
2026-09-09, the same day as `7e0a06c`, so there was never a field "before". The baseline
this ticket can still deliver is a current reading of the reader and the dashboard, which
is what [08](08-should-the-first-paint-come-from-the-server.md) is blocked on.)

The privacy commitment in `ConvexClientProvider.tsx` and on `/privacy` is load-bearing
and must not be weakened to do this: the only person property we send is the Convex user
document ID, no email and no name. Web vitals are page-level measurements and should need
nothing more, but confirm rather than assume, and if turning this on would send anything
else, say so in the Answer instead of shipping it.

## Done when

- LCP, INP and CLS arrive in PostHog from real sessions, without adding any person
  property beyond the Convex user document ID that is sent today.
- A **before** baseline is captured and written into the Answer: the reader route and the
  dashboard, at the percentiles that matter (not the mean), from enough real sessions to
  be worth quoting.
- The Answer states plainly whether `/privacy` needs a line changing. If it does, the
  change lands in the same commit, per the standing rule in that file's own comment.
