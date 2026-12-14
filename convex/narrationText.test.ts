import { describe, expect, it } from "vitest";
import { narrationFromHtml, speakable } from "./narrationText";

// A lesson body shaped like a real one: the authored `<head>` with its stylesheet,
// prose, and an MCQ quiz card matching the authoring contract (see
// `convex/quizShuffle.test.ts` for the same block).
const lesson = `<!doctype html>
<html><head><title>Hearing God</title>
<style>body { font-family: serif; } .quiz { background: #eee; }</style>
</head>
<body>
<h1>Hearing God</h1>
<p>Prophecy begins with <strong>listening</strong>, not speaking.</p>
<div class="quiz" data-correct="b" data-ok="yes" data-no="no">
  <div class="q">1. What comes first?</div>
  <div class="opts">
    <button class="opt" data-k="a">Speaking</button>
    <button class="opt" data-k="b">Listening</button>
  </div>
  <div class="fb"></div>
</div>
<p>Practise this daily.</p>
<script>console.log("bridge")</script>
</body></html>`;

describe("narrationFromHtml", () => {
  it("keeps the prose and the headings, in order", () => {
    expect(narrationFromHtml(lesson)).toBe(
      ["Hearing God", "Prophecy begins with listening, not speaking.", "Practise this daily."].join("\n"),
    );
  });

  it("does not say the lesson's name twice", () => {
    // The document `<title>` repeats the `<h1>`. Narrated, every lesson opened
    // with its own name said two times over (heard 2026-11-24).
    expect(narrationFromHtml(lesson).match(/Hearing God/g)).toHaveLength(1);
  });

  it("decodes typographic entities instead of spelling them out", () => {
    // prophetic-school carries a literal `&ndash;` in eight places, which a
    // narrator read as "and n dash". Codepoints, so this file stays plain ASCII.
    const ch = (cp: number) => String.fromCharCode(cp);
    expect(narrationFromHtml("<p>pp. 23&ndash;24 &mdash; wait&hellip;</p>")).toBe(
      `pp. 23${ch(0x2013)}24 ${ch(0x2014)} wait${ch(0x2026)}`,
    );
    expect(narrationFromHtml("<p>&lsquo;a&rsquo; &ldquo;b&rdquo;</p>")).toBe(
      `${ch(0x2018)}a${ch(0x2019)} ${ch(0x201c)}b${ch(0x201d)}`,
    );
  });

  it("drops the whole quiz card, not just its opening div", () => {
    const out = narrationFromHtml(lesson);
    // The trap: a lazy regex stops at the first `</div>` and leaves the options
    // and feedback behind, so the narrator reads the answers aloud.
    expect(out).not.toContain("What comes first");
    expect(out).not.toContain("Speaking");
    expect(out).not.toContain("Listening,"); // the option, not the word in the prose
  });

  it("never speaks script or style contents", () => {
    const out = narrationFromHtml(lesson);
    expect(out).not.toContain("font-family");
    expect(out).not.toContain("console.log");
  });

  it("decodes the entities that reach plain prose", () => {
    expect(narrationFromHtml("<p>Law &amp; Prophets &nbsp;&quot;listen&quot;</p>")).toBe('Law & Prophets "listen"');
  });

  it("does not split a sentence on inline markup", () => {
    expect(narrationFromHtml("<p>He <em>said</em> it <a href='#'>plainly</a>.</p>")).toBe("He said it plainly.");
  });

  it("breaks paragraphs so the voice pauses where the page does", () => {
    expect(narrationFromHtml("<h2>One</h2><p>Two</p><li>Three</li>")).toBe("One\nTwo\nThree");
  });

  it("drops a quiz card even when its class carries other tokens", () => {
    expect(narrationFromHtml(`<p>Keep</p><div class="card quiz fill" data-answer="x"><p>Drop</p></div>`)).toBe("Keep");
  });

  it("drops the tail rather than half a card when markup is unbalanced", () => {
    expect(narrationFromHtml(`<p>Keep</p><div class="quiz"><p>Drop</p>`)).toBe("Keep");
  });

  it("is empty, not a crash, for an empty body", () => {
    expect(narrationFromHtml("")).toBe("");
  });
});

