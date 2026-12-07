---
status: accepted
---

# Guided publish is one atomic, owner-only mutation

Decided 2026-12-07.

An owner takes one Edition live from a guided Publish dialog that asks four
plain questions (is the course finished, who can open it, free or paid, review)
and sends the answers to one mutation, `catalogue.publishEdition`. It does not
replace the Sharing tab's four separate switches. It sits on top of them.

## Context

Four independent switches make a course live today, each its own mutation with
its own gate:

- Mark as done: `content.authoring.endCourse` (course-wide `topics.status`).
- Listed: `catalogue.setEditionPublished` (the `publishedEditions` row, ADR 0024).
- Public link: `shares.setEditionPublic` (`topics.publicToken` for English, a
  `publicLinks` row otherwise).
- Price: `market.setEditionPrice` / `clearEditionPrice` (the `listings` row).

Driving them as four client calls means a refusal on the third leaves the first
two applied, and three of the four refused with a plain `Error`, whose message a
production deployment redacts, so the owner saw a generic failure or nothing.

## Decision

- **One transaction.** `publishEdition` takes the whole desired state of one
  Edition: `markDone`, `listed`, `publicLink` booleans and
  `price: "keep" | "free" | { amount, usdAmount?, eurAmount? }`. A Convex mutation
  is one transaction, so any throw rolls back every write.
- **Owner-only**, through `requireOwnedTopic`, exactly like each switch. Admin,
  Editor and tenant admin have no path, as before.
- **Shared writers, not copies.** Each existing mutation was split into its guard
  plus a writer helper (`markCourseDone`, `writeEditionPublished`,
  `writeEditionPublicLink`, `writeEditionPrice`, `removeEditionPrice`, and
  `tenantFlagOn` behind `assertTenantFlag`). Both paths call the same writers, so
  the guided path can never be looser than the toggles; the writers keep their own
  checks as the backstop.
- **Tagged prechecks.** Before any write the mutation throws a `ConvexError` tag
  (`edition-not-ready`, `not-started`, `no-lessons`, `needs-done`, `selling-off`,
  `not-seller`, `no-payout-details`, `bad-price`, `links-off`), which survives
  production redaction and the dialog maps onto copy.
- **A live link is never re-minted.** `writeEditionPublicLink(true)` always mints,
  which is how Sharing's Regenerate works. The mutation compares the current link
  with the desired one and calls the writer only on a difference. Rotating stays a
  Sharing tab act.
- **`markDone: false` never reopens.** Reopen stays in Course settings.
- **`price: "keep"` touches no listing.** The ZAR writer writes the regional
  USD/EUR amounts unconditionally, so omitting them clears them. The dialog does
  not edit regional prices; it sends `"keep"` when the Rand amount is unchanged
  and carries the existing regional amounts when it changes.
- **No new semantics.** Listing and a Public link still need no completion; only a
  price does, and `markDone: true` in the same plan satisfies it (the topic is
  re-read after the status write). ADR 0024 and ADR 0015 are unchanged.

## Consequences

- The manage route has two ways to change the same state: the guided dialog and
  the Sharing toggles. Both read the same reactive query, so they cannot drift.
- `translate.editions` also reports `status`, `lessonCount` and
  `publicLinksAllowed`, so the dialog has one source for course status.
- A priced but unlisted Edition is still buyable by its address, because checkout
  ignores the publish row. The dialog counts priced as live and its Take offline
  confirm offers to stop selling.
