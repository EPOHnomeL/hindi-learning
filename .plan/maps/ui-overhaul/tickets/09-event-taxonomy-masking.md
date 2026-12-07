---
type: grilling
---
# Event taxonomy and the session-replay masking policy

> `/wayfinder .plan/maps/ui-overhaul/tickets/09-event-taxonomy-masking.md`

## Question

What PostHog is allowed to see, and what it is asked to record. Decidable cold,
before the account exists, and both 10 and 11 consume it.

**The frame, settled 2026-08-02 and not reopened here:** no consent banner. POPIA has
no cookie-consent rule and first-party analytics on your own service rests on
legitimate interest, so **the masking policy is the protection**. Weak masking, weak
stance.

Decide:

- **Masking.** Default is mask all text inputs, never a per-field allowlist, which
  fails open the next time someone adds a field. Which surfaces are excluded from
  recording **entirely**? Checkout and `/admin` were named in grilling. What about
  the authoring composer, which may hold unpublished course content, and the
  certificate and share routes?
- **Do Not Track.** Honoured. Say how, in `posthog-js` config terms.
- **The event list.** Naming convention plus the minimum set that answers "where is
  this clunky": sign-up, first lesson, checkout. Resist a wide taxonomy. At around
  ten lifetime sales the value is replay, and every extra event is quota spent for
  nothing.
- **Sampling.** 100% of sessions, against ticket 07's plan limits. Sampling would be
  actively harmful here; you want every session.
- **Identity.** `identify()` carries the Convex user id only, no email, name or phone.
  Confirm which non-PII properties ride along beyond `tenant` and `isAnonymous`.
- **Tenancy.** `tenant` as both event property and PostHog group, so breakdowns by
  tenant work natively.

## What the code already settled (Updated 2026-12-07)

This ticket was never grilled, but PostHog was wired on 2026-09-03 (`9f482c9` and the
commits after it, see ticket 10), so half of these decisions were made by the build.
Verified by reading the code; nothing below was checked in the PostHog UI.

- **Event list: decided by the build.** Nine events, all `snake_case`
  `object_action`, no PII properties: `auth_password_submitted`,
  `auth_password_succeeded`, `auth_google_started` (`SignIn.tsx`),
  `access_code_join_submitted` (`JoinPanel.tsx`), `voucher_redeemed`
  (`RedeemPanel.tsx`), `checkout_card_started`, `checkout_eft_started`
  (`CheckoutPage.tsx`), `quiz_answered`, `lesson_completed` (`ArtifactView.tsx`).
  Plus autocapture, pageviews, web vitals and exception capture from
  `src/app/PostHogClient.tsx`. `project-context.md` says eight; the ninth,
  `auth_password_succeeded`, arrived with `9a28a2d` (2026-09-18).
- **Identity: decided, and stricter than asked.** `posthog.identify(user.id)` in
  `src/app/ConvexClientProvider.tsx` with **no** person properties at all, not even
  `tenant` or `isAnonymous` (`6ca4eda`, 2026-09-03).
- **Still open, and not in code:**
  - **Masking.** No `session_recording` or masking option is passed to
    `posthog.init`, so replay runs on posthog-js defaults (inputs masked) plus whatever
    is set PostHog-side. Replay is on (`project-context.md`). **No surface is excluded
    from recording**: not checkout, not `/admin`, not the authoring composer.
  - **Do Not Track.** Not configured (`respect_dnt` appears nowhere in `src`).
  - **Tenancy.** No `tenant` event property and no PostHog group is set anywhere;
    only the per-host `$host` separates tenants.
  - **Sampling.** Set PostHog-side if anywhere; nothing in code.

So the remaining decision is narrower than the list below: the masking exclusions,
DNT and the tenant group. Ticket 11's disclosure has to match whatever lands.

## Done when

A written masking policy and event list precise enough that 10 is implementable
without reopening any of it, and 11 can state plainly what is collected.