// ---- speakable: spelling the script the way it is said ---------------------

describe("speakable", () => {
  // Built from codepoints so the test file itself carries none of the marks.
  const EN = String.fromCharCode(0x2013);
  const DOT = String.fromCharCode(0x00b7);
  const ARROW = String.fromCharCode(0x2192);
  const SECTION = String.fromCharCode(0x00a7);
  const NB_HYPHEN = String.fromCharCode(0x2011);

  it("reads chapter and verse as chapter and verse", () => {
    // Left alone, the model says "sixteen thirteen".
    expect(speakable("John 16:13")).toBe("John 16, verse 13");
  });

  it("reads a verse range, hyphen or en dash", () => {
    expect(speakable("John 3:1-21")).toBe("John 3, verses 1 to 21");
    expect(speakable(`1 John 4:1${EN}2`)).toBe("1 John 4, verses 1 to 2");
  });

  it("reads any other en dash number range as 'to'", () => {
    expect(speakable(`Lessons 30${EN}33`)).toBe("Lessons 30 to 33");
  });

  it("leaves a hyphen between numbers that is not a verse range", () => {
    // Only the en dash is unambiguous outside a reference: a phone number and
    // "2-3 minutes" both use a hyphen.
    expect(speakable("call 555-0100")).toBe("call 555-0100");
  });

  it("says page and pages", () => {
    expect(speakable(`(pp. 23${EN}24)`)).toBe("(pages 23 to 24)");
    expect(speakable("(p. 23)")).toBe("(page 23)");
    // Not every "p." is a page.
    expect(speakable("Add 3 tsp. of salt")).toBe("Add 3 tsp. of salt");
  });

  it("says the authored shorthand in words", () => {
    expect(speakable("~10 min")).toBe("about 10 minutes");
    expect(speakable("see L15")).toBe("see Lesson 15");
    expect(speakable("faith vs fear, faith vs. fear")).toBe("faith versus fear, faith versus fear");
    expect(speakable(`${SECTION} 4`)).toBe("section 4");
    expect(speakable(`well${NB_HYPHEN}known`)).toBe("well-known");
  });

  it("says the marks the model would otherwise name", () => {
    expect(speakable("give yourself ~60 to 90 seconds")).toBe("give yourself about 60 to 90 seconds");
    expect(speakable('the recipient "judge[s] the word"')).toBe('the recipient "judges the word"');
    expect(speakable("how I hear: ___")).toBe("how I hear: blank");
    expect(speakable("Authority = Accountability + Responsibility")).toBe(
      "Authority equals Accountability plus Responsibility",
    );
    expect(speakable("your Holy Spirit / prophetic-school course")).toBe("your Holy Spirit, prophetic-school course");
    expect(speakable("learning and/or teaching, Lesson 7/Lesson 1")).toBe(
      "learning and or teaching, Lesson 7 or Lesson 1",
    );
  });

  it("reads a pair of lesson or section references as one range", () => {
    // All from the pulled course: the generic range rule needs a digit on both
    // sides of the dash, so these kept their dash or slash until 2026-11-24.
    expect(speakable(`(L16${EN}L19)`)).toBe("(Lessons 16 to 19)");
    expect(speakable(`L30${EN}33`)).toBe("Lessons 30 to 33");
    expect(speakable("L6/18 (a building-up word)")).toBe("Lesson 6 or 18 (a building-up word)");
    expect(speakable("L7/L1")).toBe("Lesson 7 or 1");
    expect(speakable(`${SECTION}3${EN}${SECTION}4 and ${SECTION} 1${EN}6`)).toBe("sections 3 to 4 and sections 1 to 6");
  });

  it("leaves no en dash for the model to drop", () => {
    expect(speakable(`the Samuel${EN}Saul passage`)).toBe("the Samuel-Saul passage");
  });

  it("starts a new sentence when an arrow follows a question", () => {
    expect(speakable(`Which channel? ${ARROW} L3`)).toBe("Which channel? Then Lesson 3");
    expect(speakable(`Self at centre? ${ARROW} soul`)).toBe("Self at centre? Then soul");
  });

  it("does not expand a word that merely contains the shorthand", () => {
    expect(speakable("canvas, LED, XL15")).toBe("canvas, LED, XL15");
  });

  it("turns a middle dot into a pause and an arrow into 'then'", () => {
    // Both are dropped silently by the model, which runs the phrases together.
    expect(speakable(`Lesson 1 ${DOT} Hearing God`)).toBe("Lesson 1. Hearing God");
    expect(speakable(`Listen ${ARROW} test ${ARROW} act`)).toBe("Listen, then test, then act");
  });

  it("does not double a full stop when the separator follows a finished sentence", () => {
    // Fifty lessons end their source note with a sentence, then a middle dot.
    expect(speakable(`"Ways God can speak". ${DOT} Lesson 1`)).toBe('"Ways God can speak". Lesson 1');
    expect(speakable(`(p. 23). ${DOT} Lesson 4`)).toBe("(page 23). Lesson 4");
    expect(speakable(`Is it Him? ${DOT} Lesson 2`)).toBe("Is it Him? Lesson 2");
  });

  it("leaves a real ellipsis alone", () => {
    expect(speakable("Wait... and listen.")).toBe("Wait... and listen.");
  });

  it("drops a separator stranded at either end of a line", () => {
    expect(speakable(`${DOT} Scripture\nJohn 16:13 ${DOT}`)).toBe("Scripture\nJohn 16, verse 13.");
  });

  it("keeps one paragraph per line and drops a line that was only a separator", () => {
    // The trap this pins: `\s*` around the separator also matched the line
    // break, so "One / (dot) / Two" came out as the single paragraph "One. Two".
    expect(speakable(`One\n${DOT}\nTwo`)).toBe("One\nTwo");
    expect(speakable(`One ${DOT}\nTwo`)).toBe("One.\nTwo");
  });

  it("reads an arrow on a line of its own as the start of the next step", () => {
    // A flow diagram: three boxes with a connector element between each.
    expect(speakable(`1. Honours Jesus?\n${ARROW}\n2. Fits Scripture?`)).toBe(
      "1. Honours Jesus?\nThen 2. Fits Scripture?",
    );
  });
});

