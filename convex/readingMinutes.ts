// A lesson's estimated reading time, from its own words.
//
// The lesson header used to carry an AI-written "~10 min" chip. That was a guess
// the model made while writing, never measured, and nothing could read it without
// fetching the whole HTML blob. This counts the words instead and divides by an
// average pace, so every lesson gets a number the same way. It is an estimate by
// design: the point is "about how long should I set aside", not a stopwatch.
//
// 180 words a minute, not the usual 230 for plain prose: a lesson is read
// slowly, with scripture, a question to answer and a moment to think. Change the
// pace here and re-run the backfill (`lessonMinutesBackfill`) to move every
// number at once.
export const WORDS_PER_MINUTE = 180;

// Tags and the text of script/style/head are not reading; an HTML comment is not
// either. Replaced by a space, not nothing, so `</p><p>` never glues two words.
function visibleText(html: string): string {
  return html
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<(script|style|head)\b[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;|&#160;/gi, " ")
    .replace(/&[a-z]+;|&#\d+;/gi, " ");
}

// A word is a run of letters, combining marks (Devanagari vowel signs, which are
// not letters) or digits, with optional inner apostrophes and hyphens.
// Unicode-aware so Devanagari, Arabic-script and accented text count the same as
// English; those languages separate words with spaces too.
export function countWords(html: string): number {
  return visibleText(html).match(/[\p{L}\p{N}][\p{L}\p{M}\p{N}'’-]*/gu)?.length ?? 0;
}

// Whole minutes, at least 1, or null for a body with no words at all (so the UI
// shows nothing rather than a confident "1 min" for an empty lesson).
export function readingMinutes(html: string): number | null {
  const words = countWords(html);
  if (words === 0) return null;
  return Math.max(1, Math.round(words / WORDS_PER_MINUTE));
}
