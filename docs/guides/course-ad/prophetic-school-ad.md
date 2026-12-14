# The prophetic-school ad: the standard

One script, one scene order and one rule book for every language of the
"Growing your relationship with the Holy Spirit" ad (topic `prophetic-school`, tenant
YWAM Potch). Written 2026-12-03 from the Spanish ad of 2026-12-02 (the newest), widened
to cover every learner-facing feature the course really has. On 2026-12-03 seven ads
were built from this file: English, French, Spanish, Hindi, Dutch, Afrikaans and
Malagasy (every published Edition, plus French and Hindi, which are not published yet).
The Spanish ad of 2026-12-02 is replaced by the Spanish ad built here.

Build: `brag-output/prophetic-school-standard/work/` (gitignored), one config per
language. See **Rebuild** at the end. The vertical YouTube Shorts made from this standard
are in [prophetic-school-shorts.md](prophetic-school-shorts.md).

## Format

- Landscape 1920x1080, 30 fps, H.264 + AAC, 75 to 90 s for the narrated cut, about 50 s for the
  others. Second cut, 2026-12-04: English 79.1 s, French 81.4 s, Spanish 82.4 s, Hindi
  92.6 s, Dutch 56.7 s, Afrikaans 82.3 s, Malagasy 53.4 s; every one -16.7 to -18.0 dB
  mean (the Malagasy mix, music only, is turned down 3.5 dB to match). Poster frame baked in as
  frame 0: the second clip just started, or in a cut without clips, the quiz just answered.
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
| 2b | Reading: the lesson itself, at the learner's own pace, with Scripture cards whose key words are highlighted and numbered teaching sections | Scene 3b | lesson 1's first `.verse` card (its `<mark>` highlights kept), first `<h2>` and its first paragraph, read from the published lesson by the build |
| 3 | Quizzes in every lesson: 3 multiple choice and 1 fill-in, each answer explained | Scene 4 | 4 `.quiz` blocks in lesson 1 in every Edition; `lessons/_partials/foot.html` |
| 4 | Narration: press play, a player docks at the bottom with a seek line and clock | Scene 5 | `NarrationDock` in `src/app/_components/ArtifactView.tsx` |
| 5 | A choice of voice where the Edition has two, carrying on from the same place | Scene 6 | `NARRATION_VOICES_BY_LANG`, `carryOver` in `narrationDock.ts` |
| 6 | Playback speed, 0.8x to 2x, one chip that steps through the speeds, remembered on the device | Scene 6 | `SPEEDS` in `narrationDock.ts`; chip in `ArtifactView.tsx` (added 2026-11-27, missing from the Spanish ad) |
| 7 | Progress: the course reopens at the next lesson; "Complete and continue" ticks each one off | Scene 7 | `CoursePanes.tsx`, `LessonFoot.tsx` |
| 8 | A certificate when the course is finished, with the learner's own name, shareable by link | **Left out** (the owner, 2026-12-03) | prod: topic `status: completed`, no per-course `certificates: false`, tenant flag `certificates: true`, 8 already issued; `Certificate.tsx` |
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
- **The certificate.** It is real (row 8), but the owner asked on 2026-12-03 for the
  scene to come out of every ad. The build still knows how to draw it (`#s6`), it is just
  never shown, and the outro has no Certificate chip.

## Scene order (identical in every language)

