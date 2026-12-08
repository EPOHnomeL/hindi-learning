---
type: task
blocked_by: [05]
---
# The Offline Catalogue wears the Dashboard

## Question

The human walked the offline swap on their phone on 2026-12-08 (signed in, real airplane
mode, production) and passed it, adding: "the styling of the offline page just doesnt
match the home page". Asked which home they meant, they chose the **signed-in Dashboard**
(2026-12-08), the obvious reading since only a signed-in learner reaches the Offline
Catalogue with anything in it.

What does `OfflineHome` need to borrow from `Dashboard` so a learner who loses signal
feels they are still in the same app? Today it is a flat paper page with a smaller
header, plain cards and a bare `3/12` count, while the Dashboard sits on the
`.cert-stage` aurora backdrop with the larger brand header and progress-bar cards.

Constraints that stand:

- `OfflineHome` stays **eager** (lighthouse 02's Answer: a lazy chunk is never fetched
  online, so the first offline boot would not have it). Nothing it renders may need the
  network: no tenant logo image (a Convex storage URL), no new query.
- `public/sw.js` does not change.
- It renders only what the cache holds (slug, title, lessonCount, completedCount). No
  mission line, no pills.

## Done when

- The human has seen a side-by-side of today's offline page and the proposed one
  **before** any code is written (the repo's prototype rule), and reacted to it.
- `OfflineHome` matches the Dashboard in the ways they agreed to, and the offline
  behaviour of 05 is unchanged (note, Retry, needs-a-connection line, empty state).
- `pnpm typecheck` and the existing tests pass.
- The result is shown to the human (browser or screenshot), and the Answer says which
  claims were walked and which inferred.

## Answer

Built 2026-12-08 in `0a3a7b9`, pushed the same day (`e85d620..79eac0d`, Vercel production
deploy green). The human chose the Dashboard over the landing, saw a side-by-side mockup
of today's page and the proposal, and approved "Build it as shown" before any code was
written.

What changed: `OfflineHome` sits on the Dashboard's `.cert-stage` backdrop with its brand
header (house mark, cached name, default tagline off a tenant only, since a motto is not
cached), the offline note as a quiet pill beside a header-style Retry, and cards built from
the Dashboard CourseCard's title and progress block ("3 / 12 lessons", percentage, bar).
One addition the mockup did not show: the dashboard cache now stores `complete`
(`status === "completed"`) so the gold edge means what it means on the Dashboard, not
"read to 100%". A list cached before `0a3a7b9` lacks the flag and shows no gold edge until
the Dashboard has loaded online once. Still eager, `public/sw.js` untouched.

Evidence, each one labelled:

- *Typecheck and tests:* `pnpm typecheck` clean, 359/359 component tests pass. Run.
- *Deployed page, simulated offline:* production, incognito, iPhone 12 Pro viewport, a
  seeded three-course cache, `navigator.onLine` forced false plus an `offline` event. The
  swap rendered the new page as approved, and tapping a course gave "Lessons need a
  connection." Walked in a browser, but a simulated cut and a seeded cache, not airplane
  mode with a real signed-in cache.
- *The human's "push its fine":* given after the mockup, before any real page existed to
  look at, so it approves the design, not the rendered result. The 2026-12-08 phone walk
  of 05 exercised the old styling. A real-device offline look at the new styling has not
  happened.
