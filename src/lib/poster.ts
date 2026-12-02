import { isDevanagari, isRtl } from "../../convex/languages";
import { formatMoney } from "./money";
import { DEFAULT_LOCALE, offeredLocale, type Locale } from "../i18n/config";

// The course poster's model (course-poster spec): the pure seam between the three
// reads (the Guest course, the tenant theme, the owner's render-local edits) and
// the slots of the sheet. The page component only paints what this returns, so
// every decision about what the poster SAYS is testable without a DOM: which
// eyebrow, which points in which order, how the price reads, how many languages,
// which chrome locale. DOM-free on purpose (vitest runs in edge-runtime).

// The slice of `public.publicCourse` the poster reads.
export type PosterCourse = {
  title: string;
  mission: string | null;
  lang: string;
  lessons: { key: string }[];
  paywall?: { amount: number; currency: string; previewKey: string | null } | undefined;
  languages: { lang: string; native: string }[];
  // The owner's per-course Certificates setting; absent reads as on.
  certificates?: boolean;
};

// The slice of `tenantTheme.getTheme` the poster reads; null on the default site.
export type PosterTenant = {
  displayName: string;
  motto: string | null;
  theme: { light: Record<string, string> };
  logoUrl: string | null;
  flags: { certificates: boolean };
} | null;

// What the owner typed for this render. Never persisted, never translated.
export type PosterEdits = {
  // The three points, slot by slot: null prints that slot's default fact, a
  // string replaces it, and an empty string drops the point from the sheet.
  points: (string | null)[];
  // A run of the title to italicise, as character offsets into `title`.
  emphasis: { start: number; end: number } | null;
  // Same rule as a point: null prints the course mission (when it reads as a
  // line), a string replaces it, an empty string drops the tagline.
  tagline: string | null;
  // The owner's title for this render; null or blank prints the course title.
  title: string | null;
};

// The chrome copy, injected so the model stays a pure function: the page hands
// in next-intl's `t` for the `Poster` namespace, the tests hand in a stub.
export type PosterChrome = (key: string, values?: Record<string, string | number>) => string;

export type PosterScript = "latn" | "deva" | "arab";
export type PosterTitleLen = "" | "long" | "xlong";

export type PosterModel = {
  locale: Locale;
  lang: string;
  dir: "ltr" | "rtl";
  script: PosterScript;
  // The sheet's palette, from the tenant's tokens (mapping in poster.css).
  palette: { cream: string; cream2: string; navy: string; navy2: string; gold: string; slate: string; card: string };
  logoUrl: string | null;
  tenantName: string;
  tenantMotto: string | null;
  eyebrow: string;
  title: { before: string; em: string; after: string };
  titleLen: PosterTitleLen;
  tagline: string | null;
  points: string[];
  // The three slots as the owner sees them while editing, "" where one prints
  // nothing, so an emptied point can be typed back in place.
  pointSlots: string[];
  // What each slot prints when the owner leaves it alone (the facts, padded with
  // "" where a course has fewer than three), so the panel can show them.
  defaultPoints: string[];
  cta: { kicker: string; title: string; or: string };
  shareUrl: string;
  host: string;
  price: { label: string; suffix: string } | null;
  // The footer's language line: how many live Editions, the first two named
  // natively, and how many more. Null when nothing is live.
  langs: { count: number; named: string[]; more: number } | null;
};

// The default site's palette: the light `--color-*` tokens in globals.css (the
// same mirror src/lib/pwa.ts keeps), so a default-site course gets the app's own
// skin rather than a tenant's.
const DEFAULT_PALETTE: Record<string, string> = {
  paper: "#fbf7f0", card: "#fffdf9", soft: "#6b6258", accent: "#9c5b34", accent2: "#3f6f5e", gold: "#b88a2e", hi: "#fbeecb",
};

const DEFAULT_SITE_NAME = "My Course";
const DEFAULT_SITE_MARK = "/icon.svg";

// The title shrinks one step over 52 characters and two over 70, so every course
// fits the fixed 1080 x 1350 canvas (spec story 26). At the full 78 px the sheet
// holds about 22 characters a line and three lines beside a tagline and three
// points (the hand-made poster's 46-character title is exactly that), so the
// first step comes only where a fourth line would.
export function titleLen(title: string): PosterTitleLen {
  const n = [...title.trim()].length;
  return n > 70 ? "xlong" : n > 52 ? "long" : "";
}

export function posterScript(lang: string): PosterScript {
  return isDevanagari(lang) ? "deva" : isRtl(lang) ? "arab" : "latn";
}

