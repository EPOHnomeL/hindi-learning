---
type: grilling
blocked_by: [03]
---
# Which duplicated surfaces collapse, and into what

> `/wayfinder .plan/maps/ui-overhaul/tickets/06-collapse-duplication.md`

## Question

Ticket 04 found the overhaul would otherwise land twice on several surfaces. Once
ticket 03 names the component set, give each of these a destination:

- **`PublicReader.tsx` (474) vs `CourseShell.tsx` (591)**, a near line-for-line fork.
  One shell with a guest mode, or two kept apart on purpose?
- **Six theme toggles** and **seven confirm dialogs** (one is a `window.confirm`).
  Presumably one each. Say where each lives.
- **Four near-identical course cards** in `Dashboard.tsx`. One card with variants?
- **`YwamPotch.tsx`**, a hardcoded-English fork of `Landing.tsx`. Do tenant landings
  become data-driven before a second fork exists?
- **The god files**: `AdminPanel.tsx` (2255), `Editions.tsx` (2023), `Dashboard.tsx`
  (959). Split, and along what seams? Ticket 16 answers the Editions half first.

(Updated 2026-12-07: line counts and file names above date from 2026-08-01 and have
moved. `PublicReader.tsx` is now 616 lines and `CourseShell.tsx` 543. `AdminPanel.tsx`
is 2390, with two `window.confirm` calls still in it. **`Editions.tsx` no longer
exists**: `f0d9c9f` (2026-08-27) split it into `src/app/_components/manage/`
(`ManageShell`, `SharingTab` 1020 lines, `VoucherCard` 636, `UsersTab`, `DashboardTab`,
and since 2026-12-03 `TranslatorsTab`), so its god-file half is answered.
`Dashboard.tsx` is 1016 lines and still has four card components (`CourseCard`,
`SharedCourseCard`, `PurchasedCourseCard`, `AvailableCourseCard`), which since
2026-09-08 share `CardTitleLink` and `CardFoot` from `CourseCardParts.tsx`. `ConfirmDialog`
in `ui.tsx` exists and is used by four surfaces. `YwamPotch.tsx` lives at
`src/app/_landing/YwamPotch.tsx`, registered in `src/app/_landing/registry.ts`, which
whitelabel/16 (`48942f8`, 2026-07-18) made hand-authored code on purpose, "no DB,
nothing runtime-editable"; the data-driven question above should start from that
decision. Theme toggles are still local: separate `ThemeToggle` functions in
`CourseShell.tsx`, `PublicReader.tsx` and `Landing.tsx`, plus theme controls in
`SettingsPage.tsx`, `ArtifactView.tsx` and `YwamPotch.tsx`.)

## Done when

Each item above has a named destination, collapse into X or stay separate because Y,
so per-surface tickets can be cut without two of them touching the same markup.
