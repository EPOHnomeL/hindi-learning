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
