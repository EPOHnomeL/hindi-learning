---
type: grilling
blocked_by: [16]
---
# What stays on the dashboard course card

> `/wayfinder .plan/maps/ui-overhaul/tickets/24-dashboard-card-actions.md`

## Question

Ticket 16 made management a route at `/courses/[slug]/manage` with four tabs, so the
owned course card on the dashboard no longer needs to carry management itself. Today
`CourseCardActions.tsx` gives the card a globe button and a kebab row, and
`Dashboard.tsx` is 959 lines with four duplicated cards.

Which per-course actions does the card keep, which become one "Manage" entry into the
route (and into which tab it deep-links), and which disappear?

## Done when

The Answer lists the card's final action set, names where each removed action went,
and states whether the four duplicated cards collapse into one component or that is
left to ticket 06.

## Answer

**Built and shipped 2026-09-08, without this ticket being worked**; recorded
2026-12-07. Verified by reading the code. The commits record a prototype ("variant A")
walked in a browser before the code was written; this session did not walk the
result.

### The owned card's final action set

1. **The card body opens the course.** The title is a real anchor whose `::after`
   covers the card, so middle-click, copy-link and one tab stop per card all work
   (`b79fb7b`). The "Open course" button is gone from all four card kinds; a quiet,
   `aria-hidden` cue in the foot says the card opens.
2. **The certificate chip**, gold, self-hiding until there is a certificate to offer
   (`ec728fd`).
3. **Manage**, a sliders icon button to `/courses/<slug>/manage` (`a2f14c2`). It lands
   on the default tab, Sharing; no deep link to another tab.

Both live in `CardFoot` in `src/app/_components/CourseCardParts.tsx`; only the owned
`CourseCard` in `Dashboard.tsx` passes `manage`.

### Where each removed action went

- **The globe button** (Editions and sharing) became the manage door: it pointed at
  the route from `f0d9c9f` (2026-08-27) and turned into the sliders icon in `a2f14c2`.
  A "Public" pill on the card still shows when a public link is live, as status, not
  an action.
- **The kebab** went in `ec728fd`. Its certificate control became the chip; Course
  settings and the admin's "Finish generating course" moved to the manage route's
  Course settings tab (`4c0e9e3`), which deleted `CourseSettingsDialog` with its only
  caller.
- **`CourseCardActions.tsx`** itself was deleted in `b79fb7b`.

### The four cards

**Left to ticket 06.** `Dashboard.tsx` (1016 lines today, not 959) still has four card
components, `CourseCard`, `SharedCourseCard`, `PurchasedCourseCard` and
`AvailableCourseCard`. They now share `CardTitleLink` and `CardFoot`, which removes
the duplicated action markup, but the cards themselves were not collapsed into one.
