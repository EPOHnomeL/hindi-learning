# Translator sheet: a per-language data sheet on the Manage route

## Destination

A course owner opens **Manage course, Translators** and sees one row per Edition
saying how far it has got: lessons a person has edited, who edits it, its
narration (recordings uploaded per voice, with a play button), its ad and its
poster (links the owner pasted once they were rendered), and whether it is live
and at what price. It stays live from Convex. Asked for by the owner on
2026-12-03 for "Growing your relationship with the Holy Spirit"
(`prophetic-school`, YWAM Potch). The route is clear and one session builds it,
so this is a pipeline effort: `spec.md` beside this file is the scope.

## Notes

- **This map carries build tickets.** 01 was the HITL prototype; 02 builds what
  it settled.
- The four prototype layouts are kept on the throwaway branch
  `prototype/manage-translators`, out of main (see 01's Answer).
- "Translator" here is the Edition's **Editor** (an `editor` Share or pending
  invite on that language), by the owner's ruling in 01. The planned Translator
  roster and third Share role (`translation-and-locales` 01 to 03) are untouched
  by this map and still open.

## Decisions so far

- [01](tickets/01-prototype-the-manage-translators-tab.md): layout A (the data
  sheet table) plus the per-asset linking list from C; pasted links, not
  uploads; uploaded audio only; owner only; translator is the Edition's editor.
- [02](tickets/02-build-the-translators-tab.md): built in `33b0fdd`, tested at
  the Convex seam, not yet walked in a browser.
- [03](tickets/03-manage-route-uses-the-screen.md): the whole Manage route
  widened to a 1200px shell with desktop grids per tab, phone cards for the
  sheet, a 14-row mission editor, and the tab and Edition in the URL.

## Not yet specified

- Showing a thumbnail of the poster or an inline player for the ad, which a
  pasted link to YouTube or Drive cannot give without an embed per host.

## Out of scope

- Counting recordings rendered on the operator's laptop but not uploaded (ruled
  out in 01).
- Uploading ad or poster files into Convex storage (ruled out in 01).
- A Translator roster, a `translator` Share role, or any translator payout.
