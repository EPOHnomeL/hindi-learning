# The prophetic-school YouTube Shorts (English)

Eleven vertical Shorts for the YWAM Potch channel, each showing one thing the course
"Growing your relationship with the Holy Spirit" (topic `prophetic-school`) really does,
and each ending on the call to action. Made 2026-12-04 for the owner, from the YouTube
setup thread. English only so far: other languages wait for the owner's go-ahead.

They follow the long course ads' standard
([prophetic-school-ad.md](prophetic-school-ad.md)): same palette, Spectral, music,
narrator and honesty rules. This file records only what is different.

Output (gitignored): `brag-output/prophetic-school-shorts/en/NN-<id>.mp4` and `.jpg`.
Build: `brag-output/prophetic-school-shorts/work/`.

## Format

- 1080x1920, 30 fps, H.264 and AAC, 14 to 45 s, about -17 dB mean like the long ads.
- **The call to action is on screen, never in a link.** The channel can't put links in
  descriptions right now, and a Short's description links aren't clickable anyway. So
  the logo, `ywampotch.my-course.app` and "First lesson free" sit at the top of every
  frame. That's the area YouTube's own Shorts overlay leaves clear; its title, channel
  name and buttons cover the bottom quarter and the right edge. Every Short ends on a
  card with the title, "First lesson free", the URL, "R100 · Pay once, keep it forever."
  and "Add it to your home screen."
- **The phone shows lesson 1 itself.** It isn't a rebuild like in the long ads. The
  published lesson goes through the app's own `buildSrcDoc` (light theme, narration on,
  teacher Q&A off) with the YWAM Potch palette read from prod (`tenantTheme.getTheme`).
  Then it plays in an iframe that is scrolled and tapped frame by frame. The quiz tap
  clicks the real option, and the lesson's own script shows the real feedback.
- Motion (second cut, 2026-12-04, the owner asked for more): each headline arrives word
  by word, and the phone slides up and settles in. The camera pushes in on whatever is
  tapped (play, the cog, the speed chip, the quiz answer) and then drifts slowly. A gold
  progress line runs along the top. On the closing card, the logo spins in, "First
  lesson free" pops and pulses, and the URL's underline draws itself.
- **Spoken captions:** the narrator's words show under the phone, a few at a time, with
  the word being spoken lit in gold, so a Short works with the sound off. A word's
  timing is its share of the line (letters, plus a pause at a comma or full stop)
  spread over the line's real length. The words come from `work/vo-text/`. The
  lesson's own recordings get no captions, because their words are already in the
  phone.
- The voice-over is Kokoro `am_michael`, the course's own English narrator. It's local
  and free, with no paid TTS. **Anyone can record a line instead:** the script is
  [prophetic-school-shorts-voiceover.md](prophetic-school-shorts-voiceover.md), and a
  take saved as `work/vo-human/<name>.<any audio type>` replaces that one line. Its
  silence at each end is trimmed, and the Short is re-timed to its length. The build
  prints which lines are recorded and which are Kokoro. Every Short but "free" ends on "Your first lesson is free."
  The three lesson previews have no narrator line before the lesson; the lesson's own
  recording speaks.
- No dashes on screen or in the VO. In the lesson, a dash between two numbers (a verse
  range) becomes a hyphen; any other dash becomes a full stop.

## The Shorts

