---
type: grilling
blocked_by: []
---

# Marketplace/discover component

## Question

Add to the landing page or another page, courses people have made public for paygated and non paygated courses

## Done when

The discover surface is specced — where it lives, what it lists (paid and free), and how it relates to the tenant catalogue that already ships — with implementation tickets opened.

<!-- Migrated 2026-07-30 from GitHub issue #79 (filed 2026-07-24), when this repo retired
     its remote tracker; see docs/agents/issue-tracker.md. -->

---

## Context folded from the retired `marketplace-discover` map (2026-08-01)

<!-- was .plan/maps/distribution/tickets/02-marketplace-discover-component.md; that single-ticket map was consolidated into marketplace -->

- The ask is one line: *"Add to the landing page or another page, courses people have made
  public for paygated and non paygated courses."* Everything else here is a question, not a
  requirement.
- **Check what already exists first.** The course-publishing effort shipped a
  `publishedEditions` table, owner-only publish mutations, a per-edition Publish toggle, and an
  available-courses section on the signed-in home. A discover page may be a *query and a
  route* on top of that, not a new subsystem — see
  [course-publishing](../../course-publishing/map.md).
- **Signed-in vs anonymous is the first fork.** The existing catalogue sits behind the app
  gate; a landing-page discover surface is for people with no account, which changes the read
  seam and the privacy story. (Updated 2026-12-07: `catalogue.list` still returns `[]` to a
  signed-out caller and is read only by the signed-in Dashboard's `AvailableSection`, so no
  anonymous listing exists yet. But the anonymous *course* seam has moved: since
  2026-11-25 (`db5357c`, `convex/guestEntrance.ts`) `/courses/<slug>` serves the Guest
  reader for an Edition that is published and either priced (Preview plus paygate) or has
  its Public link on. A signed-out discover list could link straight to that URL. Also
  since 2026-12-01 (`de26a48`) a course can name the paid Full course it introduces
  (`topics.fullCourseId`, `catalogue.setFullCourse`), which is course-to-course discovery
  inside the reader.)
- Whitelabel: does a tenant subdomain's discover page list that tenant's courses only, or
  everything? The tenant-scope decision on
  [course-publishing](../../course-publishing/map.md) already has an answer to reuse.
- Adjacent: [Feature the paygate on the landing page](03-feature-paygate-on-landing.md)
  markets the paygate; this lists the actual courses.
- Skills: `/grilling`, `/ponytail` (this may be much smaller than it sounds).
- **Fog:** ranking, search, and filtering — real questions at scale, meaningless at four
  tenants. Deliberately not ticketed yet.
- **Out of scope:** the publish mechanics — already shipped on
  [course-publishing](../../course-publishing/map.md).

<!-- Moved 2026-09-01 from marketplace/02 during the .plan consolidation (33 map dirs to 7 active maps).
     Renumbered because blocked_by is map-local; the old number stays that ticket's identity in the donor
     map's history.  -->
