---
type: task
blocked_by: [05]
claimed_by: cos-step-11
claimed_at: 2026-12-08T15:24:15+02:00
---
# The Offline Catalogue wears the Dashboard

## Question

The human walked the offline swap on his phone on 2026-12-08 (signed in, real airplane
mode, production) and passed it, adding: "the styling of the offline page just doesnt
match the home page". Asked which home he meant, he chose the **signed-in Dashboard**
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
- `OfflineHome` matches the Dashboard in the ways he agreed to, and the offline
  behaviour of 05 is unchanged (note, Retry, needs-a-connection line, empty state).
- `pnpm typecheck` and the existing tests pass.
- The result is shown to the human (browser or screenshot), and the Answer says which
  claims were walked and which inferred.