// growing-unto-glory, 2026-11-25: its section headings carry no space between the
// number span and the words, so stripping the tags read "1Glory as inheritance".
describe("narrationFromHtml section numbers", () => {
  it("keeps a section number apart from a heading written without a space", () => {
    expect(narrationFromHtml('<h2><span class="num">1</span>Glory as inheritance</h2>')).toBe(
      "1 Glory as inheritance",
    );
  });

  it("leaves a heading that already had the space exactly as it was", () => {
    expect(narrationFromHtml('<h2><span class="num">1</span> You were made to hear</h2>')).toBe(
      "1 You were made to hear",
    );
  });
});

describe("speakable book abbreviations", () => {
  it("names Revelation, Psalm and Joshua when abbreviated before a chapter", () => {
    expect(speakable("Rev 2:7, Ps 110:1 and Josh 6:1")).toBe(
      "Revelation 2, verse 7, Psalm 110, verse 1 and Joshua 6, verse 1",
    );
  });

  it("leaves the words rev, ps and josh alone when no chapter follows", () => {
    expect(speakable("Rev up. PS. Josh said")).toBe("Rev up. PS. Josh said");
  });
});

describe("speakable in Hindi", () => {
  it("says chapter and verse, ranges, pages, dots and arrows in Hindi", () => {
    const dash = String.fromCharCode(0x2013);
    expect(speakable(`यूहन्ना 5:19 · पृ. 23${dash}24`, "hi")).toBe("यूहन्ना 5, पद 19। पृष्ठ 23 से 24");
    expect(speakable("1 कुरिन्थियों 14:1-3", "hi")).toBe("1 कुरिन्थियों 14, पद 1 से 3");
    expect(speakable("Holy Spirit Course · p. 23", "hi")).toBe("Holy Spirit Course। पृष्ठ 23");
    expect(speakable("सुनो → लिखो", "hi")).toBe("सुनो, फिर लिखो");
    expect(speakable("~10 min", "hi")).toBe("लगभग 10 मिनट");
    expect(speakable("पाठ समाप्त। · अगला", "hi")).toBe("पाठ समाप्त। अगला");
  });

  it("leaves English on the English rules", () => {
    expect(speakable("John 5:19", "en")).toBe(speakable("John 5:19"));
    expect(speakable("John 5:19")).toBe("John 5, verse 19");
  });
});

