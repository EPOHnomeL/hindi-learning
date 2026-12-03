---
type: task
blocked_by: [02]
---
# Make the Manage route use the screen, and keep its tab in the URL

## Question

Seeing the live Translators tab on 2026-12-03, the owner said the Manage route
"doesn't sit right": the tab was not in the URL, every tab sat in one 640px
column with half a desktop empty, the mission editor was four rows, and the
Translators table did not fit. Fix the layout for desktop and phone.

## Done when

The tab and Edition survive a reload and the back button; each tab uses desktop
width without breaking at 360px; the mission editor is a real editing surface;
the Translators sheet is readable on a phone without sideways scrolling.

## Answer

Built 2026-12-03. This widens ui-overhaul 16's "one centered column, no grid"
desktop layout; the phone layout it settled is unchanged.

- `ManageShell.tsx`: `?tab=` and `?edition=` drive the tab and Edition (defaults
  omitted; presses push, fallbacks replace). The shell is `max-w-[1200px]`, and
  the tab row scrolls sideways on a phone instead of truncating.
- Sharing: two columns from lg (actions and sharing left; money, reminders,
  danger zone and add language right).
- Users: the roster is two columns from lg.
- Course settings: title and mission on a sticky left column from lg, owner
  sections beside it (owner only; an editor's view stays full width). The mission editor is 14 rows, monospace, at least 16rem
  (28rem from lg), with spellcheck.
- Dashboard: five stats in one row from lg, Reach and Progress side by side, the
  per-Edition editor groups in two or three columns.
- Translators: below md each Edition is a card (name, status, text, translator,
  audio, ad and poster links, tap for detail); from md the table, with a wider
  translator column. The links list is a two or three column grid from lg.

Evidence: `pnpm typecheck` has no errors in tracked code; the translatorSheet and
catalogue parity tests pass. Verified by reading the code only: not yet walked in
a browser at 360px or desktop.
