"use client";

import { useConvex, useMutation } from "convex/react";
import { useQuery } from "~/lib/useQuery";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { api } from "../../../convex/_generated/api";
import { Brand } from "./Brand";
import dynamic from "next/dynamic";
import { Icon } from "./icons";
import { NavItem } from "./NavItem";
import { ReadingLanguage } from "./ReadingLanguage";
import { useEditionLang, withLang } from "./editionUrl";
import { type CourseMoves, CourseMovesContext } from "./CourseLink";
import { warmLesson, warmReference } from "./courseWarm";
import { ResourceItem } from "./ResourceItem";
import { useTheme } from "./ThemeContext";
import { useHideOnScroll } from "./useHideOnScroll";
import { useResourceUpload } from "./useResourceUpload";
import { refusalMessage } from "./mutationRun";
import { useSheetDrag } from "./useSheetDrag";
import { activeNavItem, completedKeys, frontierKey, lessonHeadTitle, nextLessonKey, welcomeStartLesson } from "./readerDerive";
import { Welcome, useWelcomeDismissed } from "./Welcome";
import { latchFirstOpen, welcomeVariant } from "./welcomeDerive";

// Renders on a completed course only, so an unfinished one never loads the
// certificate code.
const CompletionCelebration = dynamic(() => import("./Certificate").then((m) => m.CompletionCelebration), {
  ssr: false,
});

// Course-scoped state shared from the course layout down to the Lesson page
// (ADR 0012, narrowed by ADR 0036). The sidebar (rendered here) reads the
// per-course queries directly; the page reaches back for `frontierKey` (is this
// the Frontier?) and the access flags.
//
// **The seen set is gone** (2026-09-08, ticket 33). ADR 0012 gave this context a
// notification-dot seen set as its reason for existing; the dots were never
// built, and the set was loaded, composed and persisted for a renderer that does
// not exist. ADR 0036 supersedes that half; URL-addressability is untouched.
type CourseCtx = {
  frontierKey: string | null;
  // False for a read-only Viewer (a Topic shared with them): the reader then
  // hides every write control. Defaults false while access is still loading, so
  // a Viewer never sees a control flash before it's hidden.
  canWrite: boolean;
  // Whether the caller may make the in-place prose edits on the SERVED Edition
  // (ADR 0020): the owner, or an Editor of this language. Distinct from
  // `canWrite` — an Editor is a Viewer for everything else (quiz, questions,
  // authoring stay owner-only) but sees the hover-pencil. Server-computed;
  // defaults false while the header loads so the pencil never flashes.
  canEdit: boolean;
  // True once the Topic is `completed` (ADR 0015): the reader stops offering
  // "Generate next lesson". Defaults false while the header is still loading.
  completed: boolean;
  // The lesson after the given one in seq order (null on the last / unknown).
  // Powers the Viewer's "Next lesson →" link in place of write controls.
  nextKey: (lessonKey: string) => string | null;
  // The served Edition's text direction + language (course-translation), from the
  // header. Threaded to the artifact iframe so a translated Edition renders
  // RTL/localised. Defaults to ltr/en while the header is still loading.
  dir: "ltr" | "rtl";
  contentLang: string;
};
const Ctx = createContext<CourseCtx | null>(null);

export function useCourse(): CourseCtx {
  const c = useContext(Ctx);
  if (!c) throw new Error("useCourse must be used within CourseShell");
  return c;
}

