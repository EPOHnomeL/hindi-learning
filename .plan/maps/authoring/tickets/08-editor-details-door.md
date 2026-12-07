---
type: task
blocked_by: []
---

# Give a translated Edition's Editor back a Details door

> `/wayfinder .plan/maps/authoring/tickets/08-editor-details-door.md`

## Question

The bottom-nav verdict trimmed the reader drawer to lessons, references and
resources, moving Course settings to the owner card's kebab on Home. That was
correct for the owner, who has the card, but it silently cost the **Editor of a
translated Edition** their only door to Details (edition-title-edit 02): an
Editor owns no Home card, so since 2026-08-23 they cannot fix a translated
edition's title or mission anywhere. Their only remaining edit surface is the
in-place prose editor. The regression was accepted knowingly and recorded in
the verdict (`.plan/maps/ui-overhaul/assets/mobile-bottom-nav.md`, known
costs); this ticket is the fix.

The old gate, for reference (deleted from `CourseShell.tsx` in the trim):
`header.status !== "seeded" && (canWrite || (header.lang !== "en" && header.canEdit))`
rendered `CourseSettingsButton`, and the dialog gave a non-owner Editor
Details only.

Recommended shape, to keep this a task rather than a design question: mount a
Details-only entry for exactly the Editor case (`!canWrite && header.lang !==
"en" && header.canEdit`), reusing `CourseSettingsDialog` as before. The drawer
bottom (beside the theme toggle) is the cheapest placement and only ever
renders for Editors, so the owner's drawer stays clean.

**Updated 2026-12-07** (verified by reading the code). The gap is still real, but
two facts above have moved:

- **`CourseSettingsDialog` no longer exists**, so it cannot be reused. Commit
  `4c0e9e3` (2026-09-08) gave course settings one home, the owner's
  `/courses/<slug>/manage` route (Course settings tab), and `ec728fd` the same day
  removed the dashboard card's kebab. That route is owner-only server side, so an
  Editor still has no Details door anywhere. What survives is `CourseSettingsBody`
  in `src/app/_components/CourseSettings.tsx`, whose `owner={false}` Details-only
  branch is rendered by nothing (its own header comment calls it dead code). A
  door would mount that body, not a dialog.
- **The same fix is also a Todo on another map:**
  [ui-overhaul 20](../../ui-overhaul/tickets/20-build-course-settings.md), open,
  says "Restore the Editor's Details-only door in the reader", and the
  `CourseSettings.tsx` comment points there. Whichever ticket builds it should
  resolve both; the other should cite it.

The mutation is unchanged and already allows an Editor: `translate.editEditionText`
(`convex/translate-openrouter.test.ts` has an Editor saving a title and a Viewer
refused).

## Done when

An Editor of a translated Edition can edit that Edition's title and mission
from somewhere reachable on phone and desktop, the owner's and Viewer's
drawers are unchanged, and the `## Answer` records where the door went and why.

## Todo

- [ ] Restore an Editor-only Details door (recommended: the drawer bottom,
      gated as above, mounting `CourseSettingsBody` with `owner={false}`, since
      `CourseSettingsDialog` was removed on 2026-09-08).
- [ ] Confirm the owner and a plain Viewer see nothing new.
- [ ] Walk it as an Editor at phone width: open, edit the title, reload.
- [ ] Update the known-costs bullet in the verdict asset to point here as fixed.

## Notes

- If this grows a real placement debate, it stops being a chore and belongs on
  [ui-overhaul](../../ui-overhaul/map.md), per this map's rules.

<!-- Moved 2026-09-01 from `mobile-reader-todos/05` during the .plan consolidation (33 map dirs to 7 active maps).
     Renumbered because `blocked_by` is map-local; the old number stays that ticket's identity in the donor map's history. -->
