---
type: task
---
# Sign up for PostHog Cloud EU and provision the keys

> `/wayfinder .plan/maps/ui-overhaul/tickets/07-posthog-signup-eu.md`

## Question

HITL provisioning that the rest of the PostHog strand waits on. Nothing to decide.
Two settled facts, from grilling 2026-08-02, that this ticket must not get wrong:
**EU region** (fixed at signup, unmigratable, and the easier POPIA s72 story for a
South African user base) and **one project for all tenants** (tenancy is a property
and a group, per ticket 09).

## Todo

- [x] Sign up at <https://eu.posthog.com>. Confirm the **eu.** host before creating
      the account.
- [x] Create **one** project for the whole app, not one per tenant.
- [x] Record the project API key (`phc_...`) location and the API host
      (`https://eu.i.posthog.com`).
- [x] Create a **personal** API key as well; ticket 08 needs it.
- [ ] Record the plan's event and session-recording limits, so ticket 09 sizes the
      taxonomy against a real number.
- [ ] Wire nothing into the app. That is ticket 10, gated on 09 and 11.
      (Updated 2026-12-07: moot. The app was wired on 2026-09-03 by the PostHog
      wizard, outside this map; see ticket 10.)

## Done when

The EU project exists and the Answer carries the key locations, the API host, and the
plan limits.

## Answer

Provisioned outside this map, no later than 2026-09-03, when the PostHog wizard wired
the app against it (ticket 10); nobody came back to resolve this ticket. The exact
signup date is not recorded. Recorded 2026-12-07 from the repo, **verified by reading the code
and `docs/agents/project-context.md`**, not by opening the PostHog UI.

- **Region and project.** EU Cloud, **one** project, id `264778`, for every tenant
  (`project-context.md`, section "Analytics: PostHog"; the inbox link there is
  `eu.posthog.com/project/264778`).
- **Project key.** `NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN`, declared `.optional()` in
  `env.js` and documented in `.env.example`; the real value lives in the user's `.env`
  and in Vercel (Production and Preview).
- **API host.** `NEXT_PUBLIC_POSTHOG_HOST` is the managed reverse proxy
  `https://t.my-course.app` (since 2026-09-03, `fbe1bec`), which fronts the EU
  ingestion host `https://eu.i.posthog.com`. The UI host `https://eu.posthog.com` is
  hardcoded as `ui_host` in `src/app/PostHogClient.tsx`.
- **Personal key.** Ticket 08 turned out not to need one (the claude.ai connector is
  OAuth). A personal key slot does exist, `POSTHOG_API_KEY` (`phx_...`) plus
  `POSTHOG_PROJECT_ID`, for source-map upload in `next.config.js` (`c2049dd`,
  2026-09-04). Whether it is set in Vercel was not checked.
- **Plan limits: not recorded anywhere in the repo.** The reason to record them was so
  ticket 09 could size the taxonomy; the taxonomy shipped at nine small events, so the
  limits no longer gate anything here. PostHog's billing page is the place to read them
  if they ever matter.