Second cut, 2026-12-03 (the owner's instruction): scene 3b (reading) added, scene 8
(certificate) removed, and the languages scene says more are on the way.

| # | Scene | About | On screen | Voice-over |
|---|---|---|---|---|
| 1 | Hook | 0 to 5.5 s | Edition eyebrow; the course title in the Edition's language resolving out of a blur; the language line | VO1 |
| 2 | What it covers | 5.5 to 13 s | Phone with lesson 1 rises; "56 lessons." and the three themes, one bullet at a time | VO2 |
| 3 | One lesson at a time | 13 to 19 s | The three real pills under lesson 1's title light up in turn | VO3 |
| 3b | Reading | 19 to 25 s | The phone scrolls slowly through lesson 1's real first Scripture card (highlights kept), its first section heading and first paragraph | VO11 |
| 4 | Quizzes | 25 to 33 s | The phone scrolls on to lesson 1's first quiz; a finger taps the right answer; it turns green and the real feedback appears | VO4 |
| 5 | Narration | 27 to 34 s | Scroll back up; play pressed; the dock rises; the first real recording of lesson 1 plays | VO5, clip A |
| 6 | Voice and speed | 34 to 46 s | Two voices: the cog, the voice popup, the other voice picked, clip B carries on. One voice: the speed chip pressed to 1.25x, clip B plays at 1.25x. Both: the speed caption | VO6, clip B |
| 7 | Every lesson | 46 to 52 s | Four columns of the Edition's real lesson titles drift past, a voice mark on each narrated one, unedited ones faded | VO7 |
| 8 | (removed 2026-12-03) | | | |
| 9 | Languages | 58 to 64 s | One chip per published Edition, each in its own language, then "Many more on the way." | VO9 |
| 10 | Outro | 62 to 70 s | YWAM Potch mark, title, Edition line, feature chips; price and "first lesson free" and the URL only where verified | VO10 |

Timings are targets: the build reads the real lengths of the voice-over files and lays
the scenes out from them.

## Three cuts

The scene order is the same everywhere, but an Edition only gets the scenes that are
true for it. `cfg.cjs` picks the cut from the facts:

| Cut | When | Scenes | Editions on 2026-12-03 |
|---|---|---|---|
| Narrated | The Edition has recordings on prod (`lessonAudio` rows for its language) | All ten | English, Spanish, Hindi, Afrikaans (Edge `af-ZA-WillemNeural`, on prod since 2026-12-03); French once its uploads land |
| Reading | No recordings on prod | 5 (Narration) and 6 (Voice and speed) are dropped: no play button on the phone, no dock, no clips. The wall has no voice marks and fades nothing, since every lesson reads the same. About 55 s | Dutch, Malagasy |
| Captions only | The reading cut, and no speech engine speaks the language | No voice-over at all: music and captions. The English VO lengths time the captions | Malagasy |

The VO is read by the Edition's own narrator where it has one (Kokoro). Dutch and
Afrikaans have no course narrator, so their VO is a Microsoft Edge neural voice
(`read_aloud.py`, `nl-NL-MaartenNeural` and `af-ZA-WillemNeural`, male like the English
narrator). That sends the VO lines, which are ad copy and nothing private, to
Microsoft's servers. Malagasy has no voice in Kokoro or in Edge's voice list, and none
is installed for Piper or Mimic 3 in `C:\Code\tools\read-aloud\models` (checked
2026-12-03).

**Interface language.** The app's own words (certificate labels, the voice picker) come
from `messages/<code>.json`, which exist for en, af, es, fr, hi and ur
(`src/i18n/config.ts` `LOCALES`). A Dutch or Malagasy learner sees English chrome
around their lesson, so the Dutch and Malagasy certificates show the English labels
("Certificate of completion", "Your name") with the course title in Dutch or Malagasy.
The ad shows it as the learner would see it. The certificate date is in the Edition's
language, because `Certificate.tsx` formats it with the device's locale.

## Voice-over and captions

The VO is read by the Edition's own default narrator (Kokoro, `read_aloud_kokoro.py`),
so the ad sounds like the course. Numbers are written as words so the voice says them.

### English (narrator `am_michael`; clips `am_michael` then `bf_emma`)

| # | Voice-over | Caption |
|---|---|---|
| 1 | Growing your relationship with the Holy Spirit. Read it, or hear it. | eyebrow "Prophetic School"; *Read it.* or *hear it.* |
| 2 | Fifty-six lessons to hear God's voice, know the gifts of the Spirit, and walk with Him every day. | 56 *lessons.* / Hear God's voice / The gifts of the Spirit / Walk with Him every day |
| 3 | One lesson at a time. A passage of Scripture, one practice, about ten minutes. | One lesson *at a time.* / Scripture, one practice, about 10 minutes. |
| 11 (after 3) | Read it at your own pace: the Scripture, the teaching, and one practice to try. | Read it at *your own pace.* / The Scripture, the teaching, the practice. |
| 4 | Every lesson checks what stuck: four questions, and a reason for every answer. | Check what *stuck.* / Four questions in every lesson, each one explained. |
| 5 | And every lesson can be heard. Press play. | Now, *read aloud.* / Press play. |
| clip A | lesson 1, Male: "Each truly reborn Christian has one question. How can I grow in my walk with God?" | Male |
| 6 | Choose a male or a female voice. It carries on from the same place. | Choose the *voice.* / Male or Female / It carries on from the same place. / Any speed, 0.8x to 2x. |
| clip B | lesson 1, Female: "God has given us the Holy Spirit in the new covenant. When we want to grow in our relationship with the Holy Spirit it begins with one practice: quieting down and listening." | Female |
| 7 | All fifty-six lessons, in both voices. And it opens where you left off. | 56 lessons. *All narrated.* / In both voices. It opens where you left off. |
| 9 | Also in Afrikaans, Malagasy, Dutch and Spanish. And many more on the way. | Five *languages.* / English · Afrikaans · Malagasy · Nederlands · Español / Many more *on the way.* |
| 10 | The first lesson is free. | title; "First lesson free"; R100 · Pay once, keep it forever.; ywampotch.my-course.app; Add it to your home screen. |

### French (narrator `ff_siwis`, the only French voice; both clips `ff_siwis`)

| # | Voice-over | Gloss |
|---|---|---|
| 1 | Approfondir votre relation avec le Saint-Esprit. Maintenant en français. | Growing your relationship with the Holy Spirit. Now in French. |
| 2 | Cinquante-six leçons pour entendre la voix de Dieu, connaître les dons de l'Esprit, et marcher avec Lui chaque jour. | Fifty-six lessons to hear God's voice, know the gifts of the Spirit, and walk with Him every day. |
| 3 | Une leçon à la fois. Un passage des Écritures, une compétence, environ dix minutes. | One lesson at a time. A Scripture passage, one skill, about ten minutes. |
| 11 (after 3) | Lisez à votre rythme : les Écritures, l'enseignement, et une pratique à essayer. | Read at your own pace: the Scriptures, the teaching, and a practice to try. |
| 4 | Chaque leçon vérifie ce que vous avez retenu : quatre questions, et une explication pour chaque réponse. | Every lesson checks what you kept: four questions, and an explanation for every answer. |
| 5 | Et chaque leçon s'écoute aussi. Appuyez sur lecture. | And every lesson can be listened to as well. Press play. |
| clip A | lesson 1, 1x: "Chaque chrétien véritablement né de nouveau se pose une question. Comment puis-je grandir dans ma marche avec Dieu ?" | |
| 6 | Choisissez votre vitesse d'écoute. Votre réglage reste sur votre appareil. | Choose your listening speed. Your setting stays on your device. |
| clip B | lesson 1, at 1.25x: "Dieu nous a donné le Saint-Esprit dans la nouvelle alliance. Lorsque nous voulons grandir dans notre relation avec le Saint-Esprit, cela commence par une compétence : faire le calme et écouter." | |
| 7 | Cinquante-cinq leçons déjà narrées. Et le cours s'ouvre là où vous vous étiez arrêté. | Fifty-five lessons already narrated. And the course opens where you left off. |
| 9 | Le cours existe aussi en anglais, en afrikaans, en malgache, en néerlandais et en espagnol. Et bien d'autres langues sont en préparation. | The course also exists in English, Afrikaans, Malagasy, Dutch and Spanish. And many other languages are being prepared. |
| 10 | Approfondir votre relation avec le Saint-Esprit. Édition française. | Growing your relationship with the Holy Spirit. French Edition. |

Captions (with gloss): Édition française / Maintenant en *français.* · 56 *leçons.* /
Entendre la voix de Dieu / Les dons de l'Esprit / Marcher avec Lui chaque jour · Une
leçon *à la fois.* / Les Écritures, une compétence, environ 10 minutes. · Vérifiez ce
que vous avez *retenu.* / Quatre questions par leçon, chacune expliquée. · Maintenant,
*à écouter.* / Appuyez sur lecture. · Choisissez la *vitesse.* / De 0,8x à 2x. / Votre
réglage reste sur votre appareil. · 56 leçons. *55 narrées.* / Le cours s'ouvre là où
vous vous étiez arrêté. · Aussi en *cinq langues.* / English · Afrikaans · Malagasy · Nederlands
· Español · Outro chips: 56 leçons · 55 narrées · Quiz; €10 · Payez une fois, gardez à vie.;
no URL. (The amount is assumed: the owner set euro for French but gave no amount, 2026-12-03.)

### Spanish (narrator `em_alex`; clips `em_alex` then `em_santa`)

Replaces the Spanish ad of 2026-12-02. Voices are labelled by region, not sex
(`NARRATION_VOICE_REGION`): Latinoamérica, and España y Argentina.

| # | Voice-over | Gloss |
|---|---|---|
| 1 | Cultivando tu relación con el Espíritu Santo. Ahora, en español. | ... Now, in Spanish. |
| 2 | Cincuenta y seis lecciones para oír la voz de Dios, conocer los dones del Espíritu, y caminar con Él cada día. | as English |
| 3 | Una lección a la vez. Un pasaje de las Escrituras, una habilidad, unos diez minutos. | One lesson at a time. A Scripture passage, one skill, about ten minutes. |
| 11 (after 3) | Léelo a tu ritmo: las Escrituras, la enseñanza, y una práctica para probar. | Read it at your pace: the Scriptures, the teaching, and a practice to try. |
| 4 | Cada lección comprueba lo que aprendiste: cuatro preguntas, y una explicación para cada respuesta. | Every lesson checks what you learned: four questions, and an explanation for every answer. |
| 5 | Y las lecciones también se escuchan. Pulsa reproducir. | And the lessons can be heard too. Press play. |
| clip A | lesson 1, Latinoamérica: "Todo cristiano verdaderamente nacido de nuevo tiene una pregunta: ¿Cómo puedo crecer en mi caminar con Dios?" | |
| 6 | Elige la voz: Latinoamérica, o España y Argentina. Sigue desde el mismo punto. | Choose the voice ... It carries on from the same place. |
| clip B | lesson 1, España y Argentina: "En el nuevo pacto, Dios nos ha dado al Espíritu Santo. Cuando deseamos crecer en nuestra relación con el Espíritu Santo, todo comienza con una sola habilidad: quedarse en silencio y escuchar." | |
| 7 | Cincuenta y una lecciones ya narradas, en las dos voces. Y el curso se abre donde lo dejaste. | Fifty-one lessons already narrated, in both voices. And the course opens where you left off. |
| 9 | También en inglés, afrikáans, malgache y neerlandés. Y muchos más en camino. | Also in English, Afrikaans, Malagasy and Dutch. And many more on the way. |
| 10 | La primera lección es gratis. | The first lesson is free. |

Reading caption: Léelo a *tu ritmo.* / Las Escrituras, la enseñanza, la práctica. Languages: En
*cinco idiomas.* / Y muchos más *en camino.* No certificate caption or chip.

Captions: Edición en español / Ahora en *español.* · 56 *lecciones.* / Oír la voz de Dios
/ Los dones del Espíritu / Caminar con Él cada día · Una lección *a la vez.* / Las
Escrituras, una habilidad, unos 10 minutos. · Repasa lo *aprendido.* / Cuatro preguntas
por lección, cada una explicada. · Ahora, *para escuchar.* / Pulsa reproducir. · Elige la
*voz.* / Latinoamérica o España y Argentina / Sigue desde el mismo punto. / Cualquier
velocidad, de 0,8x a 2x. · 56 lecciones. *51 narradas.* / En las dos voces. El curso se
abre donde lo dejaste. · En *cinco idiomas.* · Outro: Primera lección gratis; 56 lecciones · 51
narradas · Cuestionarios; €10 · Paga una vez, tuyo para siempre.;
ywampotch.my-course.app (checked 2026-12-03: a Spanish browser gets Spanish chrome);
Añádelo a tu pantalla de inicio.

### Hindi (narrator `hm_omega`; clips `hm_omega` then `hf_alpha`)

| # | Voice-over | Gloss |
|---|---|---|
| 1 | पवित्र आत्मा के साथ अपना रिश्ता बढ़ाना। अब हिंदी में। | ... Now in Hindi. |
| 2 | छप्पन पाठ: परमेश्वर की आवाज़ सुनना, आत्मा के वरदानों को जानना, और हर दिन उनके साथ चलना। | Fifty-six lessons: hearing God's voice, knowing the gifts of the Spirit, and walking with Him every day. |
| 3 | एक समय में एक पाठ। वचन का एक अंश, एक अभ्यास, लगभग दस मिनट। | One lesson at a time. A passage of the Word, one practice, about ten minutes. |
| 11 (after 3) | अपनी गति से पढ़िए: वचन, शिक्षा, और आज़माने के लिए एक अभ्यास। | Read at your own pace: the Word, the teaching, and a practice to try. |
| 4 | हर पाठ जाँचता है कि आपने क्या सीखा: चार प्रश्न, और हर उत्तर की व्याख्या। | Every lesson checks what you learned: four questions, and an explanation of every answer. |
| 5 | और पाठ सुने भी जा सकते हैं। प्ले दबाइए। | And the lessons can be heard too. Press play. |
| clip A | lesson 1, Male: "हर एक सच्चे नये जन्म पाए हुए मसीही का एक सवाल होता है। मैं परमेश्वर के साथ चलने में कैसे आगे बढ़ूँ?" | |
| 6 | पुरुष या महिला आवाज़ चुनिए। सुनना वहीं से जारी रहता है। | Choose a male or female voice. Listening carries on from the same place. |
| clip B | lesson 1, Female: "परमेश्वर ने नयी वाचा में हमें पवित्र आत्मा दिया है। जब हम पवित्र आत्मा के साथ अपने रिश्ते को बढ़ाना चाहते हैं तो इसकी शुरुआत एक अभ्यास से होती है: शांत होना और सुनना।" | |
| 7 | सोलह पाठ अभी दोनों आवाज़ों में हैं। और कोर्स वहीं खुलता है जहाँ आपने छोड़ा था। | Sixteen lessons are in both voices now. And the course opens where you left off. |
| 9 | यह कोर्स अंग्रेज़ी, अफ़्रीकान्स, मालागासी, डच और स्पेनिश में भी है। और कई भाषाएँ जल्द आ रही हैं। | The course is also in English, Afrikaans, Malagasy, Dutch and Spanish. And many languages are coming soon. |
| 10 | पवित्र आत्मा के साथ अपना रिश्ता बढ़ाना। हिंदी संस्करण। | ... Hindi Edition. |

Captions: हिंदी संस्करण / अब *हिंदी में।* · *56* पाठ। / परमेश्वर की आवाज़ सुनना / आत्मा के
वरदान / हर दिन उनके साथ चलना · एक समय में *एक पाठ।* / वचन, एक अभ्यास, लगभग 10 मिनट। ·
जाँचें कि आपने क्या *सीखा।* / हर पाठ में चार प्रश्न, हर उत्तर समझाया गया। · अब, *सुनिए।* /
प्ले दबाएँ। · आवाज़ *चुनें।* / पुरुष या महिला / सुनना वहीं से जारी रहता है। / कोई भी गति,
0.8x से 2x तक। · 56 पाठ। *16 आवाज़ में।* / दोनों आवाज़ों में। कोर्स वहीं खुलता है जहाँ आपने
छोड़ा था। · पाँच
*भाषाओं में भी।* · Outro: हिंदी संस्करण; 56 पाठ · 16 ऑडियो पाठ · क्विज़; $10 · एक बार
भुगतान करें, हमेशा के लिए रखें।; no URL; इसे अपनी होम स्क्रीन पर जोड़ें।

The Hindi lesson 1 header really carries four pills (its practice pill is split in two,
"एक अभ्यास" and ": रोज़ाना सुनने का अभ्यास"); the phone shows all four as the page does.

### Dutch (reading cut; VO Edge `nl-NL-MaartenNeural`)

| # | Voice-over | Gloss |
|---|---|---|
| 1 | Groeien in je relatie met de Heilige Geest. Nu in het Nederlands. | ... Now in Dutch. |
| 2 | Zesenvijftig lessen om Gods stem te horen, de gaven van de Geest te leren kennen, en elke dag met Hem te wandelen. | as English |
| 3 | Eén les tegelijk. Een Bijbelgedeelte, één vaardigheid, ongeveer tien minuten. | One lesson at a time. A Bible passage, one skill, about ten minutes. |
| 11 (after 3) | Lees in je eigen tempo: de Bijbel, het onderwijs, en een oefening om te proberen. | Read at your own pace: the Bible, the teaching, and a practice to try. |
| 4 | Elke les toetst wat je hebt onthouden: vier vragen, en bij elk antwoord een uitleg. | Every lesson tests what you kept: four questions, and an explanation with every answer. |
| 7 | Alle zesenvijftig lessen. En de cursus opent waar je gebleven was. | All fifty-six lessons. And the course opens where you left off. |
| 9 | Ook in het Engels, Afrikaans, Malagassisch en Spaans. En er komen er nog veel meer. | Also in English, Afrikaans, Malagasy and Spanish. And many more are coming. |
| 10 | De eerste les is gratis. | The first lesson is free. |

Captions: Nederlandse editie / Nu in het *Nederlands.* · 56 *lessen.* / Gods stem horen /
De gaven van de Geest / Elke dag met Hem wandelen · Eén les *tegelijk.* / Een
Bijbelgedeelte, één vaardigheid, ongeveer 10 minuten. · Toets wat je *onthoudt.* / Vier
vragen per les, elk antwoord uitgelegd. · Alle *56 lessen.* / De cursus opent waar je
gebleven was. · In *vijf talen.* · Outro: Eerste les gratis; 56 lessen · Quizzen; €10 ·
Eenmalig betalen, voor altijd van jou.; ywampotch.my-course.app; Zet de cursus op
je beginscherm.

### Afrikaans (narrated cut since 2026-12-03; VO and both clips Edge `af-ZA-WillemNeural`)

| # | Voice-over | Gloss |
|---|---|---|
| 1 | Groei in jou verhouding met die Heilige Gees. Nou in Afrikaans. | ... Now in Afrikaans. |
| 2 | Ses-en-vyftig lesse om God se stem te hoor, die gawes van die Gees te leer ken, en elke dag saam met Hom te wandel. | as English |
| 3 | Een les op 'n slag. 'n Skrifgedeelte, een vaardigheid, omtrent tien minute. | One lesson at a time. A Scripture passage, one skill, about ten minutes. |
| 11 (after 3) | Lees teen jou eie pas: die Skrif, die onderrig, en 'n oefening om te probeer. | Read at your own pace: the Scripture, the teaching, and a practice to try. |
| 4 | Elke les toets wat jy onthou het: vier vrae, en 'n verduideliking by elke antwoord. | Every lesson tests what you kept: four questions, and an explanation with every answer. |
| 5 | En nou kan jy elke les ook hoor. Druk net speel. | And now you can hear every lesson too. Just press play. |
| clip A | lesson 1, Willem, 5.7 to 11.3 s of the prod recording | |
| 6 | Kies jou eie luisterspoed. Jou keuse bly op jou toestel. | Choose your own listening speed. Your choice stays on your device. |
| clip B | lesson 1, Willem, 12.05 to 21.9 s, played at 1.25x | |
| 7 | Al ses-en-vyftig lesse is voorgelees. En die kursus maak oop waar jy opgehou het. | All fifty-six lessons are read aloud. And the course opens where you stopped. |
| 9 | Ook in Engels, Malgassies, Nederlands en Spaans. En baie meer is op pad. | Also in English, Malagasy, Dutch and Spanish. And many more are on the way. |
| 10 | Die eerste les is gratis. | The first lesson is free. |

Captions: Afrikaanse uitgawe / Nou in *Afrikaans.* · 56 *lesse.* / Hoor God se stem / Die
gawes van die Gees / Wandel elke dag saam met Hom · Een les *op 'n slag.* / Die Skrif, een
vaardigheid, omtrent 10 minute. · Toets wat jy *onthou.* / Vier vrae in elke les, elke
antwoord verduidelik. · 56 lesse. *Almal voorgelees.* / Die kursus maak oop waar jy opgehou het. · Nou ook *om te luister.* /
Druk speel. · Kies jou *spoed.* / Van 0,8x tot 2x / Jou keuse bly op jou toestel. · In *vyf tale.* · Outro: Eerste
les gratis; 56 lesse · Voorgelees · Vasvrae; R100 · Betaal een keer, hou dit vir altyd.;
ywampotch.my-course.app; Voeg dit by jou tuisskerm.

### Malagasy (captions only, no VO)

Captions with gloss: Fanontana malagasy (Malagasy Edition) / Amin'ny teny *malagasy.* (In
Malagasy.) · Lesona *56.* / Mandre ny feon'Andriamanitra (Hearing God's voice) / Ny
fanomezam-pahasoavan'ny Fanahy (The gifts of the Spirit) / Miara-mandeha Aminy isan'andro
(Walking with Him every day) · Lesona *fohy.* (Short lessons.) / Soratra Masina, fahaizana
iray, 10 minitra eo ho eo. (Scripture, one skill, about 10 minutes.) · Hamarino izay
*azonao.* (Check what you understood.) / Fanontaniana efatra isaky ny lesona, misy
fanazavana avokoa. (Four questions in each lesson, all explained.) · Lesona *56.* /
Misokatra eo amin'izay nijanonanao ny fampianarana. (The course opens where you stopped.)
· Amin'ny *teny dimy.* (In
five languages.) / Ary maro hafa *ho avy.* (And many more to come.) · Reading: Vakio
*moramora.* (Read it slowly.) / Soratra Masina, fampianarana, fanazarana. (Scripture,
teaching, practice.) · The Taratasy fanamarinana caption and chip are gone with the
certificate scene. · Outro: Maimaim-poana ny lesona voalohany (The first lesson is free);
Lesona 56 · Fanontaniana; R100 · Mandoa indray mandeha, anao
mandrakizay. (Pay once, yours forever.); ywampotch.my-course.app; Ampio eo amin'ny efijery
fandraisanao. (Add it to your home screen.)

