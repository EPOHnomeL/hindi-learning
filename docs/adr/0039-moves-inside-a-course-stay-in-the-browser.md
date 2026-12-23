---
status: accepted
---

# Moves inside a course stay in the browser

Decided 2026-12-23. Changes one part of ADR 0012: "the artifact pane is the
`page`". Its routes, URLs, auth gate and course layout stand.

## Context

A signed-in reader already holds the whole course bundle and a live Convex
connection. Under ADR 0012 every step from one Lesson to another still asked the
Next server for a page that carries no data. The reader waited for that round
trip before the browser even asked for the Lesson.

## Decision

- **A move between a course's index, Lessons and References is a history entry,
  not a server request.** `CourseLink` and `moveInCourse` call
  `history.pushState`; Next keeps `usePathname` in step with it.
- **`CoursePane` chooses what to show from the pathname.** The three route pages
  all render it, so a refresh, a shared link and a new tab still work.
- **Only the signed-in reader does this.** The Guest reader has no
  `CourseMovesContext`, so its links are ordinary `Link`s. The manage page is a
  different page on the server, so moves to and from it still go there.
- **Loading starts when the reader reaches for a link** (pointer over, finger down
  or focus): the queries and the body, through `courseWarm.ts`.

## Consequences

- `loading.tsx` on the Lesson and Reference routes only shows on a load that goes
  through the server.
- Anything a Lesson or Reference route page needs must live in `CoursePane`. Code
  put only in the route's `page.tsx` will not run on an in-course move.
