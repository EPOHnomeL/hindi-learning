---
type: task
blocked_by: [02]
claimed_by: cos-step-12
claimed_at: 2026-12-08T19:30:53+02:00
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
- A unit test shows a call made after start but before the SDK arrives is delivered once it
  arrives, and a call before start is not.
- The 07 byte budget for `/` is either lowered (if its floor file says floors are lowered by
  hand when a win lands) or the new number is noted for Jonathan.
