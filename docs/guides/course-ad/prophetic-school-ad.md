# The prophetic-school ad: the standard

One script, one scene order and one rule book for every language of the
"Growing your relationship with the Holy Spirit" ad (topic `prophetic-school`, tenant
YWAM Potch). Written 2026-12-03 from the Spanish ad of 2026-12-02 (the newest), widened
to cover every learner-facing feature the course really has. The English and French
ads are built from this file; the Spanish ad should be re-cut to it next.

Build: `brag-output/prophetic-school-standard/work/` (gitignored), one config per
language. See **Rebuild** at the end.

## Format

- Landscape 1920x1080, 30 fps, H.264 + AAC, about 75 s (English 75.3 s, French 77.1 s on
  2026-12-03). Poster frame baked in as frame 0: the second clip just started.
- The YWAM Potch tenant palette and Spectral, from the live site's compiled CSS
  (`brag-output/_shared/assets/`). Paper `#f9f4ea`, ink `#1e2740`, navy `#1b2a80`,
  gold `#d8a93f`.
- A rebuild from the code, not a screen recording: the lesson page, the player dock,
  the quiz card and the certificate use the app's own class lists and words.
- All on-screen words and the voice-over are in the ad's language. Nothing else.
- Music: the shared synth (same instruments as every YWAM Potch ad), ducked to about
  30% under every spoken line.
- No dashes on screen or in the voice-over. A real string that carries one (quiz
  feedback, some lesson titles) is cut at the dash or has the dash replaced by a full
  stop, and this is the only edit made to real text.

## What the course gives a learner (the feature list the ad must cover)

Verified 2026-12-03 in the code and on prod (`capable-barracuda-769`).

| # | Feature | In the ad | Evidence |
|---|---|---|---|
| 1 | 56 lessons on three themes: hearing God's voice, the gifts of the Spirit, a daily walk with Him | Scene 2 | Edition rows on prod; the course mission |
| 2 | Each lesson is short and practical: a Scripture passage, one practice, about 10 minutes (the three pills under every title) | Scene 3 | lesson 1 header on prod; 52 lessons say ~10 min, 4 say ~9 min |
| 3 | Quizzes in every lesson: 3 multiple choice and 1 fill-in, each answer explained | Scene 4 | 4 `.quiz` blocks in lesson 1 in every Edition; `lessons/_partials/foot.html` |
| 4 | Narration: press play, a player docks at the bottom with a seek line and clock | Scene 5 | `NarrationDock` in `src/app/_components/ArtifactView.tsx` |
| 5 | A choice of voice where the Edition has two, carrying on from the same place | Scene 6 | `NARRATION_VOICES_BY_LANG`, `carryOver` in `narrationDock.ts` |
| 6 | Playback speed, 0.8x to 2x, one chip that steps through the speeds, remembered on the device | Scene 6 | `SPEEDS` in `narrationDock.ts`; chip in `ArtifactView.tsx` (added 2026-11-27, missing from the Spanish ad) |
| 7 | Progress: the course reopens at the next lesson; "Complete and continue" ticks each one off | Scene 7 | `CoursePanes.tsx`, `LessonFoot.tsx` |
| 8 | A certificate when the course is finished, with the learner's own name, shareable by link | Scene 8 | prod: topic `status: completed`, no per-course `certificates: false`, tenant flag `certificates: true`, 8 already issued; `Certificate.tsx` |
| 9 | Several languages (Editions) | Scene 9 | prod `publishedEditions` for prophetic-school: en, af, mg, nl, es published (fi unpublished) |
| 10 | First lesson free on a paid Edition, pay once, keep for good | Scene 10, where the Edition is priced | `Paygate.tsx`; `messages/*.json` `unlockEditionBody`; prod `editionPricing` |
| 11 | On the phone, installable to the home screen | Scene 10 caption | `InstallSheet.tsx` |

**Left out on purpose:**

- **Ask a question.** Learners cannot ask: only the course owner can write, and
  prophetic-school has teacher Q&A switched off (prod `teacherQa: false`; the school
  does not want learners talking to a language-model teacher, `.plan/maps/teacher-qa/map.md`).
- **Offline.** Lessons need a connection (`public/sw.js`, `Offline.needsConnection`).
  The poster's "read it on your phone, offline" line claims more than the app does.
- **The poster.** A marketing sheet for the owner, not something a learner gets.

## Scene order (identical in every language)