describe("speakable in Spanish", () => {
  // Every case is a pattern counted in the edited prophetic-school Spanish
  // Edition on 2026-12-01.
  const EN = String.fromCharCode(0x2013);
  const DOT = String.fromCharCode(0x00b7);
  const ARROW = String.fromCharCode(0x2192);
  const SECTION = String.fromCharCode(0x00a7);

  it("says chapter and verse in Spanish", () => {
    expect(speakable("Juan 16:13", "es")).toBe("Juan 16, versículo 13");
    expect(speakable(`1 Juan 4:1${EN}3`, "es")).toBe("1 Juan 4, versículos 1 al 3");
  });

  it("says lessons, pages, chapters and sections in Spanish", () => {
    expect(speakable(`(L16${EN}L18)`, "es")).toBe("(Lecciones 16 a 18)");
    expect(speakable("la Lección 35/36 y L6/18", "es")).toBe("la Lección 35 o 36 y Lección 6 o 18");
    expect(speakable("(ver L20)", "es")).toBe("(ver Lección 20)");
    expect(speakable("Espíritu Santo, pág. 23", "es")).toBe("Espíritu Santo, página 23");
    expect(speakable(`(págs. 20${EN}25) y (págs. 84-85)`, "es")).toBe("(páginas 20 a 25) y (páginas 84 a 85)");
    expect(speakable(`(pp. 23${EN}24), p. 32`, "es")).toBe("(páginas 23 a 24), página 32");
    expect(speakable("Ministerio Profético, cap. 8", "es")).toBe("Ministerio Profético, capítulo 8");
    expect(speakable(`(${SECTION} 4)`, "es")).toBe("(sección 4)");
  });

  it("says approximations, blanks, sums and slashes in Spanish", () => {
    expect(speakable("activo~9 min", "es")).toBe("activo aproximadamente 9 minutos");
    expect(speakable("Date ~60 a 90 segundos", "es")).toBe("Date aproximadamente 60 a 90 segundos");
    expect(speakable('"___, a las ___."', "es")).toBe('"espacio en blanco, a las espacio en blanco."');
    expect(speakable("Autoridad = Responsabilidad + Accesibilidad", "es")).toBe(
      "Autoridad igual a Responsabilidad más Accesibilidad",
    );
    expect(speakable("aprendizaje y/o enseñanza, conocimiento/ciencia", "es")).toBe(
      "aprendizaje y o enseñanza, conocimiento o ciencia",
    );
    expect(speakable("intelecto vs. espíritu", "es")).toBe("intelecto versus espíritu");
  });

  it("drops Markdown emphasis marks and editorial brackets", () => {
    expect(speakable("el paso es **analizar la grabación** de *Él*", "es")).toBe("el paso es analizar la grabación de Él");
    expect(speakable("por medio del Espíritu [Santo], [el poder]", "es")).toBe("por medio del Espíritu Santo, el poder");
  });

  it("turns dots and arrows into Spanish pauses", () => {
    expect(speakable(`Lección 1 ${DOT} Escuchar`, "es")).toBe("Lección 1. Escuchar");
    expect(speakable(`Escucha ${ARROW} prueba ${ARROW} actúa`, "es")).toBe("Escucha, luego prueba, luego actúa");
  });

  it("never puts an English word into a Spanish script", () => {
    const out = speakable(`Juan 3:16 ${DOT} L5 ${DOT} p. 2 ${DOT} ~10 min ${DOT} a/b ${DOT} ___`, "es");
    expect(out).not.toMatch(/\b(verse|Lesson|page|about|minutes|or|blank|section)\b/);
  });
});

