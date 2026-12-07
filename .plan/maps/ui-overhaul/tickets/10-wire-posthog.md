---
type: task
blocked_by: [07, 09]
---
# Wire PostHog into the app, browser and the ITN handler

> `/wayfinder .plan/maps/ui-overhaul/tickets/10-wire-posthog.md`

## Question

The build. It decides nothing; it exists so ticket 13 has data to decide from.

Two SDKs, deliberately. **`posthog-js`** in the browser for pageviews, autocapture
and replay. **`posthog-node`** in the Convex `/payfast/notify` ITN handler for
`purchase_completed`, because purchase truth lands server-side and asynchronously and
a browser-only event under-counts sales. At around ten lifetime sales, missing two is
a large fraction of the evidence.

**Ticket 11 must be live in prod before replay is switched on there.** Nothing
structural enforces it, because the wiring ships fine with replay off. Build freely,
enable replay after 11.

(Updated 2026-12-07: that order was not kept. Session Replay was switched on
PostHog-side around 2026-09-03 (`de4d287` records it as "on and recording"), while
ticket 11's disclosure is still incomplete; see 11.)

## Todo

(Updated 2026-12-07: the browser half shipped on 2026-09-03, outside this map, via the
PostHog wizard: `9f482c9`, `fa0e000`, `fbe1bec`, `6ca4eda`, then `c2049dd` (2026-09-04,
source maps) and `7e0a06c` (2026-09-09, web vitals). The server half did not. Ticks
below are verified by reading the code.)

- [x] Bootstrap `posthog-js`, API host via the proxy `https://t.my-course.app` in front
      of `https://eu.i.posthog.com`. It lives in `src/app/PostHogClient.tsx`, mounted
      from `src/app/layout.tsx`, not beside `ConvexClientProvider`. **Masking is not
      as ticket 09 specifies**, because 09 was never decided: no recording options are
      passed, so replay runs on posthog-js defaults plus PostHog-side settings.
- [x] `identify()` on sign-in with the **Convex user id only**
      (`src/app/ConvexClientProvider.tsx`, `6ca4eda`); posthog-js aliases the prior
      anonymous id on the first identify. `posthog.reset()` runs before sign-out at all
      three sign-out sites.
- [ ] Add `posthog-node` to `convex/http.ts` plus `convex/payfast.ts`, firing
      `purchase_completed` on the **accepted** ITN path only, on the same distinct id.
      **Not built**: no server SDK in `package.json`, no server-side capture
      (`project-context.md`: "Browser only"). The browser has `checkout_card_started`
      and `checkout_eft_started` but no completion event.
- [x] Client key as a `NEXT_PUBLIC_` var in `env.js`: `NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN`
      and `NEXT_PUBLIC_POSTHOG_HOST`, both `.optional()`. No server key exists yet,
      since there is no server SDK.
- [x] Hand the user the exact `.env` lines to add. Never edit `.env`. (`.env.example`
      documents both.)
- [ ] Watch one of your own sessions back and verify the masking holds. No record that
      this was done.
- [ ] Confirm browser and ITN events land on the same person in the EU project.
      Blocked on the server half.

## Notes

Per-tenant subdomains use host-only cookies, so each subdomain gets its own PostHog
device id. That is expected; `tenant` on the event is what reunites them.

## Done when

Both sources are visible in the EU project and stitch to one person, replay is
recording with ticket 09's masking verified by watching your own session, and the
Answer records the env var names and where the bootstrap lives. Replay in prod stays
off until 11 has shipped.
