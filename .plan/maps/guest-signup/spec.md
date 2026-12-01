# Spec: Guest sign-up and the Full course

Agreed with the operator on 2026-12-01 against the prototype in
[assets/prototype.html](assets/prototype.html).

## What "the full course" means

Two things, and both are on screen:

1. **The same course, in the reader's own account.** A free, listed Edition reads
   in full for every signed-in account at `/courses/<slug>` (`convex/grants.ts`
   `freePublishedLangs`), so the invitation is a sign-in, not a new grant. An
   account adds progress on every device, the certificate (when the course is
   `completed`) and asking the teacher (when Teacher Q&A is on).
2. **The paid course this one introduces**, `topics.fullCourseId`, set by the owner.
   For `hearing-god-s-voice` that is `prophetic-school`.

## Behaviour

- **Lesson 1, signed out, free listed Edition:** after the Next card, a sign-up card
  ("Keep your place in <course>", perks, "Save my place", "Not now" which hides it
  on that device). Then a small gold link to the Full course, if there is one.
- **Last lesson, signed out, free listed Edition:** a finish card with one dot per
  lesson, ticked from the Guest's per-device done set, and "Get my certificate"
  (or "Save my progress" when lessons are missing or there is no certificate).
  Never dismissable. Then the Full course card: title, lesson count, price,
  "Get the full course" (its checkout) and "Read its first lesson free" (its
  Preview).
- **The sign-in sheet:** the existing one-door `SignIn` form, embedded in a bottom
  sheet (phone) or dialog (desktop) over the lesson. Approved as drawn.
- **Progress carries over.** Pressing a sign-up button writes a note to
  localStorage (`guestCarry.ts`). After sign-in the signed-in lesson pane writes
  each carried lesson with `capture.setProgress` and shows a one-line toast. On a
  `/share/<token>` link the Guest reader forwards the new member to the same lesson
  on `/courses/<slug>` first.
- **The Full course card survives sign-up** (operator, 2026-12-01: "the prophetic
  school popup shouldnt go away after sign up"). The signed-in reader shows it on
  the first and last lesson too, until the member holds that course.
- **Not shown:** on a paid Preview (the paygate already asks), on a share link to
  an unlisted course (signing in opens nothing), and the Full course to anyone who
  already reads it (owner, Share, Entitlement).

## Server

- `topics.fullCourseId` (optional), written only by `catalogue.setFullCourse`:
  owner-only, target must be another course with the same owner.
- `fullCourse.ts` `fullCourseOffer`: null unless the target is live-published and
  priced in the reader's language or English, and the caller does not hold it.
- `public.publicCourse` gains `joinable`, `certificate`, `fullCourse`;
  `content.reader.courseHeader` gains `fullCourse`.