The Malagasy course title is 56 characters, too long for one line at the standard 80px,
so the build shrinks any title over 48 characters to fit (60px here).

### Urdu (narrated cut, added 2026-12-14; VO Edge `ur-PK-AsadNeural`; clips `ur-PK-AsadNeural` then `ur-PK-UzmaNeural`)

Built 2026-12-14 at the owner's request ("translate the marketing video in urdu with these
voices"), rebuilt the same day once all 56 lessons were narrated: 89.4 s, -17.5 dB mean, at `brag-output/prophetic-school-standard/ur/brag.mp4`.
Right to left: `cfg.cjs` gives `dir: 'rtl'`, so the page is `dir="rtl"`, letter spacing is
off (it breaks Arabic joining), the italic accent is upright, and scene 2 is mirrored
(phone on the left, captions on the right; otherwise the zoomed phone covers the
right-aligned captions). The face is the app's own Noto Naskh Arabic (`--font-noto-naskh`).
`build.cjs` also splits sentences at the Urdu full stop and question mark (۔ ؟).

The Urdu Edition is **not published** (no `publishedEditions` row on prod, no price,
checked 2026-12-14), so the ad has no price, no "First lesson free" and no URL, as French
and Hindi had, and must not be posted before the Edition is published. Hindi was published
by 2026-12-14, so the languages scene lists six. Clips: Asad 6.05 to 13.89 s, Uzma 14.53 to
25.03 s of lesson 1, cut at `silencedetect` pauses.