| # | Scene | About | On screen | Voice-over |
|---|---|---|---|---|
| 1 | Hook | 0 to 5.5 s | Edition eyebrow; the course title in the Edition's language resolving out of a blur; the language line | VO1 |
| 2 | What it covers | 5.5 to 13 s | Phone with lesson 1 rises; "56 lessons." and the three themes, one bullet at a time | VO2 |
| 3 | One lesson at a time | 13 to 19 s | The three real pills under lesson 1's title light up in turn | VO3 |
| 4 | Quizzes | 19 to 27 s | The phone scrolls to lesson 1's first quiz; a finger taps the right answer; it turns green and the real feedback appears | VO4 |
| 5 | Narration | 27 to 34 s | Scroll back up; play pressed; the dock rises; the first real recording of lesson 1 plays | VO5, clip A |
| 6 | Voice and speed | 34 to 46 s | Two voices: the cog, the voice popup, the other voice picked, clip B carries on. One voice: the speed chip pressed to 1.25x, clip B plays at 1.25x. Both: the speed caption | VO6, clip B |
| 7 | Every lesson | 46 to 52 s | Four columns of the Edition's real lesson titles drift past, a voice mark on each narrated one, unedited ones faded | VO7 |
| 8 | Certificate | 52 to 58 s | The real certificate card (`cert-doc` classes), "Your name", the course title, the lesson count | VO8 |
| 9 | Languages | 58 to 62 s | One chip per published Edition, each in its own language | VO9 |
| 10 | Outro | 62 to 70 s | YWAM Potch mark, title, Edition line, feature chips; price and "first lesson free" and the URL only where verified | VO10 |

Timings are targets: the build reads the real lengths of the voice-over files and lays
the scenes out from them.

## Voice-over and captions

The VO is read by the Edition's own default narrator (Kokoro, `read_aloud_kokoro.py`),
so the ad sounds like the course. Numbers are written as words so the voice says them.

### English (narrator `am_michael`; clips `am_michael` then `bf_emma`)

| # | Voice-over | Caption |
|---|---|---|
| 1 | Growing your relationship with the Holy Spirit. Read it, or hear it. | eyebrow "Prophetic School"; *Read it.* or *hear it.* |
| 2 | Fifty-six lessons to hear God's voice, know the gifts of the Spirit, and walk with Him every day. | 56 *lessons.* / Hear God's voice / The gifts of the Spirit / Walk with Him every day |
| 3 | One lesson at a time. A passage of Scripture, one practice, about ten minutes. | One lesson *at a time.* / Scripture, one practice, about 10 minutes. |
| 4 | Every lesson checks what stuck: four questions, and a reason for every answer. | Check what *stuck.* / Four questions in every lesson, each one explained. |
| 5 | And every lesson can be heard. Press play. | Now, *read aloud.* / Press play. |
| clip A | lesson 1, Male: "Each truly reborn Christian has one question. How can I grow in my walk with God?" | Male |
| 6 | Choose a male or a female voice. It carries on from the same place. | Choose the *voice.* / Male or Female / It carries on from the same place. / Any speed, 0.8x to 2x. |
| clip B | lesson 1, Female: "God has given us the Holy Spirit in the new covenant. When we want to grow in our relationship with the Holy Spirit it begins with one practice: quieting down and listening." | Female |
| 7 | All fifty-six lessons, in both voices. And it opens where you left off. | 56 lessons. *All narrated.* / In both voices. It opens where you left off. |
| 8 | Finish the course, and claim your certificate. | *Your* certificate. / Finish every lesson, then claim it and share it. |
| 9 | Also in Afrikaans, Malagasy, Dutch and Spanish. | Five *languages.* / English · Afrikaans · Malagasy · Nederlands · Español |
| 10 | The first lesson is free. | title; "First lesson free"; R100 · $12 · €10, pay once; ywampotch.my-course.app; Add it to your home screen. |

### French (narrator `ff_siwis`, the only French voice; both clips `ff_siwis`)

| # | Voice-over | Gloss |
|---|---|---|
| 1 | Approfondir votre relation avec le Saint-Esprit. Maintenant en français. | Growing your relationship with the Holy Spirit. Now in French. |
| 2 | Cinquante-six leçons pour entendre la voix de Dieu, connaître les dons de l'Esprit, et marcher avec Lui chaque jour. | Fifty-six lessons to hear God's voice, know the gifts of the Spirit, and walk with Him every day. |
| 3 | Une leçon à la fois. Un passage des Écritures, une compétence, environ dix minutes. | One lesson at a time. A Scripture passage, one skill, about ten minutes. |
| 4 | Chaque leçon vérifie ce que vous avez retenu : quatre questions, et une explication pour chaque réponse. | Every lesson checks what you kept: four questions, and an explanation for every answer. |
| 5 | Et chaque leçon s'écoute aussi. Appuyez sur lecture. | And every lesson can be listened to as well. Press play. |
| clip A | lesson 1, 1x: "Chaque chrétien véritablement né de nouveau se pose une question. Comment puis-je grandir dans ma marche avec Dieu ?" | |
| 6 | Choisissez votre vitesse d'écoute. Votre réglage reste sur votre appareil. | Choose your listening speed. Your setting stays on your device. |
| clip B | lesson 1, at 1.25x: "Dieu nous a donné le Saint-Esprit dans la nouvelle alliance. Lorsque nous voulons grandir dans notre relation avec le Saint-Esprit, cela commence par une compétence : faire le calme et écouter." | |
| 7 | Cinquante-cinq leçons déjà narrées. Et le cours s'ouvre là où vous vous étiez arrêté. | Fifty-five lessons already narrated. And the course opens where you left off. |
| 8 | Terminez le cours, et réclamez votre certificat. | Finish the course, and claim your certificate. |
| 9 | Le cours existe aussi en anglais, en afrikaans, en malgache, en néerlandais et en espagnol. | The course also exists in English, Afrikaans, Malagasy, Dutch and Spanish. |
| 10 | Approfondir votre relation avec le Saint-Esprit. Édition française. | Growing your relationship with the Holy Spirit. French Edition. |

