---
type: task
blocked_by: []
---
# Nothing stops the next junk drawer forming

## Question

Graduated from this map's `## Not yet specified` on 2026-09-04, when the last of the
splits it was waiting on resolved.

The patch said this was too coarse to ticket "until the splits are done and the real seams
are known". They are done, all three on 2026-09-03 and 2026-09-04:

- [16](16-empty-lib-ts.md): `lib.ts` 855 lines to 623, seven modules out.
- [17](17-rename-lib-to-edition.md): the remainder renamed to `edition.ts`, 16 import
  sites.
- [18](18-split-tenants-ts.md): `tenants.ts` 738 lines to 149, four modules out.

**Those three fixed instances, not the pattern.** Nothing in the repo prevents the next
junk drawer: no size ceiling, no import-direction rule, and no test that fails when one is
broken. The seams are now known and named, which is exactly what the patch was waiting
for, so the question is finally sharp: **what boundary is worth enforcing mechanically,
and what enforcement is worth its own maintenance?**

Real material to work from, all of it produced by the splits:

- **A one-way import rule already exists in practice and only in prose.** 16 records that
  `topicAccess` imports `grantsFor` from `edition` and nothing comes back; 18 records that
  every edge points one way out of `tenants.ts`. Both are asserted in an `## Answer` and
  enforced by nothing.
- **`edition.ts` is a sink and must stay one.** `docs/ponytail-debt.md` judged an
  `eft.ts` marker's proposed hoist INTO `lib.ts` wrong precisely because 16 was emptying
  it. That judgement lives in a ledger a future session may not read.
- **A size signal exists but no threshold.** `AdminPanel.tsx` at 2617 lines and
  `translate.ts` at 1233 ([24](24-split-translate-ts.md)) are the current worst; 623 and
  149 are the post-split shapes. Nobody has said what number is too big.

(Updated 2026-12-07: the sizes moved and the gap did not close. Re-measured today:
`AdminPanel.tsx` **2390**, `ArtifactView.tsx` **2214** (it was 1141 on 2026-09-07, so it
nearly doubled in three months while un-ticketed, which is this ticket's argument made
for it), `convex/routine.ts` **1239**, `convex/translate.ts` **1227**, `convex/edition.ts`
**524**, `convex/tenants.ts` still **149**. The PR #135 deepen-modules refactor merged
2026-12-02 added no size or import-direction test.

The "no test that fails when one is broken" sentence above is **partly stale since
2026-09-08**: the tickets 26 to 34 run added per-mechanism source-scan tests, each
globbing the tree with `import.meta.glob(..., { query: "?raw" })` and failing when a
known copy grows back. `convex/moneyEvent.test.ts:190` (no rail calls `splitNet`, 29),
`convex/bulkDeal.test.ts:244` (30), `convex/grants.test.ts:215` (28),
`convex/editionPreference.test.ts:41` and `convex/languages.test.ts:134` (no hand-rolled
Edition ladder or chip), `src/app/_components/lessonBridge.test.ts:96` (no listener casts
`e.data`, 27), `src/app/_components/mutationRun.test.ts:73` (no swallowed refusal, 32) and
`src/app/_components/ui.test.ts:15` (one modal shell). So the one-test shape this ticket
proposes is now the repo's established pattern, eight times over. What is still missing
is exactly this ticket's subject: none of them enforces a **module** boundary (an import
direction such as 16's "`topicAccess` imports from `edition` and nothing comes back") or a **size**
ceiling. Each guards one mechanism, not the next junk drawer.)

The laziest thing that could work is one test, in the spirit of
[23](23-tenant-token-mirror-has-no-test.md): that ticket proved a hand-mirrored constant
could be held to its canonical source by a single assertion rather than a refactor. Read
it before reaching for a tool or a dependency, and read `/ponytail` before adding either.

## Done when

A decision on what to enforce and how, recorded either way, including "nothing, and here
is why" if that is the honest answer. If something is enforced, it fails on a real
violation, and that failure has been demonstrated rather than assumed, the same bar 23
was held to.
