---
type: task
blocked_by: []
---
# Create the translators roster and import the fourteen rows

## Question

Nothing in the backend knows who is translating what. The roster lives in a
spreadsheet in the user's Obsidian vault at
`Work/10-YWAM-Potch/YWAM Potch Prophetic School - Translations.xlsx` (as of
2026-07-27), and **this repo is public**, so it cannot be mirrored into the tree.

Build the `translators` table and get those fourteen rows onto prod.

The table holds **identity only**, keyed **(tenant, language)** and unique, because it
is the future payee record (see 09):

| Field | Notes |
|---|---|
| tenant | the tenant this roster belongs to (`slug` or id, follow the house pattern) |
| lang | BCP-47 code, gated by `isKnownLang`. **Nullable**, for the unresolved Ndebele row |
| label | the human's own wording, verbatim: "Northern Mathebele", "Seswati", "Sotho" |
| displayName | "Bishop Ndumisa", "Wikus", "Beef" |
| email | **optional**. Zondi has none, and Wikus is in-house |
| notes | "confirm surname", "nickname only, confirm full name (Dlamini?)" |

The five chasing columns (`Status`, `Progress %`, `Date Sent`, `Date Returned`,
`Last Contact`) are **not imported** (map Notes): four are derived better and one is
read by nothing.

The rows, with codes settled in the charting grill:

`xh` Zondi (no email) · **unresolved** Bishop Ndumisa (label "Northern Mathebele",
see 10) · `nl` Joanne Tabak · `tn` Elias · `af` Wikus (no email, in-house) ·
`en` Wikus (source Edition, review only) · `fr` Marie Ketsia · `es` Carolina Galavis ·
`mg` Haritiana Randriamihaja · `zu` Beef · `st-ZA` Wanda · `ur` Stephness Prince ·
`ss` Johannes Wessels · `hi` Gideon

Note `en` is a legitimate row: English is the source Edition, so Wikus is reviewing
rather than translating, and the status ladder still reads sensibly against it.

(Updated 2026-12-07: re-verified. There is still **no `translators` table** in
`convex/schema.ts`, and nothing on this ticket has been built. Three things have moved
around it:

- Cross-references here still use the donor map's numbers: "see 10" is this map's
  [06](06-settle-the-northern-ndebele-code.md), "see 09" is
  [05](05-the-translator-revenue-share.md), and "(map Notes)" means
  `translator-status-report`'s Notes, not this map's.
- Shipped work has twice used "translator" to mean the Edition's **Editor**, with no
  roster: the translator nudge (`nudges.remindPendingTranslators`, `311444b`, 2026-09-21)
  mails pending invites that carry the Editor role, and the owner ruled in
  [translator-sheet 01](../../translator-sheet/tickets/01-prototype-the-manage-translators-tab.md) on 2026-12-03 that a translator is "the Edition's editor,
  nothing new" for the Manage route's Translators tab (`convex/translatorSheet.ts`,
  `33b0fdd`). That map says this roster is untouched and still open, so this ticket is not
  superseded, but its remaining driver is the payee record for
  [05](05-the-translator-revenue-share.md) and [07](07-build-the-translator-revenue-share.md).
  Confirm with the operator that the roster is still wanted before building it.
- The roster's first consumer, the weekly report, is out of scope (map Notes), and the
  Dashboard editor table (`ui-overhaul/26`) reads Editor shares and their completion marks,
  not a roster.)

## Done when

- `translators` is in `convex/schema.ts` with a unique-by-`(tenant, lang)` index, a
  schema comment in the house style explaining why it is tenant-keyed and why `lang`
  and `email` are nullable, and the usual "absent reads as" note.
- A `PUBLISH_SECRET`-guarded upsert exists (same trust model as
  `translate.readEditionBodies`), plus the owner-scoped mutation 03 will call.
- A one-off import script lands the fourteen rows on prod. It reads the xlsx from an
  **argument path**, never a committed copy, and **no name, email or note is ever
  written into a repo file** (that includes test fixtures: invent names there).
- `pnpm typecheck` and `pnpm test` green, with tests covering the unique constraint,
  the nullable `lang`, and the missing-email row.
- The map's Notes need no edit; this ticket changes no decision.

<!-- Moved 2026-09-01 from translator-status-report/01 during the .plan consolidation (33 map dirs to 7 active maps).
     Renumbered because blocked_by is map-local; the old number stays that ticket's identity in the donor
     map's history.  -->
