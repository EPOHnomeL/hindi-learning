---
type: task
blocked_by: [01]
---
# Build the Translators tab

## Question

Build the tab `spec.md` describes: the per-Edition sheet (layout A) and the
ad and poster linking list, on the Manage route after Dashboard.

## Done when

`convex/translatorSheet.ts` (query `sheet`, mutation `setLink`) and the
`editionLinks` table exist with convex-test coverage; the Translators tab renders
in `ManageShell`; the new strings are in all six message catalogues;
`pnpm typecheck` and the touched tests pass.

## Answer

Built 2026-12-03 in `33b0fdd`. `convex/translatorSheet.ts` (owner-gated query
`sheet`, mutation `setLink`, http(s) links only), the `editionLinks` table
(cascaded in `content/authoring.deleteTopic`), and
`src/app/_components/manage/TranslatorsTab.tsx` mounted as the fifth peer tab in
`ManageShell`. "Edited" and the audio count reuse the narration rules in
`lessonAudio.ts` (`isCurrent` is now exported). Strings are in all six catalogues
under `ManageTranslators` plus `Editions.tabTranslators`.

Evidence: `convex/translatorSheet.test.ts` (3 tests) passes, alongside the
dashboard, lessonAudio, authoring and catalogue parity suites (103 tests).
`pnpm typecheck` shows no error in tracked code; its only errors are in the
gitignored `brag-output/work/synth.cjs`. **Not walked in a browser**: no dev
server was listening on 3000, and the new table and functions reach a
deployment only when `convex dev` or a deploy pushes them.
