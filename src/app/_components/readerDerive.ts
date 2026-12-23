// Pure derivations behind the Reader's sidebar and the course-index redirect.
// Extracted from the old monolithic Reader so the course layout, the sidebar,
// and the `/courses/[slug]` redirect can share one tested source of truth
// (ADR 0012). No React, no DOM — runs in the edge-runtime test environment.

import { LANG_KEY } from "./langKey";

type LessonLite = { key: string; seq: number; title: string };
type ProgressLite = { lessonKey: string; status: "opened" | "completed" };
type QuestionLite = { id: string; lessonKey: string; reply: string | null };

// The course-index redirect target: the first lesson. `listLessons` is
// seq-ascending and already drops superseded lessons, so the head is the start.
export function firstLessonKey(lessons: readonly LessonLite[]): string | null {
  return lessons[0]?.key ?? null;
}

// The course-index redirect URL: the resolved lesson path carrying the CURRENT
// query string through — dropping `purchase`/`mp` here would silently kill the
// payment-return banner (auth-first checkout). `lang` is replaced by the
// resolved Edition. An explicit "en" is KEPT (only null drops the param): an
// explicit lang pins the served Edition, and stripping "en" once let the
// resolver fall back from the paid English Edition to a free published one —
// the buyer lost the paygate entirely (see editionUrl.ts).
export function courseIndexRedirect(path: string, search: string, lang: string | null): string {
  const params = new URLSearchParams(search);
  params.delete("lang");
  if (lang) params.set("lang", lang);
  const qs = params.toString();
  return qs ? `${path}?${qs}` : path;
}

// Which Edition the course index opens in, null for no preference. The URL's own
// language wins; failing that, the active UI language when the course has that
// Edition; failing that, the last-used one on this device when the caller still
// holds it; otherwise plain English.
export function openingLang(
  lang: string | null,
  locale: string,
  header: { editions: readonly { lang: string }[] } | null,
  readStored: () => string | null = () => localStorage.getItem(LANG_KEY),
): string | null {
  if (lang || !header) return lang;
  const has = (l: string) => header.editions.some((e) => e.lang === l);
  if (locale !== "en" && has(locale)) return locale;
  let stored: string | null = null;
  try {
    stored = readStored();
  } catch {
    /* storage unavailable: fall through to English */
  }
  return stored && stored !== "en" && has(stored) ? stored : null;
}

// Where a link leads if it only swaps the pane of the course already open: to one
// of its Lessons or References, from its index, a Lesson or a Reference. Null for
// anything else, the manage page included (a different page on the server), and
// for a move within the page already showing, which is a scroll or a new language.
export function inCourseTarget(from: string, href: string): string | null {
  const at = new URL(from);
  const to = new URL(href, from);
  if (to.origin !== at.origin || to.pathname === at.pathname) return null;
  const open = /^\/courses\/([^/]+)(?:\/(?:lessons|references)\/[^/]+)?$/.exec(at.pathname)?.[1];
  const wanted = /^\/courses\/([^/]+)\/(?:lessons|references)\/[^/]+$/.exec(to.pathname)?.[1];
  return open && open === wanted ? to.pathname + to.search + to.hash : null;
}

// The Frontier: the highest-seq (last) lesson — the learner's leading edge.
// `isFrontier` styling and the "fire the next lesson" offer hang off this.
export function frontierKey(lessons: readonly LessonLite[]): string | null {
  return lessons[lessons.length - 1]?.key ?? null;
}

// The lesson immediately after `currentKey` in seq order, or null when the
// current key is the last (Frontier) or isn't found. `listLessons` is
// seq-ascending, so "next" is simply the following array entry. Powers the
// reader's "Next lesson →" navigation for read-only Viewers and Guests.
export function nextLessonKey(lessons: readonly LessonLite[], currentKey: string): string | null {
  const i = lessons.findIndex((l) => l.key === currentKey);
  if (i < 0 || i + 1 >= lessons.length) return null;
  return lessons[i + 1]!.key;
}

