---
type: task
blocked_by: [01]
---
# Build the invitation, the carry-over and the Full course card

## Question

Build the spec: the server offer and flags, the owner's picker, the Guest cards and
sign-in sheet, the progress carry-over, and the Full course card in both readers.

## Done when

Shipped to `main`, tests green, and `hearing-god-s-voice` can be pointed at
`prophetic-school` from Course settings.

## Answer

Built 2026-12-01. Evidence is tests and code reading, NOT a browser walk: no dev
server was running, and the prod data (is `prophetic-school` priced?) could not be
read from the session.

- Server: `convex/fullCourse.ts`, `catalogue.setFullCourse` /
  `fullCourseChoices`, `topics.fullCourseId`, new fields on `publicCourse` and
  `courseHeader`. Tests: `convex/fullCourse.test.ts`.
- Reader: `CourseInvite.tsx` (cards, sheet), `guestCarry.ts` (+ test),
  `GuestCarryLanding.tsx`, wired into `PublicReader.tsx` and `ArtifactView.tsx`.
- Owner: "Full course" picker in Course settings.
- Strings in all six languages under `Invite` and `CourseSettings`.

**Still to do by hand on prod:** in `hearing-god-s-voice`'s Course settings, set
Full course to Prophetic School. The card then shows only once `prophetic-school`
is published and has a price.
