---
type: task
blocked_by: []
---
# The dashboard arrives as one shape, not four

## Question

`Dashboard.tsx` holds six top-level `useQuery` subscriptions (`dashboard`,
`myAdminScope`, `amIAllowlisted`, `listSharedTopics`, `myPurchases`,
`myPendingIntents`) and gates on exactly one of them (`courses === undefined`,
`Dashboard.tsx:195`). The shared-courses, purchased and pending-EFT sections each mount
when their own query lands, so home arrives in three or four steps and everything below
each section jumps down as it appears.

**The repo already knows this hurts.** The root layout carries an inline pre-paint script
forcing `history.scrollRestoration` to `manual`, and its comment says why in as many
words: the content arrives after first paint, the browser restores scroll onto a short
skeleton, "then the grid grows underneath it and the learner is left staring at the
footer". That comment is the bug report for this ticket. The script treats the symptom
and should stay; this ticket removes the cause.

The fix is to reserve the space: render each section's own skeleton while its query is
`undefined`, rather than rendering nothing. `DashboardSkeleton` shows the shape to copy
and the placeholder-fill convention to match (`bg-soft/20`, which the comments in
`ui.tsx` note is deliberate because `bg-card` vanishes against paper).

Two things that need judgement rather than a mechanical pass:

- **A section that will be empty must not reserve space for itself.** Most learners hold
  no shared courses, no purchases and no pending EFT intents. Painting three skeletons
  that then resolve to nothing is a worse layout shift than the one being fixed, not a
  better one. The honest shape is probably to reserve only where the query is likely to
  return something, and the resolving session has to work out how that is known before
  the query lands. If it cannot be known, say so and solve it a different way.
- **Whether the sections should gate together instead.** Holding the whole page until all
  six resolve is the other extreme and is probably wrong on a slow connection, but it is
  the alternative and it should be dismissed on purpose rather than by default.

Do not remove the `scrollRestoration` script. It covers the cold-load case and is cheap.

## Done when

- Home arrives without content below a section jumping down as that section resolves, at
  both breakpoints.
- A learner with no shared courses, no purchases and no pending intents does not see
  skeletons for sections that will be empty.
- Walked in a browser on a throttled connection, since at full speed this is invisible,
  and the Answer says which throttle was used.

## Answer

Built 2026-09-09 in `d0258a0` (perf(dashboard): the course grid stops changing height
while it loads). Recorded here 2026-12-07, **verified by reading the code. NOT walked in a
browser**, on a throttled connection or otherwise.

- **The course grid is one height from first paint.** It used to draw six placeholder
  cards under `AuthLoading` (`src/app/page.tsx`), then Dashboard's own three, then the
  real count. Both now size from `useCourseGridCount`
  (`src/app/_components/useCourseGridCount.ts`), which reads `cachedCourseCount` from the
  last-known-good list `offlineCache.ts` already keeps for the Offline Catalogue, clamped
  1 to 6, read in an effect to avoid a hydration mismatch. Tests in
  `offlineCache.test.ts`. The drifted `bg-card` placeholder fill became `bg-soft/20` in
  the same commit.
- **The sections below the grid deliberately reserve no space**, which answers this
  ticket's first judgement bullet as "it cannot be known, so solve it differently".
  Shared, Awaiting payment, Purchased and Available each render null for both
  `undefined` and `[]`, so they still pop in. Nothing available before their queries land
  tells "will be empty" from "will have rows", and most learners hold none, so
  placeholders would collapse on nearly every load. The mitigation is position: all four
  sit below the course grid, so they push only each other and the footer, never content
  being read. The reasoning is recorded at the call site in
  `src/app/_components/Dashboard.tsx`.
- **Gating all the queries together** was not adopted.
- The `scrollRestoration` pre-paint script in `src/app/layout.tsx` is untouched.

The Question's line reference (`Dashboard.tsx:195`) has moved: the grid's
`courses === undefined` branch is at line 206 on 2026-12-07, after the dashboard was
restaged on 2026-09-21 (`89a2adb`). It still holds the same six top-level `useQuery`
subscriptions.

Walk still owed: a cold signed-in load of `/` at mobile and desktop width under a Slow 4G
throttle, confirming the grid does not change height and only the footer moves as the
lower sections land.