| # | id | Title for YouTube | Length | What it shows |
|---|---|---|---|---|
| 1 | voice | Choose the narrator voice | 30.8 s | Play pressed in lesson 1, the dock rises, the male recording plays, the cog, Female picked, the female recording carries on |
| 2 | speed | Listen at your own speed | 25.1 s | The speed chip stepped 1x, 1.1x, 1.25x, 1.33x, 1.5x (all in `SPEEDS`); the recording speeds up to 1.5x |
| 3 | quiz | Four questions in every lesson | 14.8 s | Lesson 1's first quiz: the right answer tapped, its feedback, then a scroll to question 4 |
| 4 | scripture | Scripture in every lesson | 15.6 s | John 16:13 with its highlighted words, section 1, Luke 11:13 |
| 5 | practice | One practice in every lesson | 14.1 s | Section 6 "Your win" and the "Do this once before your next lesson" box |
| 6 | lessons | 56 lessons, about 10 minutes each | 14.3 s | The 56 real lesson titles drifting by, a mark for each of the two voices |
| 7 | free | Your first lesson is free | 14.0 s | Lesson 1 in the phone; R100, pay once, keep it forever |
| 8 | langs | Now in five languages | 15.4 s | The course title in each published Edition: English, Afrikaans, Malagasy, Nederlands, Español |
| 9 | peek1 | Lesson 1: You were made to hear | 38.3 s | Recording 100.3 to 132.5 s: section 1 and Luke 11:13 |
| 10 | peek2 | Lesson 1: How to hear the Holy Spirit | 44.1 s | Recording 235.2 to 273.2 s: the seven steps and "The key is step 5" |
| 11 | peek3 | Lesson 1: Three checks | 31.7 s | Recording 347.4 to 372.95 s: the three checks and "speaks in peace" |

Previews cut at the recording's own pauses (`silencedetect`), checked against a word-timed
transcript (faster-whisper `small.en`, `work/l1-words.json`).

## Posting a Short

1. YouTube Studio, Create, Upload videos, pick `NN-<id>.mp4`: YouTube files it as a Short because it is vertical and under 3 minutes.
2. Title: the table's title, then ` | Growing your relationship with the Holy Spirit`; trim the course name if it passes 100 characters.
3. Description: `First lesson free at ywampotch.my-course.app. A YWAM Potch online course.` Plain text, no link.
4. Under "Related video", pick the English long-form course ad: the Short then shows a tap-through to it in the Shorts player.
5. Visibility Public, Publish; the Short should list under the Shorts tab, not Videos.

## What these Shorts found on prod (2026-12-04)

- **Correct quiz answers are hard to read on YWAM Potch.** The tenant theme on prod has
  `good` #3f7d54 and `good-b` #cfe6d6, which is the wrong way round. The token contract
  (`src/design/tokens.ts`) has `good` as the answer's background and `good-b` as its
  border and accent. So a right answer turns dark green with dark text, and the
  feedback is pale green on white. Found by reading the code and rendering lesson 1
  through `buildSrcDoc` with the prod palette, not by looking at the live site. The
  owner said the Short can show it as it is (2026-12-04). Swapping the two in the
  site's theme settings fixes it for learners.
- **Lesson 1's practice box says "Run the six steps once".** Section 2 lists seven
  steps, and the owner says seven is right (2026-12-04). The Shorts show "seven", and
  this is the one edit made to the lesson's words (in `work/srcdoc.ts`). The published
  lesson still says six until it's corrected. The narration says "six" at about 461 s,
  but no Short plays that part.

## Rebuild

1. From the repo root, refresh lesson 1 and prices: `pnpm tsx brag-output/prophetic-school-standard/work/fetch-edition.ts en`.
2. Rebuild the phone's lesson with today's palette: `pnpm tsx brag-output/prophetic-school-shorts/work/srcdoc.ts`.
3. Narrator lines are `work/vo-text/<id>-<n>.txt` and `end.txt`; render them with Kokoro `read_aloud_kokoro.py <vo-text> --out <vo> --voice am_michael`, or drop recordings into `work/vo-human/`.
4. After changing a line, run `node script-md.cjs` in `work/` to regenerate the voice-over script.
5. From `work/`: `node render.cjs <id> [<id> ...]` builds, renders and mixes each one into `../en/`, about 5 minutes each.

`build.cjs` stops when a fact drifts: 56 lessons, all narrated, the English price
R100, the voice labels, the speed range, and every quoted lesson sentence.