describe("speakable in French", () => {
  // Every case is a pattern counted in the edited prophetic-school French
  // Edition on 2026-12-02.
  const EN = String.fromCharCode(0x2013);
  const DOT = String.fromCharCode(0x00b7);
  const ARROW = String.fromCharCode(0x2192);
  const SECTION = String.fromCharCode(0x00a7);

  it("says chapter and verse in French", () => {
    expect(speakable("Jean 16:13", "fr")).toBe("Jean 16, verset 13");
    expect(speakable(`Joël 2:28${EN}30`, "fr")).toBe("Joël 2, versets 28 à 30");
  });

  it("says lessons, pages, chapters and sections in French", () => {
    expect(speakable(`(L16${EN}L18) et (Leçons 1-4)`, "fr")).toBe("(Leçons 16 à 18) et (Leçons 1 à 4)");
    expect(speakable("la Leçon 35/36 et L6/18", "fr")).toBe("la Leçon 35 ou 36 et Leçon 6 ou 18");
    expect(speakable("(voir L20)", "fr")).toBe("(voir Leçon 20)");
    expect(speakable("Saint-Esprit, p. 47", "fr")).toBe("Saint-Esprit, page 47");
    expect(speakable(`(pp. 13${EN}17) et (pages 42-43)`, "fr")).toBe("(pages 13 à 17) et (pages 42 à 43)");
    expect(speakable("Ministère prophétique, ch. 8", "fr")).toBe("Ministère prophétique, chapitre 8");
    expect(speakable(`(${SECTION} 4)`, "fr")).toBe("(section 4)");
  });

  it("says approximations, blanks, sums, ampersands and slashes in French", () => {
    expect(speakable("tenir un journal ~10 min", "fr")).toBe("tenir un journal environ 10 minutes");
    expect(speakable("Prenez ~60 secondes", "fr")).toBe("Prenez environ 60 secondes");
    expect(speakable("« ___, à ___ »", "fr")).toBe("« blanc, à blanc »");
    expect(speakable("Autorité = Redevabilité + Responsabilité", "fr")).toBe(
      "Autorité égale Redevabilité plus Responsabilité",
    );
    expect(speakable("Ismaël & Isaac, et/ou, Negative and/or Judgmental, charnel/psychique", "fr")).toBe(
      "Ismaël et Isaac, et ou, Negative and or Judgmental, charnel ou psychique",
    );
    expect(speakable("prédiction vs. proclamation", "fr")).toBe("prédiction versus proclamation");
  });

  it("drops Markdown emphasis marks and editorial brackets", () => {
    expect(speakable("**analyser** au large [fait de la place]", "fr")).toBe("analyser au large fait de la place");
  });

  it("turns dots and arrows into French pauses", () => {
    expect(speakable(`Leçon 1 ${DOT} Écouter`, "fr")).toBe("Leçon 1. Écouter");
    expect(speakable(`écouter ${ARROW} tester ${ARROW} agir`, "fr")).toBe("écouter, puis tester, puis agir");
    expect(speakable(`Quel canal ? ${ARROW} L3`, "fr")).toBe("Quel canal ? Puis Leçon 3");
  });

  it("never puts an English word into a French script", () => {
    const out = speakable(`Jean 3:16 ${DOT} L5 ${DOT} p. 2 ${DOT} ~10 min ${DOT} a/b ${DOT} ___ ${ARROW} x`, "fr");
    expect(out).not.toMatch(/\b(verse|Lesson|page 2 to|about|minutes? to|or|blank|then|Then)\b/);
  });
});

