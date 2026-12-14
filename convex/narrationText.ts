// Lesson HTML into the words a narrator should actually say. (Plain module, no
// Convex functions registered here; pure, so it is unit-tested rather than
// exercised through an action.)
//
// The reader's Lesson body is a full authored HTML document (see
// `src/app/_components/lessonSrcDoc.ts` for what is in one). A TTS request wants
// prose, so this drops the three things that are not prose:
//
//  - `<script>` / `<style>`: never spoken, and a stylesheet read aloud is the
//    worst possible failure mode.
//  - **Quiz blocks** (`.quiz`): the authoring contract's MCQ / fill-in cards.
//    Reading "1. Pick one / Option A / Option B / tick" aloud is noise. A quiz is
//    something the learner DOES, and the deferred course-audio note
//    (`.plan/maps/authoring/assets/deferred/course-audio.md`) scoped listening as
//    study media, not as a way to answer questions. They are removed whole, which
//    also takes their `.opts` and `.fb` feedback strings with them.
//  - Every remaining tag, with block-level ones becoming paragraph breaks so the
//    voice pauses where the page does rather than running headings into body text.

// Tags after which a narrator should stop for breath. Everything else (inline
// `<em>`, `<strong>`, `<a>`, and friends) closes without a break so a bolded word
// does not split a sentence in two.
const BLOCK = /<\/?(p|div|section|article|h[1-6]|li|ul|ol|tr|td|th|table|blockquote|br|hr|header|footer|figure|figcaption|dt|dd)\b[^>]*>/gi;

// The named/numeric entities that actually show up in authored prose. Same set
// as `decodeEntities` in `contentBlobs.ts` plus `&nbsp;`, which is common in
// body copy and would otherwise be spoken as literal text.
// ponytail: extend the map if a new one appears; a stray entity reads as itself,
// which is ugly but not wrong.
const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  "#39": "'",
  apos: "'",
  nbsp: " ",
  // Typographic entities, added 2026-11-24: prophetic-school carries a literal
  // `&ndash;` in eight places, and a narrator read it out as "and n dash".
  ndash: String.fromCharCode(0x2013),
  mdash: String.fromCharCode(0x2014),
  hellip: String.fromCharCode(0x2026),
  lsquo: String.fromCharCode(0x2018),
  rsquo: String.fromCharCode(0x2019),
  ldquo: String.fromCharCode(0x201c),
  rdquo: String.fromCharCode(0x201d),
};

// Remove every element whose opening tag matches `open`, along with its
// children, by walking tag depth forward from each match. A regex alone cannot
// do this: `.quiz` cards contain nested `<div>`s, so a lazy
// `<div class="quiz".*?</div>` stops at the FIRST inner close and leaves the
// card's tail (options, feedback) in the narration.
function dropElements(html: string, open: RegExp, tag: string): string {
  const openTag = new RegExp(`<${tag}\\b[^>]*>`, "gi");
  const closeTag = new RegExp(`</${tag}\\s*>`, "gi");
  let out = "";
  let cursor = 0;
  const finder = new RegExp(open.source, "gi");
  let m: RegExpExecArray | null;
  while ((m = finder.exec(html)) !== null) {
    // A match inside a region we already dropped is stale, so skip it.
    if (m.index < cursor) continue;
    out += html.slice(cursor, m.index);
    // Walk forward from just past the opening tag, counting nested opens
    // against closes until the element balances.
    let depth = 1;
    let pos = m.index + m[0].length;
    while (depth > 0 && pos < html.length) {
      openTag.lastIndex = pos;
      closeTag.lastIndex = pos;
      const nextOpen = openTag.exec(html);
      const nextClose = closeTag.exec(html);
      // Unbalanced markup (no close left): drop the rest rather than emit half
      // a quiz card. Authored HTML is generated, so this should not happen.
      if (!nextClose) {
        pos = html.length;
        break;
      }
      if (nextOpen && nextOpen.index < nextClose.index) {
        depth += 1;
        pos = nextOpen.index + nextOpen[0].length;
      } else {
        depth -= 1;
        pos = nextClose.index + nextClose[0].length;
      }
    }
    cursor = pos;
    finder.lastIndex = pos;
  }
  return out + html.slice(cursor);
}

