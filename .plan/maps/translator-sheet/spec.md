# Spec: the Translators tab on Manage course

Agreed 2026-12-03 from the owner's reaction to the prototype (ticket 01).

## Problem

The owner of a translated course has no one place that says, per language, how
far the translation is, who is doing it, whether it is narrated, and whether its
marketing (the ad video and poster) exists. The facts are spread over the
Sharing tab, the Dashboard's editor table, the narration upload script and
gitignored files on the laptop.

## Solution

A fifth peer tab, **Translators**, on `/courses/[slug]/manage`, after Dashboard.
It has two sections.

1. **The sheet** (prototype layout A): a table, one row per Edition, columns
   Edition, Text, Translator, Audio, Ad, Poster, Status. Tapping a row opens it
   to show each narration voice with its uploaded count and a play button for
   that voice's first recording.
2. **Ads and posters** (the linking list stolen from layout C): per Edition, a
   field for the ad's link and one for the poster's, each saved on its own.

## Implementation decisions

- **Text** is lessons with a person-edited body over live lessons: for a
  translated Edition, a `translations` row of kind `lesson` carrying
  `htmlStorageId` (the rule `convex/lessonAudio.ts` already narrates by); the
  source Edition reads "Source".
- **Translator** is the Edition's editors, accepted and invited, from
  `dashboard.courseStats.editorRows`. No new data.
- **Audio** counts recordings on the deployment only: current voice and model,
  and made from the lesson body as it reads now (the reader's freshness rule).
  Recordings that exist only on the laptop are not shown.
- **Ad and Poster** are owner-pasted `http(s)` links, stored in a new
  `editionLinks` table keyed (topic, lang), cascaded on course delete. Opening
  one opens the link in a new tab.
- **Status** is published or draft (`translate.editions`), plus the price from
  `market.editionPricing` with its USD and EUR points.
- **Owner only**: the whole Manage route already is (`translate.editions` is
  owner-gated); the new query and mutation gate on `getOwnedTopic` too.
- New Convex module `convex/translatorSheet.ts`: query `sheet`, mutation
  `setLink`.

## Testing

convex-test at the function seam: owner gating, the edited count, the audio
count and its freshness rule, and `setLink` saving, clearing and refusing a
non-http link.

## Out of scope

Laptop-only audio, file uploads, a translator roster, inline media players.
