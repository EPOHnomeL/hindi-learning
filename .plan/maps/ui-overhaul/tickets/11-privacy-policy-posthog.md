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
- [x] Say **session recordings are captured**, in plain language. Done 2026-12-07,
      `45a43ab`: a "Recordings of your visits" item says every visit and every page is
      recorded, typed input is masked, page text is not (so a name or email a page
      displays can appear), and recordings are deleted after 30 days. Verified that day
      against PostHog project 264778 settings (`maskAllInputs` only, no URL blocklist,
      console logs on, 30-day retention) and `session_replay_events` (305 recorded
      sessions in the prior 30 days, /admin and checkout among them). **"Mirror ticket
      09's masking exactly" is still open**: 09 has not decided its exclusions, so the
      page describes today's masking, and has to change when 09 lands.
- [x] State the **cross-border transfer** to PostHog Cloud in the EU, per POPIA s72.
      "Their servers are in Europe", plus the general "outside South Africa" line.
- [x] State that an internal account identifier alone identifies a person. No email,
      name or phone. ("They know you by an account number: we do not send them your name
      or your email address", reworded 2026-12-07 to add that a recording can still show
      either where a page displays it.)
- [x] Give an **objection route**. Done 2026-12-07, `45a43ab`: "Your rights" now has
      a POPIA s11(3) objection paragraph, by email to the support address, promising
      deletion of the account's usage data and recordings. **There is no in-app opt-out**
      (no `opt_out_capturing` call, no `respect_dnt`), and the page says so in as many
      words rather than inventing one. Whether to build one is open; it overlaps 09's
      Do Not Track question.
- [ ] Ship it to **prod**, before ticket 10 enables replay there. Replay was already
      on by 2026-09-03, so the ordering this item protects has already been missed. As
      of 2026-12-07 the corrected wording is committed on `main` (`45a43ab`) but not
      pushed, and not seen live.

## Notes

Two known problems live on this page and belong to other maps. Leave them
deliberately rather than discovering them twice: the hardcoded "My Course" and
`support@my-course.app` (whitelabel map) and the English-only legal pages
(app-language-i18n). The second has a practical edge here: a non-English-reading
learner is recorded on the strength of a disclosure they cannot read.

The same commit replaced the shared-code (Seat) section's nickname-and-PIN text:
/join has asked for name and surname, with no PIN, since 2026-08-27 (`238c0b1`). The
operator chose to leave out a sentence warning that anyone holding the code can enter
a place by typing the member's name. `src/app/(legal)/terms/page.tsx` still describes
a nickname and a PIN and was not touched.

## Done when

The privacy page discloses the operator, the recordings, the masking, the EU transfer
and the objection route, matching ticket 09 exactly, and it is live in prod.
