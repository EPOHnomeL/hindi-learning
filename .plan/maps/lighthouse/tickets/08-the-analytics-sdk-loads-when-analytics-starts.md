---
type: task
blocked_by: [02]
---
# The analytics SDK loads when analytics starts

## Question

02's Answer found that mobile `/` "Reduce unused JavaScript" grew from 28 to 79 KiB after
`3170958`, all of it chunk `59ef1d6f-*.js`, the `posthog-js` SDK. `3170958` deferred PostHog's
*start* on the four public paths to the first interaction or 5 s after load, but the SDK is
still a static import of ten modules (`PostHogClient`, `ConvexClientProvider`, `global-error`,
`SignIn`, `TenantContext`, `ArtifactView`, `CheckoutPage`, `JoinPanel`, `RedeemPanel`,
`SettingsPage`; `posthogBeforeSend` imports only a type), so its bytes ship in the first load
and Lighthouse counts them as unused.

Make `posthog-js` a dynamic import that is fetched when the deferred start fires, with one
thin wrapper in `PostHogClient.tsx` so the importers call the wrapper rather than each
importing the SDK, and every existing capture, `captureException`, `identify` and `reset` call
keeps working.

## Done when

- No module on the public routes imports `posthog-js` statically (type imports aside).
- First Load JS for `/` from `pnpm build`, before and after, is quoted in the Answer.
- A unit test shows the SDK is not loaded before start, and a call made after start but
  before the SDK arrives is delivered once it arrives. (Reworded 2026-12-08 while building:
  the call sites already gate on `isPostHogInitialized()`, so the wrapper only has to hold.)
- The 07 byte budget for `/` is either lowered (if its floor file says floors are lowered by
  hand when a win lands) or the new number is noted for Jonathan.

## Answer

Built 2026-12-08 in `ce369d9`. Measured on a local build and in unit tests; **not** walked in
a browser and **not** scored on production yet (that needs a push, which waits on Jonathan).

- **How.** `src/app/PostHogClient.tsx` now imports `posthog-js` as a type only. `initializePostHog()`
  sets the started flag, then `import("posthog-js")`, runs the same `init` config, and flushes the
  ready queue. It exports a `posthog` wrapper (`capture`, `captureException`, `identify`, `reset`,
  the four methods the app calls) whose calls wait in that queue until the SDK is in. The nine
  importers swapped `import posthog from "posthog-js"` for the wrapper, one line each; no call
  site changed. `isPostHogInitialized()` now means "started", so the existing gates behave as
  before and calls made while the chunk downloads are held instead of lost.
- **First Load JS of `/`: 278 kB to 190 kB.** Measured, local `pnpm build`, before on `b72f781`,
  after on the working tree that became `ce369d9`. `/terms` and `/refunds` 106 kB both times;
  `/privacy` 102 to 103 kB (the wrapper is a few hundred bytes more in the layout; not chased).
- **The SDK is an async chunk now.** Measured from `.next/app-build-manifest.json`: no route's
  chunk list references `e9f7b18f.05e40f64c7d9a620.js` (277,625 B raw, 165 `posthog` matches);
  only the webpack runtime names it. Before, 07's demo output listed it as `e9f7b18f-*.js`, an
  initial chunk on `/`.
- **Tests.** `src/app/PostHogClient.test.ts`, written red first: the SDK is not imported before
  start; calls after start but before arrival are delivered once, after `init`; calls after
  arrival go straight through and a second start does not re-init. Full suite: 1,546 pass, 1
  fails (`convex/translate.test.ts`, "owner reads a translated Edition"), which fails the same
  with this change stashed, so it predates 08. `convex/routine.test.ts` failed once and passed
  on rerun.
- **The 07 byte budget is not changed.** `scripts/lighthouse-budget.json` says its numbers are the
  achieved median of a production run and says nothing about lowering them by hand when a win
  lands, and this win has no production run yet. Inferred, not measured: script bytes on `/`
  should fall by roughly the SDK's transfer size (02's Answer put the production chunk at 89 KiB),
  from the 307,427 B budget toward 220 KB. **For Jonathan:** after the push, the post-deploy
  Lighthouse run's `summary.json` gives the real figure; tighten `/`'s `script` and `total` to it,
  with `source` pointing at that run, or the 2% guard on `/` stays about 89 KB loose.
- **Trade-off, inferred from the code, not observed.** On a page where analytics has not started,
  `global-error.tsx` now has to fetch the SDK chunk before it can report, and under deploy skew
  (the case it handles) that fetch can fail too, and the 250 ms beat before its reload may not
  cover the download. Routes outside the four deferred paths start analytics at mount, so there
  the SDK is usually already in by the time anything throws.
- **Not done here:** the Lighthouse "Reduce unused JavaScript" figure on production `/` (28 then
  79 KiB in 02) has not been re-scored; the next post-deploy 07 run is the measurement.
