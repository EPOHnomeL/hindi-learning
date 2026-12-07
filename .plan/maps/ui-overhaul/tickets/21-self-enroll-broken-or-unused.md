---
type: research
---
# Is free self-enroll broken, or just undiscovered

> `/wayfinder .plan/maps/ui-overhaul/tickets/21-self-enroll-broken-or-unused.md`

## Question

Ticket 14 found `enrollments` **empty** in production. ADR 0023's self-enroll
primitive has never granted anybody access, and the conditions existed:
`the-practice-of-prayer` and `india-prayer-journey-preparations` are both published
with no `listings` row, so any signed-in caller should have been able to join.

Pick one:

- **Broken.** The join path never worked, so zero rows says nothing about demand.
- **Undiscovered.** It works, but nothing in the catalogue invites a learner to use
  it. That is a flow fix, not a rail verdict.
- **Unwanted.** It works, it is discoverable, nobody wants it.

Trace it in the code (`convex/lib.ts` resolver, the `enroll` mutation, whatever
catalogue surface should offer it). A walked browser check on a free published Edition
beats reading, and CLAUDE.md wants the Answer to say which it had.

## Done when

The Answer names one of the three, with its evidence and whether that evidence was read
or walked. If broken, it names the break precisely enough to cut a fix ticket without
re-investigating.

## Ruled out

**Ruled out 2026-12-07: none of the three, because there is no join path to judge.**
Evidence **read, not walked**: the code and two ADRs. No browser check was made.

- **No `enroll` mutation exists, and nothing writes an `enrollments` row.** Grepping
  `convex/` and `src/` for an `enroll` export or `insert("enrollments"` finds only
  tests. `convex/enrollment.test.ts` says so itself: "The enroll *mutation* is issue
  13 - here rows are inserted directly". That mutation was never built.
- **It was replaced on purpose before this ticket was charted.** `4dd84e8`
  (2026-07-28, "free published editions read as viewer") made the publish the grant:
  `grantsFor` in `convex/grants.ts` gives every signed-in account `viewer` on any
  Edition returned by `freePublishedLangs` (`convex/publishedEditions.ts`: published,
  translation ready, no `listings` row), with no click and nothing stored. ADR 0024
  amends ADR 0023 to say exactly this ("no self-enroll click stands between a member
  and a free published course"), and ADR 0023's own status block now records
  "Nothing writes an `enrollments` row today".
- **So the empty table says nothing about demand or discoverability.** On the two
  courses ticket 14 named, a signed-in learner already reads as a Viewer if the
  Edition is published and unpriced; their reads would never touch `enrollments`.
  Whether those Editions are in fact published was not checked against production.

The table, the `enrolled` level and the resolver branch stay, per ADR 0024 point 7,
for the day a grant must outlive the owner's decision. If free-course reach is the
real question, ticket 13's replays or a PostHog query on `/courses/<slug>` reads by
non-owners answers it; that is not this ticket.