**The phone shows "یوحنا 13:16" (twice) where the English has John 16:13.** The Urdu
Edition's references are mostly reversed (see `.plan/maps/course-narration/map.md`). The
ad shows the lesson as it is; fix the Edition and rebuild.

| # | Voice-over | Gloss |
|---|---|---|
| 1 | روح القدس کے ساتھ اپنے تعلق کو بڑھانا۔ اب اردو میں۔ | ... Now in Urdu. |
| 2 | چھپن اسباق: خدا کی آواز سننا، روح کی نعمتوں کو جاننا، اور ہر روز اُس کے ساتھ چلنا۔ | Fifty-six lessons: hearing God's voice, knowing the gifts of the Spirit, and walking with Him every day. |
| 3 | ایک وقت میں ایک سبق۔ کلامِ مقدس کا ایک حصہ، ایک مشق، تقریباً دس منٹ۔ | One lesson at a time. A passage of Scripture, one practice, about ten minutes. |
| 11 (after 3) | اپنی رفتار سے پڑھیے: کلامِ مقدس، تعلیم، اور آزمانے کے لیے ایک مشق۔ | Read at your own pace: the Scripture, the teaching, and a practice to try. |
| 4 | ہر سبق جانچتا ہے کہ آپ نے کیا سیکھا: چار سوال، اور ہر جواب کی وضاحت۔ | Every lesson checks what you learned: four questions, and an explanation of every answer. |
| 5 | اور اسباق سنے بھی جا سکتے ہیں۔ پلے دبائیے۔ | And the lessons can be heard too. Press play. |
| 6 | مرد یا خاتون کی آواز چنیے۔ سننا وہیں سے جاری رہتا ہے۔ | Choose a male or female voice. Listening carries on from the same place. |
| 7 | تمام چھپن اسباق دونوں آوازوں میں۔ اور کورس وہیں کھلتا ہے جہاں آپ نے چھوڑا تھا۔ | All fifty-six lessons in both voices. And the course opens where you left off. |
| 9 | یہ کورس انگریزی، افریکانز، ملاگاسی، ڈچ، ہسپانوی اور ہندی میں بھی ہے۔ اور کئی زبانیں جلد آ رہی ہیں۔ | The course is also in English, Afrikaans, Malagasy, Dutch, Spanish and Hindi. And many languages are coming soon. |
| 10 | روح القدس کے ساتھ اپنے تعلق کو بڑھانا۔ اردو ایڈیشن۔ | ... Urdu Edition. |

