import { expect, test } from "vitest";
import { WORDS_PER_MINUTE, countWords, readingMinutes } from "./readingMinutes";

const words = (n: number) => Array.from({ length: n }, () => "word").join(" ");

test("tags, head, script, style and comments are not words", () => {
  const html = `<!DOCTYPE html><html><head><title>Ignore me</title><style>.a{color:red}</style></head>
    <body><!-- hidden note --><script>var x = "not words";</script><p>One two</p><p>three</p></body></html>`;
  expect(countWords(html)).toBe(3);
});

test("adjacent blocks do not glue two words into one", () => {
  expect(countWords("<p>alpha</p><p>beta</p>")).toBe(2);
});

test("apostrophes and hyphens stay inside a word", () => {
  expect(countWords("<p>God's first-language isn’t English</p>")).toBe(4);
});

test("non-Latin scripts count by their spaces", () => {
  expect(countWords("<p>परमेश्वर की आवाज़ सुनना</p>")).toBe(4);
  expect(countWords("<p>خدا کی آواز سننا</p>")).toBe(4);
});

test("rounds to the nearest whole minute at the average pace", () => {
  expect(readingMinutes(`<p>${words(WORDS_PER_MINUTE * 10)}</p>`)).toBe(10);
  expect(readingMinutes(`<p>${words(Math.round(WORDS_PER_MINUTE * 7.4))}</p>`)).toBe(7);
  expect(readingMinutes(`<p>${words(Math.round(WORDS_PER_MINUTE * 7.6))}</p>`)).toBe(8);
});

test("a very short lesson still says one minute, never zero", () => {
  expect(readingMinutes("<p>just a few words here</p>")).toBe(1);
});

test("no words at all is null, not a confident minute", () => {
  expect(readingMinutes("<html><head><style>x{}</style></head><body></body></html>")).toBeNull();
  expect(readingMinutes("")).toBeNull();
});