// The course layout: a persistent sidebar (Lessons/References/Resources) plus the
// artifact pane (`children`). Mounted once per course — moving between Lessons
// swaps only `children`, so the queries below run once and the sidebar never
// remounts. Fixed by `slug` from the URL.
export function CourseShell({ slug, children }: { slug: string; children: React.ReactNode }) {
  // One viewable query carries both the title (a Viewer's owner-only `listTopics`
  // never includes a shared Topic) and the caller's role. Owners can write;
  // Viewers get a read-only reader.
  // The Edition being read (course-translation): `?lang` from the URL, threaded
  // into every content query so the sidebar + nav follow the chosen language.
  // Progress is language-agnostic, so `myProgress` never takes `lang`.
  const t = useTranslations("Reader");
  // "Manage course" is the manage shell's own heading; the sidebar link into it
  // reuses that string rather than minting a second name for one destination.
  const te = useTranslations("Editions");
  const lang = useEditionLang();
  const header = useQuery(api.content.reader.courseHeader, { topicSlug: slug, lang: lang ?? undefined });
  const canWrite = header?.role === "owner";
  const canEdit = header?.canEdit ?? false;
  const courseCompleted = header?.status === "completed";
  const pathname = usePathname();
  const isManage = pathname.endsWith("/manage");
  const searchParams = useSearchParams();
  // The card buyer's return marker: PayFast sends them back with
  // `?purchase=return&mp=<intent token>`, carried through the CourseIndex redirect.
  const purchaseToken = searchParams.get("purchase") === "return" ? searchParams.get("mp") : null;
  const [menuOpen, setMenuOpen] = useState(false);
  const navHidden = useHideOnScroll();
  // The mobile drawer's gesture and motion (useSheetDrag, fluid-interface 03):
  // 1:1 under the finger, on a spring otherwise, open and close along the same
  // path, the scrim's opacity tied to the sheet's position. Shared verbatim with
  // the Guest reader.
  const sheet = useSheetDrag(menuOpen, setMenuOpen);

  const lessons = useQuery(api.content.reader.listLessons, { topicSlug: slug, lang: lang ?? undefined });
  const references = useQuery(api.content.reader.listReferences, { topicSlug: slug, lang: lang ?? undefined });
  const progress = useQuery(api.capture.myProgress, { topicSlug: slug });
  // `myQuestions` was subscribed here for the seen set alone, so deleting the
  // dead dot machinery takes a whole live subscription out of the shell with it
  // (ticket 33). The question box subscribes it where it is actually rendered.

  // Paid marketplace (ADR 0016): WHICH items are locked is the server's call —
  // `listLessons`/`listReferences` carry a per-item `locked` from the same rule
  // the body reads apply, so the nav never re-derives it from
  // `paywall.previewKey` (architecture-deepening/03). `preview` is only used to
  // decide whether the paygate is on show at all: it badges the one unlocked
  // Lesson "Free", which is meaningless to a caller who holds the Edition.
  const preview = header?.role === "preview";

  // The first-open welcome panel (welcome/01): shown when the caller has no
  // progress at all on this course *and* the course has lessons to orient them
  // around — a course still being generated gets no panel. Latched, because
  // rendering a lesson writes an `opened` row (ArtifactView) and progress is a live
  // query — an unlatched check would tear the panel away a beat after it appeared,
  // and on a brand-new course it would pop the panel open the moment lesson 1 lands.
  const [firstOpen, setFirstOpen] = useState<boolean | null>(null);
  // The payment acknowledgement gets its own dismissal scope, keyed on the intent
  // token (ywampotch-launch 17). Dismissal is per-tab-session, and buying happens
  // inside one session: a preview reader who dismissed the orientation panel before
  // clicking Unlock would otherwise come back from PayFast to a panel already
  // marked dismissed — the exact silence this ticket exists to end. One token, one
  // purchase, one dismissal.
  const [dismissed, dismiss] = useWelcomeDismissed(purchaseToken ? `${slug}:paid:${purchaseToken}` : slug);
  useEffect(() => {
    setFirstOpen((prev) => latchFirstOpen(prev, progress, lessons?.length));
  }, [progress, lessons]);

  const completed = completedKeys(progress ?? []);
  const frontier = frontierKey(lessons ?? []);
  const nextKey = useCallback((lessonKey: string) => nextLessonKey(lessons ?? [], lessonKey), [lessons]);

  const convex = useConvex();
  const moves = useMemo<CourseMoves>(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    return {
      viaServer: isManage,
      warm: (href) => {
        clearTimeout(timer);
        // A short wait, so a pointer passing over the list does not load all of it.
        timer = setTimeout(() => {
          const to = new URL(href, window.location.href);
          const { onReference, key } = activeNavItem(to.pathname);
          const load = onReference ? warmReference : warmLesson;
          load(convex, slug, key, to.searchParams.get("lang") ?? undefined);
        }, 50);
      },
    };
  }, [convex, slug, isManage]);

  // The welcome panel's "start here" lesson: the caller's resume point, or — on a
  // paid Edition, where everything past the free Preview is locked — the first
  // lesson they can actually open. Never point at a door that won't open.
  const startLesson = welcomeStartLesson(lessons ?? [], progress ?? []);

  // Which nav item is active, read from the URL.
  const { onReference: isRef, key: activeKey } = activeNavItem(pathname);

  // The payment-return landing (ywampotch-launch 17): `checkoutStatus` is reactive
  // off the intent token, so an in-flight ITN resolves itself in place — no refresh.
  // Both payment states are variants of the welcome panel rather than a banner
  // beside it: one surface owns this moment. No timeout/failure branch (ponytail:
  // the verified norm is seconds; support owns the freak case).
  const checkout = useQuery(api.market.checkoutStatus, purchaseToken ? { mPaymentId: purchaseToken } : "skip");
  const variant = welcomeVariant({ purchaseToken, checkout, firstOpen, dismissed, onReference: isRef });

  // Selecting a Lesson/Reference navigates; close the mobile drawer when the route
  // changes. Keyed on the route so tapping Resource uploads/links doesn't close it.
  useEffect(() => setMenuOpen(false), [pathname]);

  return (
    <Ctx.Provider
      value={{
        frontierKey: frontier,
        canWrite,
        canEdit,
        completed: courseCompleted,
        nextKey,
        dir: header?.dir ?? "ltr",
        contentLang: header?.lang ?? "en",
      }}
    >
      <CourseMovesContext.Provider value={moves}>
      <div className="flex min-h-dvh flex-col md:h-screen md:flex-row md:overflow-hidden">
        {/* Mobile top bar: a back arrow out to the library, then the hamburger
            that opens the lesson selector. Slides away on scroll-down for a
            fuller-screen read (useHideOnScroll). The arrow came back on
            2026-09-18 (fluid-interface 08): the Home tab is a long way from the
            top of the screen and reads as "app home", not "out of this course",
            and the Guest reader has carried this arrow all along. Both the
            hamburger and the course title open the lesson drawer. All three fit
            one row at 360px (two 34px icon buttons, a 200px-capped title). */}
        <header
          // Reduced motion (fluid-interface 05): a cross-fade rather than a slide.
          className={`chrome chrome--top chrome--solid sticky top-0 z-30 flex h-12 shrink-0 items-center gap-3 px-3 transition-transform duration-300 motion-reduce:translate-y-0 motion-reduce:transition-opacity md:hidden ${
            navHidden ? "-translate-y-full motion-reduce:pointer-events-none motion-reduce:opacity-0" : "translate-y-0"
          }`}
        >
          <Link
            href="/"
            aria-label={t("backToCoursesLabel")}
            title={t("backToCoursesLabel")}
            className="press rounded-lg p-1.5 text-soft hover:bg-hi hover:text-accent"
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <line x1="19" y1="12" x2="5" y2="12" />
              <polyline points="12 19 5 12 12 5" />
            </svg>
          </Link>
          <button
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-label={t("lessons")}
            aria-expanded={menuOpen}
            className="rounded-lg p-1.5 text-soft hover:bg-hi hover:text-accent"
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <line x1="4" y1="7" x2="20" y2="7" />
              <line x1="4" y1="12" x2="20" y2="12" />
              <line x1="4" y1="17" x2="20" y2="17" />
            </svg>
          </button>
          <button
            onClick={() => setMenuOpen((prev) => !prev)}
            className="flex items-center gap-1.5 text-base font-semibold tracking-tight text-accent hover:text-accent/80"
          >
            <span className="truncate max-w-[200px]">{header?.title ?? "…"}</span>
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              className={`transition-transform duration-200 motion-reduce:transition-none ${menuOpen ? "rotate-180" : ""}`}
            >
              <polyline points="6 9 12 15 18 9" />
            </svg>
          </button>
        </header>

        {/* The scrim stays mounted for as long as the sheet is open or moving;
            its opacity is painted by the sheet's spring each frame (0 hidden,
            0.4 at rest) rather than the scrim popping in and out. */}
        {sheet.scrimMounted && (
          <div ref={sheet.scrimRef} onClick={() => setMenuOpen(false)} aria-hidden className="fixed inset-0 z-30 bg-black md:hidden" />
        )}

        {/* `pb-[5.75rem]` is the fix for the tail the app tab bar was eating
            (2026-08-24): the drawer is `fixed bottom-0`, the bar is a fixed
            4.75rem on top of it, so without that padding the last rows of the
            list (Resources, and whatever is pinned below it) were unreachable at
            any scroll position. A phone screenshot of it cut off is what
            reported this. `max-h-[80vh]` stays: the drawer is a sheet over the
            lesson, not a full-screen takeover.
            Below `md` the sheet's transform is owned by useSheetDrag, written
            inline each frame; `translate-y-full` is only the parked, shut
            position (and the pre-hydration paint). No CSS transition: the spring
            is the motion. */}
        <aside
          ref={sheet.sheetRef}
          className="fixed bottom-0 inset-x-0 z-40 flex max-h-[80vh] translate-y-full flex-col overflow-y-auto overscroll-y-none border-t border-line rounded-t-2xl bg-paper p-4 pb-[5.75rem] md:static md:z-auto md:w-64 md:h-auto md:border-e md:border-t-0 md:rounded-t-none md:translate-y-0 md:max-h-none md:p-4"
        >
          {/* Drawer handle for mobile. Draggable as it looks (2026-08-24): the
              handle used to be decoration, so pulling the sheet down did nothing
              and the only ways to shut it were the scrim and the hamburger. The
              pointer handlers live on this generous hit area rather than the
              whole aside, which is the scroll container for the lesson list. */}
          <div
            {...sheet.handle}
            className="-mt-1 mb-2.5 flex shrink-0 cursor-grab touch-none justify-center py-2 active:cursor-grabbing md:hidden"
          >
            <span aria-hidden className="h-1.5 w-12 rounded-full bg-line" />
          </div>

          {/* The brand lockup, mirroring PublicReader's sidebar (ywampotch-launch
              01). This was the last chrome surface with no brand mark at all: a
              tenant learner signed in off a branded landing page and read the
              course under an unbranded frame, immediately before being asked to
              pay. Desktop only since 2026-08-24: on a phone the drawer is the
              lesson list and nothing else, so the course title leads it and the
              tenant mark stays on the surfaces that have room for it. */}
          <Link
            href="/"
            aria-label={t("backToCoursesLabel")}
            title={t("backToCoursesLabel")}
            className="mb-3 hidden shrink-0 hover:opacity-80 md:block"
          >
            <Brand className="h-8 w-auto max-w-40 object-contain" />
          </Link>

          {/* Desktop only: on a phone, Home is a tab. Sign out left this row on
              2026-09-21. /settings carries it, one tab away, and in the reader
              sidebar it sat beside "Courses" as if the two were peers. */}
          <div className="mb-2 hidden items-center justify-between gap-2 md:flex">
            <Link
              href="/"
              className="hidden md:flex -ms-1 items-center gap-1 rounded-lg px-1.5 py-1 text-sm text-soft transition-colors hover:bg-hi hover:text-accent"
              aria-label={t("backToCoursesLabel")}
            >
              <span aria-hidden className="inline-block rtl:-scale-x-100">←</span> {t("backToCourses")}
            </Link>
          </div>
          {/* The served Edition's title. Fixing it (and the mission) lives in
              Course settings → Details, which follows the Edition being viewed
              (edition-title-edit 02). */}
          <h1 className="mb-4 truncate text-lg font-semibold tracking-tight text-accent">{header?.title ?? "…"}</h1>

          <nav className="flex flex-col gap-1">
            {/* The reading language, first thing in the list (2026-08-24). See
                ReadingLanguage for why it is here and not on the Home card. */}
            {header && header.editions.length > 1 && (
              <ReadingLanguage editions={header.editions} current={header.lang} />
            )}
            <p className="px-2 pt-2 text-xs font-semibold uppercase tracking-wider text-accent2">{t("lessons")}</p>
            {lessons?.length === 0 && (
              <p className="px-2 text-sm text-soft">{canWrite ? t("preparingFirstLesson") : t("noLessonsPublished")}</p>
            )}
            {lessons?.map((l) => (
              <NavItem
                key={l.key}
                href={withLang(`/courses/${slug}/lessons/${l.key}`, lang)}
                active={!isRef && activeKey === l.key}
                done={completed.has(l.key)}
                locked={l.locked}
                free={preview && !l.locked}
              >
                {l.seq}. {lessonHeadTitle(l.title)}
              </NavItem>
            ))}

            <p className="px-2 pt-4 text-xs font-semibold uppercase tracking-wider text-accent2">{t("references")}</p>
            {references?.map((r) => (
              <NavItem
                key={r.key}
                href={withLang(`/courses/${slug}/references/${r.key}`, lang)}
                active={isRef && activeKey === r.key}
                locked={r.locked}
              >
                {r.title}
              </NavItem>
            ))}

            <ResourcesSection topicSlug={slug} canWrite={canWrite} />

            {/* The owner's door to /courses/<slug>/manage, at the foot of the
                nav (2026-09-21). That route already renders inside this very
                sidebar, but the only way into it was the course card's kebab
                back on Home, so an owner reading a lesson had to leave the
                course to change anything about it. Owner-only, and it carries
                no ?lang: the manage shell picks its own edition. */}
            {canWrite && (
              <Link
                href={`/courses/${slug}/manage`}
                className={`mt-4 flex items-center gap-2 rounded-lg border border-line px-2.5 py-2.5 text-sm transition-colors md:py-1.5 ${
                  isManage ? "border-accent bg-accent text-white" : "text-soft hover:bg-hi hover:text-accent"
                }`}
              >
                <Icon name="sliders" className="h-4 w-4 shrink-0" />
                {te("manageCourse")}
              </Link>
            )}
          </nav>

          {/* On a phone the drawer is the lesson list, the reading language and
              nothing else. Light/Dark is desktop-only here because on mobile it
              lives on /settings under Appearance (a tab away), and the Edition
              switcher that used to sit in this spot moved to the TOP of the nav
              above, where a thumb can actually reach it (2026-08-24). */}
          <div className="mt-auto hidden flex-col gap-2 pt-2 md:flex">
            <ThemeToggle />
          </div>
        </aside>

        <section className="flex min-w-0 flex-1 flex-col md:overflow-hidden md:p-4">
          {/* The one panel that owns the opening moment (welcome/01, reshaped by
              ywampotch-launch 17): first-open orientation, or the card buyer's
              payment acknowledgement — `welcomeVariant` picks, and the purchase
              wins. Orientation is lessons-only (someone deep-linking to a Reference
              is looking something up); the acknowledgement isn't, because it's a
              receipt, not orientation. The portal link is a plain "/" here: this
              route's layout bounces to the course's canonical host (ADR 0022 §3),
              so "/" already IS its tenant's front door. (The Guest reader has no
              such bounce, hence tenantHomeHref there.) */}
          {variant && header && (
            <Welcome
              course={header.title}
              lessonCount={lessons?.length ?? 0}
              mission={header.mission}
              lessons={lessons?.map((l) => ({ seq: l.seq, title: l.title, minutes: l.minutes, hasAudio: l.hasAudio }))}
              next={startLesson && { seq: startLesson.seq, title: startLesson.title, href: withLang(`/courses/${slug}/lessons/${startLesson.key}`, lang) }}
              homeHref="/"
              onDismiss={dismiss}
              purchase={variant === "first-open" ? null : { confirmed: variant === "purchase-complete" }}
            />
          )}
          {/* The desktop pane's scroller. Everything under this layout, the
              lesson reader and the manage route alike, used to sit in an
              `md:overflow-hidden` section with no scroller of its own, so on
              desktop a page taller than the viewport was simply clipped: the
              manage route's Dashboard tab could not be scrolled to at all
              (2026-09-08). The reader's own columns scroll internally, so this
              only ever engages for the pages that don't. */}
          <div className="flex min-h-0 flex-1 flex-col md:overflow-y-auto">{children}</div>
        </section>
      </div>
      </CourseMovesContext.Provider>
      {/* Completion celebration (ADR 0015): fires once per device when the caller
          is newly eligible or just-earned on a completed course — owner or Viewer.
          Mounted once per course here (not per lesson), so it never re-triggers on
          lesson switches. */}
      {courseCompleted && <CompletionCelebration topicSlug={slug} />}
    </Ctx.Provider>
  );
}