Captions (with gloss): Édition française / Maintenant en *français.* · 56 *leçons.* /
Entendre la voix de Dieu / Les dons de l'Esprit / Marcher avec Lui chaque jour · Une
leçon *à la fois.* / Les Écritures, une compétence, environ 10 minutes. · Vérifiez ce
que vous avez *retenu.* / Quatre questions par leçon, chacune expliquée. · Maintenant,
*à écouter.* / Appuyez sur lecture. · Choisissez la *vitesse.* / De 0,8x à 2x. / Votre
réglage reste sur votre appareil. · 56 leçons. *55 narrées.* / Le cours s'ouvre là où
vous vous étiez arrêté. · *Votre* certificat. / Terminez chaque leçon, puis réclamez-le
et partagez-le. · Aussi en *cinq langues.* / English · Afrikaans · Malagasy · Nederlands
· Español · Outro chips: 56 leçons · 55 narrées · Quiz · Certificat.

### Spanish (to re-cut; narrator `em_alex`, clips `em_alex` then `em_santa`)

Keep the Spanish ad's lines 1, 2, 4, 5 and its clips, and add: 3 "Una lección a la vez.
Un pasaje de las Escrituras, una habilidad, unos diez minutos."; 4 (quiz) "Cada lección
comprueba lo que aprendiste: cuatro preguntas, y una explicación para cada respuesta.";
the speed caption "Cualquier velocidad, de 0,8x a 2x."; 8 "Termina el curso, y
reclama tu certificado."; 9 "También en inglés, afrikáans, malgache y neerlandés."; 10
the price, now that the Edition is priced (prod 2026-12-03: R200, EUR 10) and published,
once its URL is checked to open in Spanish. A Spanish speaker checks these first.

## Per-language facts (prod, 2026-12-03)

| | English | French | Spanish |
|---|---|---|---|
| Course title | Growing your relationship with the Holy Spirit | Approfondir votre relation avec le Saint-Esprit | Cultivando tu relación con el Espíritu Santo |
| Lessons / narrated | 56 / 56, two voices | 56 / 55 edited and rendered, one voice | 56 / 51, two voices |
| Published | yes | **no** | yes |
| Price | R100, USD 12, EUR 10 | **none** | R200, EUR 10 |
| Recordings on the site | yes | **not yet** (rendered 2026-12-02, upload waits on the push) | yes |
| Price and URL in the ad | yes | no | after a check |

## Honesty rules

- Every number on screen is read from prod or the code by the build, which refuses to
  build when it changes (lesson counts, narrated counts, labels from `messages/*.json`,
  every phone sentence checked against the published lesson).
- Clip boundaries are found at the recording's own pauses and checked by sentence count;
  the second clip starts at the sentence after the one the first ends on.
- A price, "first lesson free" or a URL appears only for a published, priced Edition.
- The French ad must not be posted before the French Edition is published and its
  recordings are uploaded. Whether to price it is the owner's call; until then it says
  nothing about price.
- A native speaker checks the captions and VO before an ad is posted.
- The certificate shows "Your name" in the name slot and the 🎓 glyph in the medallion,
  which is what the 8 certificates already issued carry (`publicCertificate` on prod).
  The course now has an uploaded emblem image, which a new certificate would show
  instead; it is not reachable without signing in, so the ad keeps the glyph.
- The lesson page in the phone is lesson 1's real opening, then grey lines standing in
  for the rest of the lesson, then its real first quiz. It is not a capture.

## Rebuild

From the repo root, refresh the facts: `pnpm tsx brag-output/prophetic-school-standard/work/fetch-edition.ts <lang>`.
From `brag-output/prophetic-school-standard/work/`: `bash render.sh <lang>`. It
synthesises the VO, lays out `timing-<lang>.json` from the VO lengths, builds the page,
renders the frames and writes `brag-output/prophetic-school-standard/<lang>/brag.mp4`
and `brag.jpg`.