Captions are in `cfg.cjs` (`ur`). Not checked by an Urdu speaker yet (2026-12-14).

## Per-language facts (prod, 2026-12-03)

| | Title | Lessons / narrated | Published | Price on prod | Cut | Price in the ad | URL in the ad |
|---|---|---|---|---|---|---|---|
| English | Growing your relationship with the Holy Spirit | 56 / 56, two voices | yes | R100, USD 12, EUR 10 | narrated | R100 | yes |
| French | Approfondir votre relation avec le Saint-Esprit | 56 / 55 rendered, one voice, **not uploaded** | **no** | **none** | narrated | EUR 10 (amount assumed) | no |
| Spanish | Cultivando tu relación con el Espíritu Santo | 56 / 51, two voices (102 recordings on prod) | yes | R200, EUR 10 | narrated | EUR 10 | yes |
| Hindi | पवित्र आत्मा के साथ अपना रिश्ता बढ़ाना | 56 / 16, two voices (32 recordings on prod) | **no** | **none** | narrated | USD 10 | no |
| Dutch | Groeien in je relatie met de Heilige Geest | 56 / none | yes | R100, USD 10, EUR 10 | reading | EUR 10 | yes |
| Afrikaans | Groei in jou verhouding met die Heilige Gees | 56 / 56, one voice (Edge Willem) | yes | R100 | narrated | R100 | yes |
| Malagasy | Ny fampitomboana ny fifandraisanao amin'ny Fanahy Masina | 56 / none (26 lessons edited by a person) | yes | R100 | captions only | R100 | yes |