// The course-index resume target (open-to-last-completed): the lesson *after*
// the learner's last completed one — resume where they left off — for everyone,
// owner and Viewer alike. "Last completed" is the highest-seq lesson marked
// completed; `listLessons` is seq-ascending, so the last such entry wins. When
// they've completed the final lesson there's no successor, so the course is
// finished and they start over at lesson 1 (2026-09-21), rather than reopening
// the ending they've already read. A learner who reached the end with lessons
// skipped in the middle counts as finished too; the sidebar's ticks still show
// what they missed. When nothing is completed yet, start at lesson 1 as well.
// Completed keys not among the current lessons (a superseded or other-edition
// key) are ignored.
export function resumeLessonKey(
  lessons: readonly LessonLite[],
  progress: readonly ProgressLite[],
): string | null {
  const done = completedKeys(progress);
  let lastDoneKey: string | null = null;
  for (const l of lessons) if (done.has(l.key)) lastDoneKey = l.key;
  if (!lastDoneKey) return firstLessonKey(lessons);
  return nextLessonKey(lessons, lastDoneKey) ?? firstLessonKey(lessons);
}

// The welcome panel's "start here" lesson, for the signed-in reader and the
// Guest reader alike: the resume point, or (on a paid Edition, where everything
// past the free Preview is locked) the first lesson they can actually open.
// Never point at a door that won't open. Null when nothing is open.
export function welcomeStartLesson<L extends LessonLite & { locked?: boolean }>(
  lessons: readonly L[],
  progress: readonly ProgressLite[],
): L | null {
  const resumeKey = resumeLessonKey(lessons, progress);
  return lessons.find((l) => l.key === resumeKey && !l.locked) ?? lessons.find((l) => !l.locked) ?? null;
}

// Which nav item is active, read from the reader's path: whether it is a
// Reference, and the decoded key in its last segment. A query string, if the
// path carries one, is dropped first.
export function activeNavItem(pathname: string): { onReference: boolean; key: string } {
  return {
    onReference: pathname.includes("/references/"),
    key: decodeURIComponent((pathname.split("?")[0] ?? "").split("/").pop() ?? ""),
  };
}

// Where a lesson sits in its course, for the end-of-lesson offers (sign-up,
// Full course). `closing` is the lesson with no next one; `opening` is the first
// lesson when it is not also the closing one, so a one-lesson course shows only
// the closing offers. `nextKey` defaults to the list's own next lesson; a reader
// that is handed its next key from elsewhere passes that instead.
export function lessonEnds(
  lessons: readonly LessonLite[],
  lessonKey: string,
  nextKey: string | null = nextLessonKey(lessons, lessonKey),
): { opening: boolean; closing: boolean } {
  const closing = !nextKey;
  return { opening: lessons[0]?.key === lessonKey && !closing, closing };
}

// The lessonKeys the learner has completed, for the sidebar's ✓ ticks. "opened"
// is progress without completion, so it does not count as done.
export function completedKeys(progress: readonly ProgressLite[]): Set<string> {
  return new Set(progress.filter((p) => p.status === "completed").map((p) => p.lessonKey));
}

// Lesson titles are stored as "Title <em dash> subtitle"; chrome (sidebar rows,
// tabs, next-lesson cards) shows only the head. One place for every reader.
const TITLE_SEP = String.fromCharCode(8212);
export function lessonHeadTitle(title: string): string {
  return title.split(TITLE_SEP)[0]!.trim();
}


// Resolve an internal link clicked inside an artifact to the path the app should
// route to. Lessons author cross-links as the owner's `/courses/<slug>/…` routes
// (AUTHORING.md §5). A signed-in owner/viewer routes there directly; but a Guest
// on the public reader (`/share/<token>/…`) can't open `/courses/…`, so rewrite
// a `/courses/<slug>/(lessons|references)/<key>` target into the share context,
// preserving the artifact kind + key. Non-artifact or already-share paths pass
// through unchanged.

