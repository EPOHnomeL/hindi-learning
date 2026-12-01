# Guest sign-up and the Full course

<!-- Charted 2026-12-01. Pipeline-sized (spec + two tickets, one session), kept as
     a map so the decision and the build are on the record beside each other. -->

## Destination

A free course read signed out turns its readers into members, and an introductory
course sells the paid course it introduces. Shipped for `hearing-god-s-voice`
(ywampotch), the free eight-lesson introduction to `prophetic-school`, but generic
for any course. See [spec.md](spec.md).

## Notes

- **This map carries a build ticket**, stated here because wayfinder's default is
  plan-don't-do. Ticket 02 is the build.
- The approved prototype is [assets/prototype.html](assets/prototype.html), also
  published as an Artifact (https://claude.ai/artifact/AdtTz3BDb96TwZpvdrsfkF).
- **The link to the full course is data, not code.** Nothing names either slug.
  The owner picks the Full course in Course settings; until they do, and until
  that course is published AND priced, no Full course card renders.

## Decisions so far

- [01](tickets/01-prototype-the-invitation.md): what "the full course" means and
  how the first and last lesson invite a Guest, approved by the operator.
- [02](tickets/02-build-invitation-and-full-course.md): built and pushed.

## Not yet specified

- Whether the Full course card should also appear between lessons (it is on the
  first and last only).

## Out of scope

- Editing lesson HTML: published lessons are immutable, so all of this is reader
  chrome.
