# Course narration

<!-- Charted 2026-09-15, after the AI-voice pilot shipped. This map is an INDEX,
     not a store: each open decision lives in its own ticket and is gisted here. -->

## Destination

A locked set of decisions for **listening to a course** rather than reading it:
where the player lives and what it remembers, which lessons and which Editions get
narrated, who pays for a render and when it happens, and whether listening counts
as Progress.

## Notes

- **This map carries build tickets as well as decisions**, stated here because
  wayfinder's default is plan-don't-do. Tickets 02 and 03 are builds.
- **Narration is recorded off the server and uploaded** (2026-11-24, ticket 02,
  the owner's instruction). The operator renders a course on their own machine
  with **Kokoro** (Kokoro-82M, an open model, model id `kokoro-v1.0`) and uploads
  the mp3s. Nothing on the server calls a speech provider, so there is no key, no
  per-character bill and no request cap. This REPLACES the ElevenLabs pilot of
  2026-09-15, and everything that pilot's notes said about cost ($0.72 a lesson,
  about $50 a course), the 10,000-character request cap, chunk-and-stitch, the
  per-key credit quota and `pnpm voices:prod` is history, not guidance.
- **The operator's loop** is three steps, all resumable:
  `pnpm narrate:prod --topic <slug>` pulls each lesson's narration script into
  `.narration/<slug>/text/` (gitignored); a Kokoro front end renders
  `.narration/<slug>/audio/<voice>/<same name>.mp3`; `pnpm narrate:prod --topic
  <slug> --push` uploads what the deployment lacks. A pull deletes a local mp3
  whose words have moved on (the lesson was edited, or a `speakable` rule
  changed), and refuses to run against another deployment than the folder was
  pulled from. In the owner's checkout on 2026-11-24 `pnpm narrate` and
  `pnpm narrate:prod` resolve to the SAME deployment: both hit production. The header of
  `scripts/narrate.ts` has the render command. The Kokoro tool itself is outside
  this repo (on the owner's laptop at `C:\Code\tools\read-aloud`).
- **Voice casting, 2026-11-24:** two voices, chosen by the repo owner, and a
  learner picks between them: **Michael** (`am_michael`, American) and **Emma**
  (`bf_emma`, British). The list is `NARRATION_VOICES` in
  `convex/narrationVoices.ts` and its first entry is the default. He chose them
  from a sample of a novel, not of course text. George (ElevenLabs
  `JBFqnCBsd6RMkjVDRZzb`), cast 2026-09-15, is retired.
- **Measured 2026-11-24:** `prophetic-school` is 56 lessons and 524,690 narration
  characters as first pulled (about 96,000 words) after `speakable`, so roughly ten hours of audio
  per voice. Kokoro on the owner's laptop (i7-1065G7, CPU only) makes about one
  minute of audio per minute when it has the machine to itself, and about a third
  of that while sharing it.
- **`speakable` exists because Kokoro reads characters literally**
  (`convex/narrationText.ts`). "John 16:13" came out as "sixteen thirteen", a
  middle dot or an arrow was dropped so two phrases ran together, and a slash was
  read as "slash". Every rule in it is for a pattern counted in `prophetic-school`,
  not a general normaliser: a second course will want its pulled text read through
  before it is rendered.
- **Who hears a recording:** exactly who the reader would show that lesson to, in
  the English Edition, on any course that has one. Same seam as the reader
  (`resolveEdition`, `lessonLocked`), so a paid course's narration is behind its
  paywall and a holder of only a translated Edition hears that Edition's
  recordings or nothing (see the Hindi note below), never English. An
  administrator with no grant hears nothing either, as the reader shows them
  nothing. The pilot's `prophetic-school`-only constant and its admin-only render
  permission went with the bill they guarded. A recording counts only if it is in a current voice,
  under the current model, and of the lesson body as it reads now; an edited
  lesson goes silent until it is rendered and pushed again.
- **A Guest hears it too, since 2026-11-27** (the owner's instruction: "any
  course that has audio to show it on the free / public version as well"). The
  public reader (`/share/<token>` and `/courses/<slug>`) asks
  `public.publicNarration`, which resolves the Guest exactly as `publicLesson`
  does and then runs the same `narrationFor` checks as the signed-in `status`.
  So it is still the rule above and not a second one: a Guest on a free open
  course hears every recorded lesson, a Guest on a paid course hears the free
  preview lesson only, and a translated Edition's link hears nothing. This
  replaces "a signed-out visitor hears nothing". Cost is download traffic only
  (about 4 MB a full listen), paid when play is pressed. Evidence: 6 tests in
  `convex/lessonAudio.test.ts`, typechecked; NOT walked in a browser.
- **Hindi is narrated, 2026-11-27** (the owner's instruction): Kokoro `hm_omega`
  (male, the default) and `hf_alpha` (female), chosen from samples of lesson 1
  (`docs/narration-tts-by-language.html`). The rule is the English one with the
  translated body in place of the lesson's: **a translated lesson is narrated once
  a person has edited it.** The Edition editor's save makes a `translations` row's
  body a blob, a recording pins that blob, and the next save silences it until it
  is rendered again. A lesson still on the machine's inline translation is not
  narrated and refuses an upload. The voices per language are
  `NARRATION_VOICES_BY_LANG` in `convex/narrationVoices.ts`; the operator loop is the
  same three steps with `--lang hi` (`.narration/prophetic-school.hi/`), and
  `speakable(text, "hi")` says chapter and verse, pages and ranges in Hindi. On
  2026-11-27 lessons 1 to 16 were the edited ones, so those 16 were rendered.
  Evidence: 7 tests in `convex/lessonAudio.test.ts` and `narrationText.test.ts`,
  typechecked; NOT walked in a browser.
- **Spanish is narrated, 2026-12-01** (the owner's instruction), on the Hindi
  rule (edited lessons only). The cast differs by **accent, not sex**: Kokoro
  `em_alex` for Latin America (the default) and `em_santa` for Spain and
  Argentina, both male. The split is the Spanish translator's, from a blind test
  of lesson 1 samples (the owner relayed it; Piper `es_MX-claude` was the one
  voice they rejected, as robotic). The reader labels a voice by region when
  `NARRATION_VOICE_REGION` names one. `speakable(text, "es")` says references in
  Spanish and drops the literal Markdown asterisks found in five edited Spanish
  lessons; those asterisks are on the page too, so the reader shows them. On
  2026-12-01, 51 of 56 lessons were edited (546,587 characters), and the render
  started that morning (`.narration/render.ps1 -Lang es -Voices em_alex,em_santa`).
  Evidence: 6 tests in `narrationText.test.ts`, typechecked; NOT walked in a
  browser. Production accepted the first 13 uploads on 2026-12-01 (lessons 1 to 8,
  none refused), and `.narration/autopush.ps1 -Lang es` uploads the rest as they
  render.
- **French is narrated, 2026-12-02** (the owner's instruction), on the same
  rule. One voice, Kokoro `ff_siwis` (female), the only French voice Kokoro has;
  the owner preferred Kokoro over the translators' Piper options (`fr_FR-tom` has
  an AGPLv3 dataset licence and Piper is not wired in; Piper `fr_FR-siwis` is the
  same SIWIS speaker). The reader shows no voice picker for a one-voice cast
  (`voices.length > 1` in `ArtifactView.tsx`). `speakable(text, "fr")` says
  references in French; on 2026-12-02, 55 of 56 lessons were edited (626,129
  characters). Kokoro's espeak phonemizer rejects `--lang fr` and wants `fr-fr`,
  which `.narration/render.ps1` now maps (verified on a short sample, 1.87x real
  time). Render: `.narration/render.ps1 -Lang fr -Voices ff_siwis`, uploads by
  `.narration/autopush.ps1 -Lang fr -Voices 1`. Evidence: 6 tests in
  `narrationText.test.ts`, typechecked; NOT walked in a browser, and no French
  upload had reached production when this was written.
- **Afrikaans is narrated, 2026-12-03** (the owner's instruction), on the same
  rule. One voice, Microsoft Edge's neural `af-ZA-WillemNeural` (male), the
  first voice that is not Kokoro (Kokoro has no Afrikaans); the owner chose it
  after hearing it in the Afrikaans ad's voice-over, knowing edge-tts sends the
  course text to Microsoft. A recording's model now follows its voice:
  `narrationModel()` gives `edge-tts` for an Edge `...Neural` id and
  `kokoro-v1.0` for the rest, so every Kokoro recording stays current.
  `speakable(text, "af")` says references in Afrikaans and spells out the
  abbreviated book names; a sample showed Edge needs it (it read "16:13" as
  "16 13", dropped the section sign, "&", "=", "+", "~" and the arrow silently,
  and spelled "hfst" and "ens" letter by letter). On 2026-12-03 all 56 lessons
  were edited (568,416 characters). Render: `read_aloud.py` in `.venv-edge`
  (see the `scripts/narrate.ts` header), 10.05 h of audio in 37 minutes, 0
  failed. Production accepted all 56 uploads that day, none refused (commit
  `f41c999`). Evidence: tests in `lessonAudio.test.ts`, `narrationText.test.ts`
  and `narrationDock.test.ts`, typechecked, and the first line of lesson 1
  confirmed spoken by Edge's word boundaries; NOT listened to by a person and
  NOT walked in a browser.
- **Urdu is narrated, 2026-12-14** (the owner asked for
  Urdu audio "as for Afrikaans and English"). Edge's Pakistani pair:
  `ur-PK-AsadNeural` (male, default) and `ur-PK-UzmaNeural` (female); Edge also
  offers `ur-IN-SalmanNeural` and `ur-IN-GulNeural`. `speakable(text, "ur")` says
  the marks counted in the 53 edited Urdu lessons (530,210 characters) in Urdu;
  before it, Urdu fell through to the English rules. Commit `aa35d7c`. Evidence:
  5 tests in `narrationText.test.ts`, typechecked, and a lesson 1 sample rendered
  in both voices; NOT listened to by a person. Deployed with the push of
  `89fadb2`; production accepted all 106 uploads (53 lessons, both voices) that day, none
  refused. Render: `.narration/render_edge.py`, one voice at a time. Edge refuses many
  Urdu requests ("NoAudioReceived"): 12 in flight failed nearly every piece, 3 in flight
  failed about one in three, and 9 lessons needed a second pass at `--jobs 1`.
  Lessons 4, 8 and 9 were still inline `html` (never saved in the editor), so 53 of 56
  were narrated. The owner said the whole Urdu Edition is edited, so on 2026-12-14 each
  inline body was uploaded unchanged as a blob and set with `backfill:setHtmlStorageId`
  (what an editor save does, without restamping `sourceHash`). All 56 are now narrated
  in both voices, 112 recordings on prod.
  **Blocker found the same day: the Urdu Edition's Bible references are mostly
  reversed.** Of 395 chapter:verse references, 338 are the English lesson's with
  chapter and verse swapped (lesson 1 has "یوحنا 13:16" for John 16:13), 46 match,
  11 match neither. Ranges come out scrambled ("1 یوحنا 1:4-2" for 1 John 4:1-2).
  A browser lays them out as stored (checked in a standalone `dir="rtl"` render, not the reader), so
  the page is wrong too, not only the audio. Narration speaks the stored order, so
  fix the Edition text before the full render; a pull silences any mp3 whose
  lesson changed.
- **George's recordings were purged from production on 2026-11-25** (3 rows, on
  the owner's yes). The rule below still holds for anything retired later.
- **Retired recordings stay in storage until purged.** `npx convex run
  lessonAudio:purgeRetired '{"apply":true}'` deletes every row and file that is no
  longer served (dry run without `apply`). It is irreversible and deletes audio
  that was paid for, so it runs only on the owner's explicit say-so.
- The deferred scoping note the pilot cut a slice out of is
  `../authoring/assets/deferred/course-audio.md`. It still holds the questions this
  map has not reached: Editions, and whether listening ticks Progress.
- **The player is built** (2026-09-18, commit `769c34d`): a bar docked to the foot
  of the lesson, appearing once playback starts. See ticket 01 for every call it
  locked and `assets/01-floating-player-prototype.html` for the four surfaces it
  was chosen from (open it in a browser, it needs no server).
- Skills: `/ponytail`, `/tdd`. `/prototype` before any further player UI: the
  four-variant lab in `assets/` is the shape that worked, and the HITL rule in
  CLAUDE.md means a written description of a player is not a player.

## Decisions so far

<!-- one line per resolved ticket -->

- [Scope the floating player](tickets/01-the-floating-player.md): a bar docked to
  the foot of the lesson, appearing once playback is asked for, carrying
  play/pause, the lesson title, elapsed over total and a progress hairline.
  In-lesson only (leaving still stops playback), resume for the length of one
  visit in memory rather than in Progress, text highlighting ruled out. Decided
  against a prototype the owner opened, and built the same day.
- **English moved off Kokoro, 2026-12-07** (the owner's instruction, after
  hearing prophetic-school lesson 1 in Edge `en-US-AndrewMultilingualNeural` and
  `en-US-AvaMultilingualNeural` against Kokoro `am_michael`). Andrew (male,
  default) and Ava (female) replace Michael and Emma in every English course
  (prophetic-school, growing-unto-glory, hearing-god-s-voice) and in the English
  videos and Shorts, "for now". Free edge-tts now, the same unofficial endpoint
  as Afrikaans, knowing the text goes to Microsoft; moving every Edge voice to
  the paid, licensed Azure Speech service is
  [ticket 04](tickets/04-edge-voices-to-azure-speech.md). Render:
  `.narration/render_edge.py` (parallel, skips existing mp3s), about 9.6x real
  time with 12 lessons in flight on 2026-12-07; one lesson alone renders slower
  than real time. Edge ids carry no sex letter, so `NARRATION_VOICE_SEX` in
  `convex/narrationVoices.ts` labels them. Switching the cast retires every
  Kokoro English recording on deploy (`isCurrent`), and `saveUpload` refuses a
  voice not in the cast, so English is silent from the deploy until the Edge
  uploads land: push the code, then upload straight away.
- [Replace the ElevenLabs render with uploaded Kokoro recordings, in two
  voices](tickets/02-kokoro-recordings-two-voices.md): nothing on the server
  calls a speech provider; the operator renders locally and pushes mp3s, and a
  recording is served to exactly whom the reader would show the lesson. Built
  2026-11-24, deployed 2026-11-25, all 56 `prophetic-school` lessons in both
  voices by 2026-11-27.

## Not yet specified

- **Does listening travel across lessons?**
  Ticket 01 kept the `<audio>` in `LessonView`, so navigating away stops it, and
  named this the map's biggest remaining question rather than a detail. A player
  that keeps reading while the learner moves through the course is a different
  component in the root layout with its own queue, and it needs a reason to exist
  before it gets one: nobody has asked to listen across lessons yet.
- **Urdu, and Editions beyond the five narrated.** Hindi, Spanish, French and
  Afrikaans are decided and narrated (see Notes; corrected 2026-12-07, this
  bullet had still listed French and Afrikaans as undecided). Urdu was cast on 2026-12-14 (see Notes). Nobody has decided whether narration is a
  per-tenant opt-in.
- **Does listening count as Progress?** A learner who hears a lesson end to end has
  arguably completed it, and the reader currently only ticks on advance.
- **Other courses.** `prophetic-school` (all 56 lessons, 2026-11-27) and
  `growing-unto-glory` (all 8, uploaded 2026-11-27) and `hearing-god-s-voice` (all 8, uploaded
  2026-11-30) are recorded, both voices. The gate no longer names
  a course, so recording another is an operator decision (render, push), not a
  code change. Nobody has decided which courses get audio or who asks for it.

## Out of scope

- Generating media (the marketing trailer, the two-host podcast overview), which is
  [media-generation](../media-generation/map.md). This map is about narrating the
  course as authored.