// The price as the poster prints it, which is now how the rest of the product
// prints it: the Edition's own currency, its narrow symbol, the poster's locale,
// and always two decimal places.
//
// **This changed on 2026-09-08 and the change is visible.** It used to drop the
// cents on a round amount and set a leading symbol tight against the figure, as a
// price tag does, so a R100 Edition printed `R100` here and `R 100,00` in the
// admin cash log. The operator chose one spelling over two, knowing it alters a
// poster that had already been signed off. Kept as a named function because a
// poster's price is a distinct thing to reach for, and the locale stays explicit
// because a rendered poster must not read differently depending on who opened it.
export function priceLabel(amount: number, currency: string, locale: string): string {
  return formatMoney(amount, currency, { locale });
}

// The mission as a tagline, or null. A course's mission can be a whole brief
// (prophetic-school's is a Markdown document with headings and bullets, seen on
// 2026-09-07) and a wall gets one sentence, so only a short plain line qualifies:
// no line breaks, no Markdown markers, at most 160 characters. Anything else
// leaves the slot empty for the owner to fill for this render.
export function missionTagline(mission: string | null): string | null {
  const line = mission?.trim() ?? "";
  if (!line || line.length > 160) return null;
  if (/[\r\n]/.test(line) || /[#*_`>[\]]/.test(line) || /^-\s/.test(line)) return null;
  return line;
}

function splitTitle(title: string, emphasis: PosterEdits["emphasis"]): PosterModel["title"] {
  if (!emphasis) return { before: title, em: "", after: "" };
  const start = Math.max(0, Math.min(emphasis.start, title.length));
  const end = Math.max(start, Math.min(emphasis.end, title.length));
  if (end === start) return { before: title, em: "", after: "" };
  return { before: title.slice(0, start), em: title.slice(start, end), after: title.slice(end) };
}

export function posterModel(
  { course, tenant, edits, shareUrl }: { course: PosterCourse; tenant: PosterTenant; edits: PosterEdits; shareUrl: string },
  t: PosterChrome,
): PosterModel {
  // The poster's chrome is in the Edition's language when the app ships that
  // chrome, else English, so no sheet mixes scripts by accident (story 4). Same
  // rule the Public link uses to adopt a locale.
  const locale = offeredLocale(course.lang) ?? DEFAULT_LOCALE;
  const tokens = tenant?.theme.light ?? DEFAULT_PALETTE;
  const tok = (name: string) => tokens[name] ?? DEFAULT_PALETTE[name]!;

  const paid = !!course.paywall;
  const facts: string[] = [];
  if (course.lessons.length > 0) facts.push(t("lessons", { n: course.lessons.length }));
  // The default site has no flags to refuse with; a tenant's flag gates the claim,
  // and so does the course's own Certificates setting.
  if ((tenant?.flags.certificates ?? true) && course.certificates !== false) facts.push(t("certificate"));
  facts.push(t("offline"));
  const defaultPoints = [0, 1, 2].map((i) => facts[i] ?? "");
  const pointSlots = defaultPoints.map((d, i) => (edits.points[i] ?? d).trim());

  // Language line: this Edition first, then English, then the rest by code as
  // the read returns them.
  const ordered = [
    ...course.languages.filter((l) => l.lang === course.lang),
    ...course.languages.filter((l) => l.lang !== course.lang && l.lang === "en"),
    ...course.languages.filter((l) => l.lang !== course.lang && l.lang !== "en"),
  ];
  const named = ordered.slice(0, 2).map((l) => l.native);
  const langs = ordered.length ? { count: ordered.length, named, more: ordered.length - named.length } : null;

  const tagline = edits.tagline !== null ? edits.tagline.trim() || null : missionTagline(course.mission);
  const title = edits.title?.trim() || course.title;

  return {
    locale,
    lang: course.lang,
    dir: isRtl(course.lang) ? "rtl" : "ltr",
    script: posterScript(course.lang),
    palette: {
      cream: tok("paper"),
      cream2: tok("hi"),
      navy: tok("accent"),
      navy2: tok("accent2"),
      gold: tok("gold"),
      slate: tok("soft"),
      card: tok("card"),
    },
    logoUrl: tenant ? tenant.logoUrl : DEFAULT_SITE_MARK,
    tenantName: tenant?.displayName ?? DEFAULT_SITE_NAME,
    tenantMotto: tenant?.motto ?? null,
    eyebrow: paid ? t("eyebrowPaid") : t("eyebrowFree"),
    title: splitTitle(title, edits.emphasis),
    titleLen: titleLen(title),
    tagline,
    points: pointSlots.filter(Boolean),
    pointSlots,
    defaultPoints,
    cta: { kicker: t("ctaKicker"), title: t("ctaTitle"), or: t("ctaOr") },
    shareUrl,
    host: new URL(shareUrl).host,
    price: course.paywall
      ? { label: priceLabel(course.paywall.amount, course.paywall.currency, locale), suffix: t("priceSuffix") }
      : null,
    langs,
  };
}