Published is prod `publishedEditions` (fi is unpublished and has no ad). Prod prices are
`market.editionPricing`; the ad price is `priceRule` in `cfg.cjs`. Recordings are prod `lessonAudio` rows for the topic.

## On YouTube (2026-12-04)

The owner uploaded all seven ads to the existing YWAM Potch channel (ywampotch@gmail.com)
and sent these links on 2026-12-04. The plan was Public for en, es, nl, af and mg and
Unlisted for fr and hi, because those two Editions are unpublished. The visibility was
not checked on YouTube itself. Each link is also the Edition's Ad link on the Manage
route's Translators tab (`editionLinks.adUrl`).

| | YouTube | Planned visibility |
|---|---|---|
| English | https://youtu.be/u6Xu-5lD5Vo | Public |
| Spanish | https://youtu.be/-T2It9W8USs | Public |
| Dutch | https://youtu.be/EC9ODu-aVlA | Public |
| Afrikaans | https://youtu.be/mNok_DQRYiA | Public |
| Malagasy | https://youtu.be/SzofeAHoghk | Public |
| French | https://youtu.be/FN4vOK4mYRs | Unlisted |
| Hindi | https://youtu.be/15BB1BJE62I | Unlisted |

On 2026-12-04 the channel could not put links in video descriptions, so a viewer gets the
course URL from the ad itself (none for fr and hi).