// Resolve an internal link clicked inside an artifact to the path the app should
// route to. Lessons author cross-links as the owner's `/courses/<slug>/…` routes
// (AUTHORING.md §5). A signed-in owner/viewer routes there directly; but a Guest
// on the public reader (`/share/<token>/…`) can't open `/courses/…`, so rewrite
// a `/courses/<slug>/(lessons|references)/<key>` target into the share context,
// preserving the artifact kind + key. Non-artifact or already-share paths pass
// through unchanged.
export function internalNavTarget(targetPath: string, currentPath: string): string {
  const share = currentPath.match(/^\/share\/([^/]+)/);
  if (!share) return targetPath;
  const m = targetPath.match(/^\/courses\/[^/]+\/(lessons|references)\/(.+)$/);
  return m ? `/share/${share[1]}/${m[1]}/${m[2]}` : targetPath;
}

// What a click on an internal artifact link resolves to. A lesson/reference
// cross-link is a `navigate` (SPA route, with the Guest share rewrite folded in);
// a Resource link (`/courses/<slug>/resources/<id>`, AUTHORING.md §5) is a
// `resource` carrying its id — opened against the reader's in-bundle Resource
// list rather than navigated, so the /share context never rewrites it (Resources
// are Topic-scoped, addressed by id). Only ever called for same-origin links.
export type ArtifactClick = { kind: "navigate"; path: string } | { kind: "resource"; id: string };

export function resolveArtifactClick(targetPath: string, currentPath: string): ArtifactClick {
  const res = targetPath.match(/^\/courses\/[^/]+\/resources\/(.+)$/);
  if (res) return { kind: "resource", id: res[1]! };
  return { kind: "navigate", path: internalNavTarget(targetPath, currentPath) };
}

// How a clicked Resource opens, matching the sidebar (ResourceItem): an uploaded
// Markdown file renders in the in-app dialog; everything else — a PDF, an image,
// an external URL — opens in a new tab. A `url` Resource is always a tab even if
// its address ends `.md`.
export function resourceOpenMode(filename: string, kind: "file" | "url"): "dialog" | "tab" {
  return kind === "file" && /\.(md|markdown)$/i.test(filename) ? "dialog" : "tab";
}

// The filename to store when the owner renames a Resource in the sidebar
// (2026-09-21). A Resource's filename is a display label everywhere except
// `resourceOpenMode` above, which reads its extension to decide whether the row
// opens the Markdown dialog or a new tab, so the original extension is carried
// onto the new name unless the owner typed it themselves. Null means "nothing to
// save": a blank name, or a name that lands back on the one already stored.
export function renamedFilename(current: string, next: string): string | null {
  const name = next.trim();
  if (!name) return null;
  const ext = current.match(/\.[A-Za-z0-9]+$/)?.[0] ?? "";
  const full = ext && !name.toLowerCase().endsWith(ext.toLowerCase()) ? `${name}${ext}` : name;
  return full === current ? null : full;
}

// What a clicked Resource link actually opens, resolved against the Resource list
// the reader already holds (freshly-signed urls, never a baked-in expiring one).
// Null is the graceful no-op (rich-media/11): the id isn't in the bundle because
// it's withheld on a paid Preview or the Resource was deleted, the reader holds no
// list yet, or the blob URL hasn't landed. Callers do nothing on null — no
// navigation, no error, no console noise.
type ResourceLite = { id: string; filename: string; kind: "file" | "url"; url: string | null };

export function resourceTarget(
  resources: readonly ResourceLite[] | undefined,
  id: string,
): { mode: "dialog" | "tab"; filename: string; url: string } | null {
  const r = resources?.find((x) => x.id === id);
  if (!r?.url) return null;
  return { mode: resourceOpenMode(r.filename, r.kind), filename: r.filename, url: r.url };
}

