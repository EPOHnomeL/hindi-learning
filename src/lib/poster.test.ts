import { describe, expect, it } from "vitest";
import { formatMoney } from "./money";
import { posterModel, priceLabel, titleLen, type PosterCourse, type PosterEdits, type PosterTenant } from "./poster";

// The poster model (course-poster spec, Testing Decisions): drive the seam with
// real inputs and assert what comes out. No class names, no pixels.

// A stub for the `Poster` chrome: the key back, with any values appended, so a
// test can see which copy was chosen without caring how it is worded.
const t = (key: string, values?: Record<string, string | number>) =>
  values ? `${key}(${Object.values(values).join(",")})` : key;

const ywam: PosterTenant = {
  displayName: "YWAM Potch",
  motto: "Youth with a Mission, South Africa",
  theme: { light: { paper: "#f9f4ea", card: "#fffdf8", soft: "#6a7290", accent: "#1b2a80", accent2: "#3a52a8", gold: "#d8a93f", hi: "#e7ebf7" } },
  logoUrl: "https://storage.example/mark.png",
  flags: { certificates: true },
};

const course: PosterCourse = {
  title: "Growing your relationship with the Holy Spirit",
  mission: "A living, day-to-day walk with Him.",
  lang: "en",
  lessons: Array.from({ length: 56 }, (_, i) => ({ key: `${i}` })),
  paywall: { amount: 10000, currency: "ZAR", previewKey: "0001-a" },
  languages: [
    { lang: "af", native: "Afrikaans" },
    { lang: "en", native: "English" },
    { lang: "es", native: "Español" },
    { lang: "ur", native: "اردو" },
  ],
};

const noEdits: PosterEdits = { points: [null, null, null], emphasis: null, tagline: null, title: null };
const shareUrl = "https://ywampotch.my-course.app/share/tok-en";

const model = (over: Partial<PosterCourse> = {}, tenant: PosterTenant = ywam, edits: PosterEdits = noEdits) =>
  posterModel({ course: { ...course, ...over }, tenant, edits, shareUrl }, t);

