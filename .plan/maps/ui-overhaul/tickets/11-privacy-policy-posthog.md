---
type: task
blocked_by: [09]
---
# Disclose PostHog in the privacy policy

> `/wayfinder .plan/maps/ui-overhaul/tickets/11-privacy-policy-posthog.md`

## Question

**This is the gate, not paperwork.** The no-banner stance (2026-08-02) rests on two
things being true: the masking is real (ticket 09) and the policy says what is
happening. `src/app/(legal)/privacy/page.tsx` is already POPIA-framed and already
speaks about operators, so this is an addition in its existing voice, not a rewrite.

## Todo

(Updated 2026-12-07: the page was rewritten for analytics on 2026-09-03, `cbd97a3`
"docs(legal): say what the analytics actually collect", and again on 2026-09-09,
`7e0a06c`, for web vitals; "Last updated: 9 September 2026". Verified by reading
`src/app/(legal)/privacy/page.tsx`, not by loading prod.)

- [ ] Name **PostHog as an operator** processing personal information on the app's
      behalf. **Deliberately not done by name**: since `3e7e66a` (2026-07-16) the page
      describes processors by category under POPIA s18, PayFast excepted, and the
      analytics vendor appears as "a product analytics and error-monitoring provider".
      Whether that satisfies this item is a human call.
- [ ] Say **session recordings are captured**, in plain language, and mirror ticket
      09's masking exactly. **Understated today**: the page says only that "when
      something breaks" a "record of what the page was doing" is kept, with typed input
      hidden. Replay records sessions generally, not only on breakage
      (`project-context.md`: "Session Replay is on and recording ... if `/privacy`
      doesn't say so, it should").
- [x] State the **cross-border transfer** to PostHog Cloud in the EU, per POPIA s72.
      "Their servers are in Europe", plus the general "outside South Africa" line.
- [x] State that an internal account identifier alone identifies a person. No email,
      name or phone. ("We do not send them your name or your email address"; "We send
      an account number and nothing that names you".)
- [ ] Give an **objection route**, since there is no banner offering one up front.
      **Missing**: "Your rights" offers access, correction and deletion by email, but
      no right to object to analytics or recording.
- [ ] Ship it to **prod**, before ticket 10 enables replay there. Replay was already
      on by 2026-09-03, so the ordering this item protects has already been missed.

## Notes

Two known problems live on this page and belong to other maps. Leave them
deliberately rather than discovering them twice: the hardcoded "My Course" and
`support@my-course.app` (whitelabel map) and the English-only legal pages
(app-language-i18n). The second has a practical edge here: a non-English-reading
learner is recorded on the strength of a disclosure they cannot read.

## Done when

The privacy page discloses the operator, the recordings, the masking, the EU transfer
and the objection route, matching ticket 09 exactly, and it is live in prod.