// The target glossary card id from a URL hash (reference-cards/02). A Lesson
// deep-links to a card as `…/references/<key>#<cardId>`; the reference reader
// forwards this id to the iframe bridge to scroll + flash it. Strips the leading
// `#`, decodes percent-encoding, and returns null for an empty/absent hash so the
// reader treats "no fragment" and "unknown card" alike (a graceful no-op).
export function cardIdFromHash(hash: string): string | null {
  const raw = hash.replace(/^#/, "").trim();
  if (!raw) return null;
  try {
    return decodeURIComponent(raw) || null;
  } catch {
    return raw || null;
  }
}

// The shareable snippet for a glossary card (reference-cards/03): the term + its
// definition, then a branded CTA line and the public course link. Composed in one
// pure place so the format is testable and identical for the clipboard copy and the
// native share sheet. `brand` is the tenant's display name; `url` the course's
// public `/share/<token>` page (publicCourseUrl). Whitespace in term/definition is
// collapsed (the iframe hands us raw textContent, which carries authored newlines).
export function composeCardShare(input: {
  term: string;
  definition: string;
  courseTitle: string;
  brand: string;
  url: string;
}): string {
  const term = input.term.replace(/\s+/g, " ").trim();
  const definition = input.definition.replace(/\s+/g, " ").trim();
  const head = definition ? `📖 ${term}\n${definition}` : `📖 ${term}`;
  return `${head}\n\nLearn ${input.courseTitle.trim()} on ${input.brand.trim()} →\n${input.url}`;
}


// The Edition an in-place edit must be aimed at: the one the server actually
// SERVED (`courseHeader.lang`), never the URL's `?lang`.
//
// They differ whenever the served Edition came from the resolver's fallback
// rather than the URL, and that is the normal first visit for exactly the person
// per-Edition editing exists for. A Dutch Editor holds only `nl`: `nl` is not an
// app locale, so the course-index redirect cannot pre-fill `?lang=nl` from the
// UI language, and on a first visit nothing is in localStorage either. So she
// lands on a lang-less URL, the resolver serves her the one Edition she holds,
// and the server sets `canEdit` true against `nl`. A client keying off the URL
// would read that as the English source, aim `editReference` / `editLesson` at
// it, and get a bare save failure from the upload guard (she holds no `en`
// share). Keying off the header makes the client agree with the server by
// construction, since `canEdit` is computed against this very language.
//
// `headerLang` is undefined only while that query is in flight; the URL is the
// stopgap for that beat, and English the last resort.

// The Edition an in-place edit must be aimed at: the one the server actually
// SERVED (`courseHeader.lang`), never the URL's `?lang`.
//
// They differ whenever the served Edition came from the resolver's fallback
// rather than the URL, and that is the normal first visit for exactly the person
// per-Edition editing exists for. A Dutch Editor holds only `nl`: `nl` is not an
// app locale, so the course-index redirect cannot pre-fill `?lang=nl` from the
// UI language, and on a first visit nothing is in localStorage either. So she
// lands on a lang-less URL, the resolver serves her the one Edition she holds,
// and the server sets `canEdit` true against `nl`. A client keying off the URL
// would read that as the English source, aim `editReference` / `editLesson` at
// it, and get a bare save failure from the upload guard (she holds no `en`
// share). Keying off the header makes the client agree with the server by
// construction, since `canEdit` is computed against this very language.
//
// `headerLang` is undefined only while that query is in flight; the URL is the
// stopgap for that beat, and English the last resort.
export function editionToEdit(headerLang: string | undefined, urlLang: string | null): string {
  return headerLang ?? urlLang ?? "en";
}

// The caller's Progress list after a `setProgress` write, applied locally
// (perceived-performance ticket 04). This is the optimistic update's whole
// brain, kept pure and tested here rather than inline in the reader.
//
// **It is a MIRROR of `convex/capture.ts` setProgress, and the mirroring is the
// point.** An optimistic update that disagrees with the server paints one thing
// on the click and something else a round trip later, which is a worse
// experience than the delay it set out to remove. Two rules, both the server's:
//
//   - **Never downgrade `completed` to `opened`.** The reader writes `opened` on
//     every mount, including when re-opening a lesson already finished, and the
//     server explicitly refuses to walk that back. Without this line, revisiting
//     a completed lesson would visibly un-tick it in the sidebar and then re-tick
//     it when the server answered.
//   - **A lesson with no row yet gets one**, rather than the write being lost
//     until the server replies.
//
// If the server's rule changes, this changes in the same commit.
export function applyProgress(
  current: readonly ProgressLite[],
  lessonKey: string,
  status: "opened" | "completed",
): ProgressLite[] {
  const existing = current.find((p) => p.lessonKey === lessonKey);
  if (!existing) return [...current, { lessonKey, status }];
  if (existing.status === "completed") return [...current];
  return current.map((p) => (p.lessonKey === lessonKey ? { lessonKey, status } : p));
}