describe("posterModel", () => {
  it("a paid Edition gets the paid eyebrow and a formatted price", () => {
    const m = model();
    expect(m.eyebrow).toBe("eyebrowPaid");
    expect(m.price).toEqual({ label: priceLabel(10000, "ZAR", "en"), suffix: "priceSuffix" });
    // Two decimal places, the operator's 2026-09-08 call. This asserted `R100`
    // until then: the poster had its own compact spelling and the rest of the
    // product did not, so one R100 Edition printed three ways.
    expect(m.price!.label).toBe(formatMoney(10000, "ZAR", { locale: "en" }));
  });

  it("a free Edition gets the free eyebrow and no price block", () => {
    const m = model({ paywall: undefined });
    expect(m.eyebrow).toBe("eyebrowFree");
    expect(m.price).toBeNull();
  });

  it("each point is the owner's text, the slot's default fact when untouched, or gone when emptied", () => {
    const m = model({}, ywam, { ...noEdits, points: ["Hear God's voice", null, " Grow in the gifts "] });
    expect(m.points).toEqual(["Hear God's voice", "certificate", "Grow in the gifts"]);
    expect(m.defaultPoints).toEqual(["lessons(56)", "certificate", "offline"]);
    expect(model({}, ywam, { ...noEdits, points: [null, "  ", null] }).points).toEqual(["lessons(56)", "offline"]);
    // While editing, the emptied slot stays in place so it can be typed back.
    expect(model({}, ywam, { ...noEdits, points: [null, "  ", null] }).pointSlots).toEqual(["lessons(56)", "", "offline"]);
    // A slot with no default fact can still carry the owner's own point.
    expect(model({ lessons: [] }, ywam, { ...noEdits, points: [null, null, "Mine"] }).points).toEqual(["certificate", "offline", "Mine"]);
  });

  it("left alone the facts fill the list, and the certificate fact obeys the tenant flag", () => {
    expect(model().points).toEqual(["lessons(56)", "certificate", "offline"]);
    expect(model({}, { ...ywam, flags: { certificates: false } }).points).toEqual(["lessons(56)", "offline"]);
    // So does the course's own setting.
    expect(model({ certificates: false }).points).toEqual(["lessons(56)", "offline"]);
    // A course with no lessons yet makes no lesson claim.
    expect(model({ lessons: [] }).points).toEqual(["certificate", "offline"]);
  });

  it("sizes the title by length", () => {
    expect(titleLen("Hindi")).toBe("");
    // The hand-made poster's title: three lines at full size.
    expect(titleLen("Growing your relationship with the Holy Spirit")).toBe("");
    expect(titleLen("A sixty character title that goes on and on and on and on ok")).toBe("long");
    const eighty = "An eighty character course title that would need a fourth line at the full size";
    expect(titleLen(eighty)).toBe("xlong");
    expect(model({ title: eighty }).titleLen).toBe("xlong");
  });

  it("splits the title around the owner's emphasis and ignores an empty or out-of-range run", () => {
    const title = "Growing your relationship with the Holy Spirit";
    const start = title.indexOf("Holy Spirit");
    expect(model({}, ywam, { ...noEdits, emphasis: { start, end: start + 11 } }).title).toEqual({
      before: "Growing your relationship with the ",
      em: "Holy Spirit",
      after: "",
    });
    expect(model({}, ywam, { ...noEdits, emphasis: { start: 5, end: 5 } }).title).toEqual({ before: title, em: "", after: "" });
    expect(model({}, ywam, { ...noEdits, emphasis: { start: 40, end: 999 } }).title.em).toBe("Spirit");
    expect(model().title).toEqual({ before: title, em: "", after: "" });
  });

  it("the owner's title replaces the course title for this render, and sizes by its own length", () => {
    const long = "A sixty character title that goes on and on and on and on ok";
    expect(model({}, ywam, { ...noEdits, title: `  ${long} ` })).toMatchObject({ title: { before: long, em: "", after: "" }, titleLen: "long" });
    // A blanked title is a slip, not a choice: the course title stays.
    expect(model({}, ywam, { ...noEdits, title: "  " }).title.before).toBe("Growing your relationship with the Holy Spirit");
  });

  it("counts the live Editions, names this Edition and English first, and says how many more", () => {
    expect(model().langs).toEqual({ count: 4, named: ["English", "Afrikaans"], more: 2 });
    expect(model({ lang: "ur" }).langs).toEqual({ count: 4, named: ["اردو", "English"], more: 2 });
    expect(model({ languages: [{ lang: "en", native: "English" }] }).langs).toEqual({ count: 1, named: ["English"], more: 0 });
    expect(model({ languages: [] }).langs).toBeNull();
  });

  it("an RTL Edition is rtl in the Arabic script face; Hindi is Devanagari; romanised Hindi is Latin", () => {
    expect(model({ lang: "ur" })).toMatchObject({ dir: "rtl", script: "arab", locale: "ur" });
    expect(model({ lang: "hi" })).toMatchObject({ dir: "ltr", script: "deva", locale: "hi" });
    expect(model({ lang: "hi-Latn" })).toMatchObject({ dir: "ltr", script: "latn", locale: "en" });
  });

  it("an Edition language without shipped chrome gets English chrome", () => {
    expect(model({ lang: "te" }).locale).toBe("en");
    expect(model({ lang: "af" }).locale).toBe("af");
  });

  it("a mission that is a document rather than a line is not a tagline", () => {
    // prophetic-school's real mission (2026-09-07): Markdown headings, bullets,
    // several paragraphs. That is the course's brief, not a sentence for a wall.
    const doc = [
      "# Mission: Growing in the Holy Spirit",
      "",
      "## Why",
      "I want a living, day-to-day walk with the Holy Spirit.",
      "",
      "## Success looks like",
      "- I sit down to listen",
    ].join("\n");
    expect(model({ mission: doc }).tagline).toBeNull();
    expect(model({ mission: "Read *Premchand* in the original." }).tagline).toBeNull();
    expect(model({ mission: "A".repeat(161) }).tagline).toBeNull();
    expect(model({ mission: "  A living, day-to-day walk with Him.  " }).tagline).toBe("A living, day-to-day walk with Him.");
    // The owner can still supply one for this render.
    expect(model({ mission: doc }, ywam, { ...noEdits, tagline: "Walk with Him." }).tagline).toBe("Walk with Him.");
  });

  it("the owner's tagline overrides the mission for this render only; emptied, it is dropped", () => {
    expect(model().tagline).toBe("A living, day-to-day walk with Him.");
    expect(model({}, ywam, { ...noEdits, tagline: "  Walk with Him.  " }).tagline).toBe("Walk with Him.");
    expect(model({}, ywam, { ...noEdits, tagline: "   " }).tagline).toBeNull();
    expect(model({ mission: null }).tagline).toBeNull();
  });

  it("maps the tenant's tokens onto the sheet and carries its brand", () => {
    const m = model();
    expect(m.palette).toEqual({
      cream: "#f9f4ea", cream2: "#e7ebf7", navy: "#1b2a80", navy2: "#3a52a8", gold: "#d8a93f", slate: "#6a7290", card: "#fffdf8",
    });
    expect(m).toMatchObject({ logoUrl: "https://storage.example/mark.png", tenantName: "YWAM Potch", tenantMotto: "Youth with a Mission, South Africa" });
    // A tenant without a logo gets no image; the page sets the name as a wordmark.
    expect(model({}, { ...ywam, logoUrl: null, motto: null })).toMatchObject({ logoUrl: null, tenantMotto: null });
  });

  it("the default site gets the app's own mark, name and palette", () => {
    const m = model({}, null);
    expect(m).toMatchObject({ logoUrl: "/icon.svg", tenantName: "My Course", tenantMotto: null });
    expect(m.palette.cream).toBe("#fbf7f0");
    expect(m.palette.navy).toBe("#9c5b34");
    // No tenant means no flag to refuse with: the certificate fact stands.
    expect(m.points).toContain("certificate");
  });

  it("prints the host of the canonical public URL and keeps the URL for the QR", () => {
    const m = model();
    expect(m.host).toBe("ywampotch.my-course.app");
    expect(m.shareUrl).toBe(shareUrl);
  });
});

describe("priceLabel", () => {
  // `priceLabel` is the shared `formatMoney` since 2026-09-08, so what is left to
  // assert here is that the poster is not special: it prints what every other
  // surface prints, in the locale it was handed.
  it("prints two decimal places, whether or not the amount has cents", () => {
    // Was `R100` and `$12.50` before the operator chose one spelling over two.
    expect(priceLabel(10000, "zar", "en")).toBe(formatMoney(10000, "zar", { locale: "en" }));
    expect(priceLabel(10000, "zar", "en")).toMatch(/100\.00$/);
    expect(priceLabel(1250, "USD", "en")).toBe("$12.50");
    // A trailing symbol still keeps its locale's own spacing and separators.
    expect(priceLabel(10000, "zar", "fr")).toMatch(/^100,00\s+R$/);
  });

  it("falls back to a plain amount for a currency Intl refuses", () => {
    expect(priceLabel(10000, "NOTREAL", "en")).toBe("100.00 NOTREAL");
  });
});
