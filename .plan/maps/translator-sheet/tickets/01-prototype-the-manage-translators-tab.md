---
type: prototype
blocked_by: []
---
# Prototype the Manage translators tab

## Question

What should a per-language "Manage translators" tab next to Dashboard look like,
and which per-Edition facts belong on it? The owner asked, on 2026-12-03, for "a
per language data sheet that stays up to date on what is in audio, video, poster
and translator, and how far they are", with a place to link the videos and
posters after they are generated, and to hear the audio.

## Done when

The owner has opened a prototype filled with real numbers, picked a layout and
answered the open design questions.

## Answer

Shown as a claude.ai Artifact on 2026-12-03 (four layouts, prod numbers read that
day, the real en/fr/nl ads and posters and a clip of every voice, cut short).
The owner opened it and answered:

- **Layout: A, the data sheet table**, plus from C "the linking of the videos and
  the table layout". Read as: A's table on top, and C's per-asset section for
  linking ads and posters below it.
- **Linking an ad or poster: paste a link** to where it is hosted (YouTube,
  Drive). No upload into Convex storage.
- **Laptop audio: show only what is uploaded.** Rendered-but-not-pushed
  recordings are not shown.
- **Who sees it: the course owner only.**
- **What a Translator is: the Edition's editor, nothing new.** The planned roster
  (`translation-and-locales` 01 to 03) is not needed for this tab.

Evidence: the owner's own answers, pasted back from the prototype's "Copy my
answers" box. The prototype is kept, as the primary source, on the throwaway
branch `prototype/manage-translators` (`prototype/manage-translators/index.html`
there), never merged. The build is ticket 02.