// Light/Dark toggle pinned (with the Edition switcher) to the bottom of the
// sidebar (ADR 0011). The `mt-auto` that pins the group lives on the wrapper.
function ThemeToggle() {
  const tc = useTranslations("Common");
  const { theme, toggle } = useTheme();
  const dark = theme === "dark";
  return (
    <button
      onClick={toggle}
      aria-label={dark ? tc("themeToLight") : tc("themeToDark")}
      className="flex items-center justify-between gap-2 rounded-lg border border-line px-3 py-2 text-sm text-soft transition-colors hover:bg-hi hover:text-accent"
    >
      <span>{dark ? tc("darkMode") : tc("lightMode")}</span>
      <Icon name={dark ? "moon" : "sun"} className="h-4 w-4" />
    </button>
  );
}

// The active Topic's Resources — files (PDF or Markdown, uploaded) and links —
// each opening in a new tab. Add more by uploading a file or pasting a link.
function ResourcesSection({ topicSlug, canWrite }: { topicSlug: string; canWrite: boolean }) {
  const t = useTranslations("Reader");
  const ta = useTranslations("Artifact");
  const resources = useQuery(api.resources.listResources, { topicSlug });
  const renameResource = useMutation(api.resources.renameResource);
  const { uploadFile, addLink } = useResourceUpload();
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [linkDraft, setLinkDraft] = useState("");
  const [adding, setAdding] = useState(false);

  // A failed upload used to reset the button and say nothing (fluid-interface 01);
  // the PUT throws locally with a localised message, so show it under the buttons.
  const [uploadError, setUploadError] = useState<string | null>(null);
  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setUploadError(null);
    try {
      await fn();
    } catch (e) {
      setUploadError(refusalMessage(e, ta("uploadFailed")));
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  // Open by default (editing-obviousness unit 3): the Resources a course carries
  // were invisible behind a collapsed summary nobody opened. Still collapsible,
  // and deliberately NOT persisted anywhere.
  return (
    <details className="group mt-1" open>
      <summary className="flex cursor-pointer list-none items-center justify-between rounded-lg px-2 pt-4 pb-2 text-xs font-semibold uppercase tracking-wider text-accent2 hover:text-accent [&::-webkit-details-marker]:hidden">
        {t("resources")}
        <svg
          aria-hidden
          className="me-1 transition-transform duration-200 motion-reduce:transition-none group-open:rotate-180"
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </summary>
      <div className="flex flex-col gap-1">
        {resources?.length === 0 && <p className="px-2 text-sm text-soft">{t("noResources")}</p>}
        {resources?.map((r) => (
          <ResourceItem
            key={r.id}
            resource={r}
            // Owner-only: a Viewer reads the list, and the pencil is absent for them.
            onRename={canWrite ? (filename) => run(async () => void (await renameResource({ topicSlug, resourceId: r.id, filename }))) : undefined}
          />
        ))}

        {/* Add controls are owner-only; a Viewer sees the list but can't add. */}
        {canWrite && (
          <>
            <input
              ref={inputRef}
              type="file"
              accept=".pdf,.md,.markdown,application/pdf,text/markdown"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void run(() => uploadFile(topicSlug, file));
              }}
            />
            {adding ? (
              <form
                className="mt-1 flex gap-1"
                onSubmit={(e) => {
                  e.preventDefault();
                  const link = linkDraft.trim();
                  if (!link) return;
                  setLinkDraft("");
                  setAdding(false);
                  void run(() => addLink(topicSlug, link));
                }}
              >
                <input
                  autoFocus
                  value={linkDraft}
                  onChange={(e) => setLinkDraft(e.target.value)}
                  placeholder={t("linkPlaceholder")}
                  className="min-w-0 flex-1 rounded-lg border border-line bg-card px-2 py-1 text-sm focus:border-gold focus:outline-none"
                />
                <button type="submit" className="rounded-lg bg-accent2 px-2 py-1 text-xs text-white">{t("add")}</button>
              </form>
            ) : (
              <div className="mt-1 flex gap-2">
                <button
                  onClick={() => inputRef.current?.click()}
                  disabled={busy}
                  className="flex-1 rounded-lg border border-dashed border-line px-2.5 py-2.5 text-start text-sm text-soft hover:bg-hi disabled:opacity-60 md:py-1.5"
                >
                  {busy ? t("working") : `+ ${t("uploadFile")}`}
                </button>
                <button
                  onClick={() => setAdding(true)}
                  disabled={busy}
                  className="rounded-lg border border-dashed border-line px-3 py-2.5 text-sm text-soft hover:bg-hi disabled:opacity-60 md:py-1.5"
                >
                  + {t("addLink")}
                </button>
              </div>
            )}
            {uploadError && <p className="mt-2 text-xs text-danger">{uploadError}</p>}
          </>
        )}
      </div>
    </details>
  );
}