## Honesty rules

- Every number on screen is read from prod or the code by the build, which refuses to
  build when it changes (lesson counts, narrated counts, the course title, the price
  line against `editionPricing`, labels from `messages/*.json`, every phone sentence
  checked against the published lesson). Lesson 1's words are read straight from the
  published lesson unless `cfg.cjs` spells them out.
- Clip boundaries are found at the recording's own pauses (`silencedetect`) and checked
  against the narration text; the second clip starts at the sentence after the one the
  first ends on.
- Each ad shows one price in one currency, the owner's rule of 2026-12-03 (`priceRule`
  in `cfg.cjs`): rand for English, Afrikaans and Malagasy, euro for Dutch, Spanish and
  French, US dollars for Hindi. Where prod charges that currency the build checks the
  amount against `editionPricing` and stops if it drifts. French (EUR 10, amount assumed)
  and Hindi (USD 10, "for now") have no prod price, so the build warns instead.
- "First lesson free" and the URL appear only for a published Edition.
- The French and Hindi ads must not be posted before their Editions are published, and
  French not before its recordings are uploaded. Whether to price them is the owner's
  call; the owner priced them for the ad on 2026-12-03.
- A native speaker checks the captions and VO before an ad is posted. Every line outside
  English was written for this ad and has not been checked by a speaker yet (2026-12-03).
- The certificate shows "Your name" in the name slot and the 🎓 glyph in the medallion,
  which is what the 8 certificates already issued carry (`publicCertificate` on prod).
  The course now has an uploaded emblem image, which a new certificate would show
  instead; it is not reachable without signing in, so the ad keeps the glyph.
- The lesson page in the phone is lesson 1's real opening, then grey lines standing in
  for the rest of the lesson, then its real first quiz. It is not a capture.

## Rebuild

1. From the repo root, refresh the facts: `pnpm tsx brag-output/prophetic-school-standard/work/fetch-edition.ts <lang>`.
2. Write the VO lines to `work/<lang>/vo-text/vo<n>.txt`, one line per file (VO5 and VO6 only for the narrated cut, none for captions only).
3. Render them: Kokoro `read_aloud_kokoro.py <dir> --out work/<lang>/vo --voice <narrator> --lang <code>` (French takes `fr-fr`), or Edge `read_aloud.py <dir> --out work/<lang>/vo --voice <voice>`.
4. From `work/`: `bash render.sh <lang>`. It measures the VO and clips, lays out `<lang>/timing.json`, builds the page, makes the music, renders the frames and writes `brag-output/prophetic-school-standard/<lang>/brag.mp4` and `brag.jpg`.