function decode(s: string): string {
  return s.replace(/&(#39|[a-z]+);/g, (raw, e: string) => ENTITIES[e] ?? raw);
}

/**
 * The narration script for a Lesson body: its prose, with quiz cards and markup
 * removed and block boundaries turned into paragraph breaks.
 */
export function narrationFromHtml(html: string, opts: { browserWhitespace?: boolean } = {}): string {
  // `browserWhitespace`: a line break in the HTML source is a space, as a browser
  // shows it. Text pasted from Word into the Edition editor keeps Word's line
  // wrapping inside a paragraph, and read as breaks it paused mid-sentence
  // (found 2026-11-27 in the Hindi Edition). Opt-in, because the English
  // recordings were rendered from the old reading, and changing it would make
  // every one of them stale.
  let s = opts.browserWhitespace ? html.replace(/\s*\n\s*/g, " ") : html;
  s = dropElements(s, /<script\b[^>]*>/, "script");
  s = dropElements(s, /<style\b[^>]*>/, "style");
  // The document `<title>` is the browser tab's label, not part of the lesson. It
  // repeats the heading that follows, so narrating it opened every lesson by
  // saying its name twice (found 2026-11-24, reading a pulled script).
  s = dropElements(s, /<title\b[^>]*>/, "title");
  // `class="quiz"`, `class="quiz fill"`, `class="card quiz"`: the token, not a
  // prefix, so a `.quizzical` class (none today) would not be swallowed.
  s = dropElements(s, /<div\b[^>]*\bclass\s*=\s*["'][^"']*\bquiz\b[^"']*["'][^>]*>/, "div");
  // HTML comments carry authoring notes, never speech.
  s = s.replace(/<!--[\s\S]*?-->/g, "");
  // A section number is its own word. Headings written with no space after the
  // number span ("<span class=num>1</span>Glory") read as "1Glory" once the tags
  // went (growing-unto-glory, 2026-11-25). A heading that already had the space
  // gains a second one, which the whitespace collapse below removes again.
  s = s.replace(/(<span\b[^>]*\bclass\s*=\s*["'][^"']*\bnum\b[^"']*["'][^>]*>[^<]*<\/span>)/gi, "$1 ");
  // Block tags become breaks; every other tag simply disappears.
  s = s.replace(BLOCK, "\n").replace(/<[^>]+>/g, "");
  s = decode(s);
  // Collapse runs of spaces inside a line, then drop blank lines between them,
  // so the result is one paragraph per line with no leading indent.
  return s
    .split("\n")
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter((line) => line.length > 0)
    .join("\n");
}

const EN_DASH = String.fromCharCode(0x2013);
const RANGE = `(?:-|${EN_DASH})`;

/**
 * A narration script rewritten the way a person would SAY it, for a speech model
 * that reads characters literally.
 *
 * Kokoro, the model `scripts/narrate.ts` renders with, does no text
 * normalisation of its own: handed "John 16:13" it says "sixteen thirteen",
 * "~10 min" comes out as a tilde, and a middle dot or an arrow is silently
 * dropped so two phrases run together. Every rule below is for a pattern counted
 * in prophetic-school on 2026-11-24 (422 chapter-and-verse references, 748 middle
 * dots, 252 number ranges, 85 arrows, 57 "~10 min"), not a general-purpose
 * normaliser.
 *
 * ponytail: any `digits:digits` is read as chapter and verse. True of this
 * course; a lesson that quotes a clock time would want that rule narrowed.
 */
export function speakable(text: string, lang = "en"): string {
  if (lang === "hi") return speakableHindi(text);
  if (lang === "es") return speakableSpanish(text);
  if (lang === "fr") return speakableFrench(text);
  if (lang === "af") return speakableAfrikaans(text);
  if (lang === "ur") return speakableUrdu(text);
  return tidyLines(
    text
      // The authored cross-reference shorthand, in its paired forms, before the
      // generic rules below get half of each: "L16(en dash)L19" is Lessons 16 to
      // 19, "L6/18" is Lesson 6 or 18, and the section sign ranges the same way.
      // (The generic range rule wants a digit on BOTH sides of the dash, and the
      // generic slash rule a letter after it, so neither sees these.)
      .replace(new RegExp(`\\bL(\\d+)\\s*${RANGE}\\s*L?(\\d+)\\b`, "g"), "Lessons $1 to $2")
      .replace(/\bL(\d+)\/L?(\d+)\b/g, "Lesson $1 or $2")
      .replace(new RegExp(`§\\s*(\\d+)\\s*${RANGE}\\s*§?\\s*(\\d+)`, "g"), "sections $1 to $2")
      // "John 3:1-21" and "1 John 4:1(en dash)2", then the single verse.
      .replace(new RegExp(`(\\d+):(\\d+)${RANGE}(\\d+)`, "g"), "$1, verses $2 to $3")
      .replace(/(\d+):(\d+)/g, "$1, verse $2")
      // Any range left: "pp. 23(en dash)24", "Lessons 30(en dash)33".
      .replace(new RegExp(`(\\d)${EN_DASH}(\\d)`, "g"), "$1 to $2")
      .replace(/\bpp\.\s*/g, "pages ")
      // "p. 23" is a page too; alone, the letter is read out as a letter.
      .replace(/\bp\.\s*(?=\d)/g, "page ")
      .replace(/~\s*(\d+)\s*min\b/g, "about $1 minutes")
      .replace(/~\s*(?=\d)/g, "about ")
      // An editorial bracket inside a quotation, "judge[s]", is read as the word.
      .replace(/\[([a-z]+)\]/g, "$1")
      // A fill-in blank, a spelled-out sum ("Authority = Accountability +
      // Responsibility") and a slash are all read out as the name of the mark.
      // A spaced slash separates two phrases; an unspaced one offers two words.
      .replace(/_{3,}/g, "blank")
      .replace(/ = /g, " equals ")
      .replace(/ \+ /g, " plus ")
      .replace(/\band\/or\b/g, "and or")
      .replace(/ \/ /g, ", ")
      .replace(/([A-Za-z0-9])\/(?=[A-Za-z])/g, "$1 or ")
      // The authored cross-reference shorthand: "L15" is Lesson 15.
      .replace(/\bL(\d+)\b/g, "Lesson $1")
      // Book names abbreviated before a chapter, read as letters otherwise. Only
      // the three growing-unto-glory uses that prophetic-school does not: adding a
      // name prophetic-school uses ("Cor", "Rom") would change its words and throw
      // away every recording already rendered from them.
      .replace(/\bRev (?=\d)/g, "Revelation ")
      .replace(/\bPs (?=\d)/g, "Psalm ")
      .replace(/\bJosh (?=\d)/g, "Joshua ")
      .replace(/\bvs\b\.?/g, "versus")
      .replace(/§\s*/g, "section ")
      // Separators that carry a pause on the page and nothing in the audio.
      // `[^\S\n]` is a space that is not a line break: plain `\s` ate the break
      // too and ran two paragraphs into one wherever a line ended on a separator.
      .replace(/[^\S\n]*·[^\S\n]*/g, ". ")
      // An arrow alone on its line is a flow diagram's connector between two
      // boxes: it opens the next step ("Then 2. Does it agree with Scripture?")
      // instead of becoming a paragraph that says only "then".
      .replace(/(^|\n)[^\S\n]*→[^\S\n]*\n/g, "$1Then ")
      .replace(/[^\S\n]*→[^\S\n]*/g, ", then ")
      // After a question the arrow starts a new sentence: "Which channel?, then
      // Lesson 3" has no sentence end for the voice to fall on.
      .replace(/([?!.]), then /g, "$1 Then ")
      // An en dash still standing joins two words ("the Samuel(en dash)Saul
      // passage"), which is a hyphen's job and a mark the model knows.
      .replace(new RegExp(EN_DASH, "g"), "-")
      // A non-breaking hyphen is a hyphen to a reader.
      .replace(/‑/g, "-"),
  );
}

// A separator at the start or end of a line leaves a stray mark behind. (The
// Hindi full stop, ।, is in the class for the Hindi rules; English has none.)
// The Spanish Edition, for the patterns counted in prophetic-school's edited
// Spanish lessons on 2026-12-01. Before this existed a Spanish script ran through
// the English rules and came out saying "verse", "Lesson", "page" and "about" in
// English, several hundred times a course.
// ponytail: a hyphen between two digits is a range here, as it only ever is in
// this Edition's page references; a phone number would want it narrowed.
function speakableSpanish(text: string): string {
  return tidyLines(
    text
      // Markdown emphasis pasted into the Edition editor arrives as literal
      // asterisks ("**analizar la grabación**", five lessons); read aloud they
      // are the name of the mark.
      .replace(/\*+/g, "")
      // A translator's bracketed gloss, "[Santo]", is read as its words.
      .replace(/\[([^\]\n]*)\]/g, "$1")
      .replace(new RegExp(`\\bL(\\d+)\\s*${RANGE}\\s*L?(\\d+)\\b`, "g"), "Lecciones $1 a $2")
      .replace(/\bL(\d+)\/L?(\d+)\b/g, "Lección $1 o $2")
      .replace(new RegExp(`§\\s*(\\d+)\\s*${RANGE}\\s*§?\\s*(\\d+)`, "g"), "secciones $1 a $2")
      .replace(new RegExp(`(\\d+):(\\d+)\\s*${RANGE}\\s*(\\d+)`, "g"), "$1, versículos $2 al $3")
      .replace(/(\d+):(\d+)/g, "$1, versículo $2")
      .replace(/\b(?:págs|pp)\.\s*/g, "páginas ")
      .replace(/\bpág\.\s*/g, "página ")
      .replace(/\bp\.\s*(?=\d)/g, "página ")
      .replace(new RegExp(`(\\d)\\s*${RANGE}\\s*(\\d)`, "g"), "$1 a $2")
      .replace(/\bcap\.\s*/g, "capítulo ")
      .replace(/[^\S\n]*~\s*(\d+)\s*min\b/g, " aproximadamente $1 minutos")
      .replace(/[^\S\n]*~[^\S\n]*/g, " aproximadamente ")
      .replace(/_{3,}/g, "espacio en blanco")
      .replace(/ = /g, " igual a ")
      .replace(/ \+ /g, " más ")
      .replace(/\by\/o\b/g, "y o")
      .replace(/ \/ /g, ", ")
      .replace(/([\p{L}\d])\/(?=[\p{L}\d])/gu, "$1 o ")
      .replace(/\bL(\d+)\b/g, "Lección $1")
      .replace(/\bvs\b\.?/g, "versus")
      .replace(/§\s*/g, "sección ")
      .replace(/[^\S\n]*·[^\S\n]*/g, ". ")
      .replace(/(^|\n)[^\S\n]*→[^\S\n]*\n/g, "$1Luego ")
      .replace(/[^\S\n]*→[^\S\n]*/g, ", luego ")
      .replace(/‑/g, "-"),
  );
}

// The French Edition, for the patterns counted in prophetic-school's 55 edited
// French lessons on 2026-12-02, which the English rules had turned into 418
// "verse", 527 "Lesson", 722 "page", 251 "to", 84 "then" and 55 "about", all
// said in English. French also writes "&" (19 times), which the English rules
// leave alone. Same ponytail as the Spanish: a hyphen between digits is a range.
function speakableFrench(text: string): string {
  return tidyLines(
    text
      .replace(/\*+/g, "")
      .replace(/\[([^\]\n]*)\]/g, "$1")
      .replace(new RegExp(`\\bL(\\d+)\\s*${RANGE}\\s*L?(\\d+)\\b`, "g"), "Leçons $1 à $2")
      .replace(/\bL(\d+)\/L?(\d+)\b/g, "Leçon $1 ou $2")
      .replace(new RegExp(`§\\s*(\\d+)\\s*${RANGE}\\s*§?\\s*(\\d+)`, "g"), "sections $1 à $2")
      .replace(new RegExp(`(\\d+):(\\d+)\\s*${RANGE}\\s*(\\d+)`, "g"), "$1, versets $2 à $3")
      .replace(/(\d+):(\d+)/g, "$1, verset $2")
      .replace(/\bpp\.\s*/g, "pages ")
      .replace(/\bp\.\s*(?=\d)/g, "page ")
      .replace(new RegExp(`(\\d)\\s*${RANGE}\\s*(\\d)`, "g"), "$1 à $2")
      .replace(/\bch(?:ap)?\.\s*/g, "chapitre ")
      .replace(/[^\S\n]*~\s*(\d+)\s*min\b/g, " environ $1 minutes")
      .replace(/[^\S\n]*~[^\S\n]*/g, " environ ")
      .replace(/_{3,}/g, "blanc")
      .replace(/ = /g, " égale ")
      .replace(/ \+ /g, " plus ")
      .replace(/[^\S\n]*&[^\S\n]*/g, " et ")
      // "et/ou", and a quoted English title's "and/or".
      .replace(/\b(et|and)\/(ou|or)\b/g, "$1 $2")
      .replace(/ \/ /g, ", ")
      .replace(/([\p{L}\d])\/(?=[\p{L}\d])/gu, "$1 ou ")
      .replace(/\bL(\d+)\b/g, "Leçon $1")
      .replace(/\bvs\b\.?/g, "versus")
      .replace(/§\s*/g, "section ")
      .replace(/[^\S\n]*·[^\S\n]*/g, ". ")
      .replace(/(^|\n)[^\S\n]*→[^\S\n]*\n/g, "$1Puis ")
      .replace(/[^\S\n]*→[^\S\n]*/g, ", puis ")
      .replace(/([?!.]), puis /g, "$1 Puis ")
      .replace(new RegExp(EN_DASH, "g"), "-")
      .replace(/‑/g, "-"),
  );
}

// The Afrikaans Edition, for the patterns counted in prophetic-school's 56 edited
// Afrikaans lessons on 2026-12-03 (421 chapter-and-verse references, 692 middle
// dots, 604 "bl." page marks, 588 "L7" lesson marks, 82 arrows, 57 tildes). Read
// by Microsoft Edge's af-ZA-WillemNeural, not Kokoro, which does some reading of
// its own but not enough: sampled that day, it said "16:13" as "16 13", dropped
// the section sign, "&", "=", "+", "~" and the arrow without a sound, said "L 7",
// spelled "hfst" and "ens" letter by letter, and gave no audio for "______".
// Same ponytail as the Spanish: a hyphen between digits is a range.
const AF_BOOKS: Readonly<Record<string, string>> = {
  Ef: "Efesiërs", Fil: "Filippense", Gal: "Galasiërs", Gen: "Genesis", Hand: "Handelinge", Heb: "Hebreërs",
  Jak: "Jakobus", Jes: "Jesaja", Joh: "Johannes", Jos: "Josua", Kor: "Korintiërs", Matt: "Matteus", Mk: "Markus",
  Num: "Numeri", Pet: "Petrus", Rom: "Romeine", Sam: "Samuel", Tess: "Tessalonisense", Tim: "Timoteus",
};

function speakableAfrikaans(text: string): string {
  return tidyLines(
    text
      .replace(/\*+/g, "")
      .replace(/\[([^\]\n]*)\]/g, "$1")
      // Abbreviated book names before a chapter, "1 Kor 14:13", "Hand. 2:13".
      .replace(new RegExp(`\\b(${Object.keys(AF_BOOKS).join("|")})\\b\\.?\\s*(?=\\d)`, "g"), (_, b: string) => `${AF_BOOKS[b]} `)
      .replace(/\bvgl\.\s*/g, "vergelyk ")
      .replace(/\bens\.(?=\s+\p{Ll})/gu, "ensovoorts")
      .replace(/\bens\./g, "ensovoorts.")
      .replace(/\bhfst\.\s*/g, "hoofstuk ")
      .replace(/\bvs\b\.?/g, "teenoor")
      .replace(new RegExp(`\\bL(\\d+)\\s*${RANGE}\\s*L?(\\d+)\\b`, "g"), "Lesse $1 tot $2")
      .replace(/\bL(\d+)\/L?(\d+)\b/g, "Les $1 of $2")
      .replace(new RegExp(`§\\s*(\\d+)\\s*${RANGE}\\s*§?\\s*(\\d+)`, "g"), "afdelings $1 tot $2")
      .replace(new RegExp(`(\\d+):(\\d+)\\s*${RANGE}\\s*(\\d+)`, "g"), "$1, verse $2 tot $3")
      .replace(/(\d+):(\d+)/g, "$1, vers $2")
      // "bl." is bladsy, "ble." bladsye; a single "bl." before a range is plural too.
      .replace(new RegExp(`\\b(?:bl|p)\\.\\s*(?=\\d+\\s*${RANGE}\\s*\\d)`, "g"), "bladsye ")
      .replace(/\b(?:ble|pp)\.\s*/g, "bladsye ")
      .replace(/\b(?:bl|p)\.\s*(?=\d)/g, "bladsy ")
      .replace(new RegExp(`(\\d)\\s*${RANGE}\\s*(\\d)`, "g"), "$1 tot $2")
      .replace(/[^\S\n]*~\s*(\d+)\s*min\b/g, " ongeveer $1 minute")
      .replace(/[^\S\n]*~[^\S\n]*/g, " ongeveer ")
      .replace(/_{3,}/g, "leë spasie")
      .replace(/ = /g, " is gelyk aan ")
      .replace(/ \+ /g, " plus ")
      .replace(/[^\S\n]*&[^\S\n]*/g, " en ")
      // A quoted English title's "and/or".
      .replace(/\band\/or\b/g, "and or")
      .replace(/ \/ /g, ", ")
      .replace(/([\p{L}\d])\/(?=[\p{L}\d])/gu, "$1 of ")
      .replace(/\bL(\d+)\b/g, "Les $1")
      .replace(/§\s*/g, "afdeling ")
      .replace(/[^\S\n]*·[^\S\n]*/g, ". ")
      .replace(/[^\S\n]*→[^\S\n]*/g, ", dan ")
      .replace(/([?!.]), dan /g, "$1 Dan ")
      .replace(new RegExp(EN_DASH, "g"), "-"),
  );
}

// The Urdu Edition, for the patterns counted in prophetic-school's 53 edited Urdu
// lessons on 2026-12-14 (395 chapter-and-verse references, 635 middle dots, 468
// "L7" lesson marks, 116 slashes, 48 arrows and tildes, 18 "p." page marks). Read
// by Edge's ur-PK voices, which say a bare "16:13" as a time of day. The Hindi
// rules in Urdu words: a hyphen between digits is a range. The references are
// spoken in the order the page stores them, right or wrong.
function speakableUrdu(text: string): string {
  return tidyLines(
    text
      .replace(/\*+/g, "")
      .replace(/\bch\.\s*/g, "باب ")
      .replace(new RegExp(`\\bL(\\d+)\\s*${RANGE}\\s*L?(\\d+)\\b`, "g"), "اسباق $1 سے $2")
      .replace(/\bL(\d+)\s*\/\s*L?(\d+)\b/g, "سبق $1 یا $2")
      .replace(new RegExp(`(\\d+):(\\d+)\\s*${RANGE}\\s*(\\d+)`, "g"), "$1، آیات $2 سے $3 ")
      .replace(/(\d+):(\d+)/g, "$1، آیت $2")
      .replace(/\bpp\.\s*/g, "صفحات ")
      .replace(/\bp\.\s*/g, "صفحہ ")
      .replace(new RegExp(`(\\d)\\s*${RANGE}\\s*(\\d)`, "g"), "$1 سے $2")
      .replace(/~\s*/g, "تقریباً ")
      .replace(/_{3,}/g, "خالی جگہ")
      .replace(/ = /g, " برابر ہے ")
      .replace(/ \+ /g, " جمع ")
      .replace(/ \/ /g, "، ")
      .replace(/([\p{L}\d])\/(?=[\p{L}\d])/gu, "$1 یا ")
      .replace(/\bL(\d+)\b/g, "سبق $1")
      .replace(/§\s*/g, "حصہ ")
      .replace(/[^\S\n]*·[^\S\n]*/g, "۔ ")
      .replace(/(^|\n)[^\S\n]*→[^\S\n]*/g, "$1پھر ")
      .replace(/[^\S\n]*→[^\S\n]*/g, "، پھر ")
      .replace(new RegExp(EN_DASH, "g"), "-")
      .replace(/ +([،۔؛)])/g, "$1")
      .replace(/ {2,}/g, " ")
      // A sentence that had already ended before a middle dot ends once.
      .replace(/([۔.?!؟])\s*۔/g, "$1"),
  );
}

function tidyLines(text: string): string {
  return text
    .split("\n")
    .map((line) =>
      line
        .replace(/^[.,।]\s+/, "")
        // A separator after a sentence that had already ended doubles its full
        // stop ('speak".. Lesson 1'), anywhere in the line. A real ellipsis is
        // three dots or its own character, so it is left alone.
        .replace(/(?<!\.)\.\s*\.(?!\.)/g, ".")
        .replace(/([?!:;,])\.(?=\s|$)/g, "$1")
        .trim(),
    )
    .filter((line) => line.length > 0)
    .join("\n");
}

/**
 * The Hindi Edition's script, said the way a Hindi reader says it (2026-11-27,
 * when the owner cast two Kokoro Hindi voices). The English rules' marks, spoken
 * in Hindi: "5:19" is chapter 5, verse (पद) 19, a range is "से", a middle dot is
 * a full stop (।) and an arrow is "फिर". Counted in prophetic-school lessons 1 to
 * 16 as their editor had left them on 2026-11-27: 228 middle dots, 189 page marks
 * (p., pp. and पृ.), 27 arrows, 24 slashes, 16 tildes. The citations stay half
 * English (the book's own title), and the Hindi voice reads those words as they are.
 */
function speakableHindi(text: string): string {
  return tidyLines(
    text
      .replace(new RegExp(`\\bL(\\d+)\\s*${RANGE}\\s*L?(\\d+)\\b`, "g"), "पाठ $1 से $2")
      .replace(new RegExp(`(\\d+):(\\d+)\\s*${RANGE}\\s*(\\d+)`, "g"), "$1, पद $2 से $3")
      .replace(/(\d+):(\d+)/g, "$1, पद $2")
      .replace(new RegExp(`(\\d)\\s*${RANGE}\\s*(\\d)`, "g"), "$1 से $2")
      .replace(/\bpp?\.\s*/g, "पृष्ठ ")
      .replace(/पृ\.\s*/g, "पृष्ठ ")
      .replace(/~\s*(\d+)\s*min\b/g, "लगभग $1 मिनट")
      .replace(/~\s*/g, "लगभग ")
      .replace(/_{3,}/g, "रिक्त स्थान")
      .replace(/ = /g, " बराबर ")
      .replace(/ \+ /g, " और ")
      .replace(/ \/ /g, ", ")
      .replace(/([A-Za-z0-9ऀ-ॿ])\/(?=[A-Za-zऀ-ॿ])/g, "$1 या ")
      .replace(/\bL(\d+)\b/g, "पाठ $1")
      .replace(/§\s*/g, "खंड ")
      .replace(/[^\S\n]*·[^\S\n]*/g, "। ")
      .replace(/(^|\n)[^\S\n]*→[^\S\n]*\n/g, "$1फिर ")
      .replace(/[^\S\n]*→[^\S\n]*/g, ", फिर ")
      .replace(new RegExp(EN_DASH, "g"), "-")
      .replace(/‑/g, "-")
      // A sentence that had already ended before a middle dot ends once.
      .replace(/([।.?!])\s*।/g, "$1"),
  );
}