describe("speakable in Afrikaans", () => {
  // Every case is a pattern counted in the edited prophetic-school Afrikaans
  // Edition on 2026-12-03. Edge's af-ZA-WillemNeural reads "16:13" as "16 13",
  // silently drops the section sign, "&", "=", "+", "~" and the arrow, says "L 7",
  // spells "hfst" and "ens" letter by letter, and returns no audio for "______".
  const EN = String.fromCharCode(0x2013);
  const DOT = String.fromCharCode(0x00b7);
  const ARROW = String.fromCharCode(0x2192);
  const SECTION = String.fromCharCode(0x00a7);

  it("says chapter and verse in Afrikaans, and the abbreviated book names in full", () => {
    expect(speakable("Johannes 16:13", "af")).toBe("Johannes 16, vers 13");
    expect(speakable(`Markus 16:15${EN}20 en Johannes 3:1-21`, "af")).toBe(
      "Markus 16, verse 15 tot 20 en Johannes 3, verse 1 tot 21",
    );
    expect(speakable("(1 Kor 14:13, Hand. 2:13, Rom 8)", "af")).toBe(
      "(1 Korintiërs 14, vers 13, Handelinge 2, vers 13, Romeine 8)",
    );
  });

  it("says lessons, pages, chapters and sections in Afrikaans", () => {
    expect(speakable(`(L5${EN}13) en (L30${EN}L33) en Lesse 1${EN}4`, "af")).toBe(
      "(Lesse 5 tot 13) en (Lesse 30 tot 33) en Lesse 1 tot 4",
    );
    expect(speakable("(L7/L1) en Les 35/36 en (L7)", "af")).toBe("(Les 7 of 1) en Les 35 of 36 en (Les 7)");
    expect(speakable(`(bl. 22), ble. 41${EN}42, bl. 45${EN}49, p. 70, pp. 91${EN}93`, "af")).toBe(
      "(bladsy 22), bladsye 41 tot 42, bladsye 45 tot 49, bladsy 70, bladsye 91 tot 93",
    );
    expect(speakable("Prophetic Ministry, hfst. 8", "af")).toBe("Prophetic Ministry, hoofstuk 8");
    expect(speakable(`(sien ${SECTION}3) en ${SECTION}1${EN}${SECTION}6`, "af")).toBe("(sien afdeling 3) en afdelings 1 tot 6");
  });

  it("says approximations, blanks, sums, ampersands, slashes and abbreviations in Afrikaans", () => {
    expect(speakable("'n daaglikse luisterpraktyk ~10 min", "af")).toBe("'n daaglikse luisterpraktyk ongeveer 10 minute");
    expect(speakable(`Gee jouself ~60${EN}90 sekondes`, "af")).toBe("Gee jouself ongeveer 60 tot 90 sekondes");
    expect(speakable("\"______\" en ___", "af")).toBe("\"leë spasie\" en leë spasie");
    expect(speakable("Gesag = Toerekenbaarheid + Verantwoordelikheid", "af")).toBe(
      "Gesag is gelyk aan Toerekenbaarheid plus Verantwoordelikheid",
    );
    expect(speakable("ontvang & toets, Negative and/or Judgmental, L5 grens, Siba/Berseba, Gees / profetiese", "af")).toBe(
      "ontvang en toets, Negative and or Judgmental, Les 5 grens, Siba of Berseba, Gees, profetiese",
    );
    expect(speakable("logos vs. rhema, geloof ens. as (vgl. Hand. 2:13)", "af")).toBe(
      "logos teenoor rhema, geloof ensovoorts as (vergelyk Handelinge 2, vers 13)",
    );
  });

  it("drops Markdown emphasis marks and editorial brackets", () => {
    expect(speakable("vra *hoe* om judge[s] en \"lei [Hy] jou\"", "af")).toBe("vra hoe om judges en \"lei Hy jou\"");
  });

  it("turns dots and arrows into Afrikaans pauses", () => {
    expect(speakable(`Kursus ${DOT} bl. 29 ${DOT} Ou-Testament`, "af")).toBe("Kursus. bladsy 29. Ou-Testament");
    expect(speakable(`vrede teenoor Sy wil ${ARROW} Bring dit`, "af")).toBe("vrede teenoor Sy wil, dan Bring dit");
    expect(speakable(`Waar is self? ${ARROW} L2`, "af")).toBe("Waar is self? Dan Les 2");
  });

  it("never puts an English word into an Afrikaans script", () => {
    const out = speakable(`Johannes 3:16 ${DOT} L5 ${DOT} bl. 2 ${DOT} ~10 min ${DOT} a/b ${DOT} ___ ${ARROW} x`, "af");
    expect(out).not.toMatch(/\b(verse 16|Lesson|page|about|minutes|or|blank|then|Then|to)\b/);
  });
});

describe("speakable in Urdu", () => {
  // Every case is a pattern counted in the edited prophetic-school Urdu Edition on
  // 2026-12-14, read by Edge's ur-PK voices, which say a bare "16:13" as a time.
  const EN = String.fromCharCode(0x2013);
  const DOT = String.fromCharCode(0x00b7);
  const ARROW = String.fromCharCode(0x2192);

  it("says chapter and verse in Urdu, in the order the page stores them", () => {
    expect(speakable("یوحنا 16:13؛ لوقا 11:13", "ur")).toBe("یوحنا 16، آیت 13؛ لوقا 11، آیت 13");
    expect(speakable(`آپ یوحنا 3:1-21پڑھ سکتے ہیں اور مرقس 16:15${EN}20 بھی`, "ur")).toBe(
      "آپ یوحنا 3، آیات 1 سے 21 پڑھ سکتے ہیں اور مرقس 16، آیات 15 سے 20 بھی",
    );
  });

  it("says lessons and pages in Urdu", () => {
    expect(speakable("نعمتیں (L5-13)، ساتھی (L16-18)، (L7/L1) اور (L7 / L1) اور سبق (L22)", "ur")).toBe(
      "نعمتیں (اسباق 5 سے 13)، ساتھی (اسباق 16 سے 18)، (سبق 7 یا 1) اور (سبق 7 یا 1) اور سبق (سبق 22)",
    );
    expect(speakable(`Holy Spirit Course ${DOT} p. 45 اور (صفحات 42${EN}43) اور pp. 91-93`, "ur")).toBe(
      "Holy Spirit Course۔ صفحہ 45 اور (صفحات 42 سے 43) اور صفحات 91 سے 93",
    );
  });

  it("says approximations, blanks, sums, slashes and emphasis in Urdu", () => {
    expect(speakable("روزمرہ سننے کی مشق ~10 منٹ", "ur")).toBe("روزمرہ سننے کی مشق تقریباً 10 منٹ");
    expect(speakable('لکھیں: "______، بوقت ______۔"', "ur")).toBe('لکھیں: "خالی جگہ، بوقت خالی جگہ۔"');
    expect(speakable("اختیار = جوابدہی + ذمہ داری", "ur")).toBe("اختیار برابر ہے جوابدہی جمع ذمہ داری");
    expect(speakable("روح القدس / نبوتی اسکول اور روح/نفس، یہ *پورا* کورس", "ur")).toBe(
      "روح القدس، نبوتی اسکول اور روح یا نفس، یہ پورا کورس",
    );
  });

  it("turns dots and arrows into Urdu pauses", () => {
    expect(speakable(`کون سا ذریعہ؟ ${ARROW} L3 ${DOT} اسے پیش کریں ${ARROW} L4`, "ur")).toBe(
      "کون سا ذریعہ؟، پھر سبق 3۔ اسے پیش کریں، پھر سبق 4",
    );
  });

  it("never puts an English word into an Urdu script", () => {
    const out = speakable(`یوحنا 3:16 ${DOT} L5 ${DOT} p. 2 ${DOT} ~10 ${DOT} a/b ${DOT} ___ ${ARROW} x`, "ur");
    expect(out).not.toMatch(/\b(verse|Lesson|page|about|minutes|or|blank|then|Then|to)\b/);
  });
});

describe("narrationFromHtml with browser whitespace", () => {
  it("reads a line break inside a paragraph as a space, and keeps paragraphs apart", () => {
    const html = "<p>हर एक\nसच्चे मसीही का।</p><p>दूसरा</p>";
    expect(narrationFromHtml(html, { browserWhitespace: true })).toBe("हर एक सच्चे मसीही का।\nदूसरा");
    expect(narrationFromHtml(html)).toBe("हर एक\nसच्चे मसीही का।\nदूसरा");
  });
});
