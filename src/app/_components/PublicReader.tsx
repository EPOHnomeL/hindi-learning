"use client";

import { useQuery } from "~/lib/useQuery";
import { useConvexAuth } from "convex/react";
import { type FunctionReturnType } from "convex/server";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api } from "../../../convex/_generated/api";
import { langInfo, nonSourceEditionName } from "../../../convex/languages";
import { Frame, useCardTarget } from "./ArtifactView";
import { useContentHtml } from "./contentCache";
import { NarrationDock, useLessonNarration } from "./LessonNarration";
import { Brand } from "./Brand";
import { checkoutLink, useEditionLang } from "./editionUrl";
import { guestArgs, guestHref, guestRoute, guestScope, type GuestPreload, type GuestSource } from "./guestSource";
import { LessonFootCard } from "./LessonFoot";
import { FinishCard, FullCourseCard, FullCourseHint, SignUpCard } from "./CourseInvite";
import { readCarry } from "./guestCarry";
import { NavItem } from "./NavItem";
import { Markdown } from "./MarkdownView";
import { LockedPane, Paygate } from "./Paygate";
import { ResourceItem } from "./ResourceItem";
import { SignIn } from "./SignIn";
import { useTheme } from "./ThemeContext";
import { CourseSkeleton, ReaderSkeleton } from "./ui";
import { useHideOnScroll } from "./useHideOnScroll";
import { useSheetDrag } from "./useSheetDrag";
import { activeNavItem, firstLessonKey, lessonEnds, lessonHeadTitle, nextLessonKey, welcomeStartLesson } from "./readerDerive";
import { useStoredSet } from "./useStoredSet";
import { Welcome, useWelcomeDismissed } from "./Welcome";
import { guestProgress, latchFirstOpen } from "./welcomeDerive";
import { tenantHomeHref, type TenantSlug } from "~/lib/tenant";

// Two public entrances render this reader (guestSource.ts, 2026-09-08):
// `/share/<token>`, the bearer-token link, and `/courses/<slug>`, the course's
// own URL, which serves it to a signed-out visitor when the Edition is published
// AND priced. The second is the same reader on a prettier link: the free Preview
// plus the paygate. Everything below is entrance-agnostic and takes a
// `GuestSource`; only the query args, the hrefs and the storage scope differ.
//
// The Guest reader (issue 07 / ADR 0013): the read-only view an
// anonymous Guest sees. It mirrors the authed reader's shape but reaches data
// through the token (api.public.*), shows no write controls, and has no auth
// chrome (no sign-out, no "Courses"). The lesson iframe stays interactive so a
// Guest can self-check quizzes; nothing is recorded.

type GuestCourse = NonNullable<FunctionReturnType<typeof api.public.publicCourse>>;

// A Guest has no account, so their Progress can't be stored server-side. Instead
// the sidebar's ✓ ticks live in localStorage, per device and per Public link
// token, and are set when the Guest presses "Next lesson".
const DONE_KEY = "hindi:guest-done";

// The course bundle + token, plus the Guest's per-device completed set, fetched/
// loaded once in the layout and read by the panes.
type GuestCtx = {
  src: GuestSource;
  course: GuestCourse;
  initialLesson: GuestPreload["lesson"];
  completed: ReadonlySet<string>;
  markComplete: (lessonKey: string) => void;
};
const Ctx = createContext<GuestCtx | null>(null);
function useGuestCourse() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useGuestCourse must be used within PublicCourseShell");
  return c;
}

function Centered({ children }: { children: React.ReactNode }) {
  return <p className="p-8 text-center text-soft">{children}</p>;
}

// The persistent sidebar + pane shell, fixed by the URL token. Fetches the
// course bundle once; an unknown/revoked token renders a friendly dead-end.
//
// `preloaded` is the same bundle fetched on the server (lib/guestPreload.ts), so the shell is in the HTML and does not wait for JS and the Convex socket. The
// live subscription replaces it when it lands, so a revoke still reaches the Guest.
export function PublicCourseShell({
  src,
  preloaded,
  children,
}: {
  src: GuestSource;
  preloaded?: GuestPreload;
  children: React.ReactNode;
}) {
  const t = useTranslations("Reader");
  const live = useQuery(api.public.publicCourse, guestArgs(src));
  // The Guest's per-device state is scoped to the Edition they are reading, on
  // whichever entrance they came in by (guestSource.ts).
  const scope = guestScope(src);
  const initial = preloaded?.scope === scope ? preloaded : undefined;
  const course = live === undefined ? initial?.course : live;
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const navHidden = useHideOnScroll();
  useEffect(() => setMenuOpen(false), [pathname]);
  // The same drawer gesture as the authed reader (useSheetDrag, fluid-interface
  // 03): until 2026-09-18 this reader drew a handle with no handlers.
  const sheet = useSheetDrag(menuOpen, setMenuOpen);

  // The Guest's completed lessons (per device, per token). Loaded from localStorage
  // on mount; `markComplete` adds one and persists. No account, so this is all
  // client-side.
  // Keyed by Public-link scope, so a different link is a different set.
  // `loaded` is why the hook exposes it: the welcome panel turns on an EMPTY
  // completed set, and the set is empty before localStorage has been read, so
  // without it a returning Guest gets a flash of "welcome" on every visit.
  const done = useStoredSet(`${DONE_KEY}:${scope}`);
  const completed = done.values;
  const doneLoaded = done.loaded;

  // First open of this Public link on this device? Latched once the stored set has
  // been read (`undefined` = still loading, so no verdict yet), then held for the
  // mount so pressing "Next lesson" mid-read can't yank the panel away.
  const [firstOpen, setFirstOpen] = useState<boolean | null>(null);
  const [dismissed, dismiss] = useWelcomeDismissed(scope);
  useEffect(() => {
    setFirstOpen((prev) =>
      latchFirstOpen(prev, doneLoaded ? guestProgress(completed) : undefined, course?.lessons.length),
    );
  }, [doneLoaded, completed, course?.lessons.length]);
  const markComplete = useCallback((lessonKey: string) => done.add(lessonKey), [done]);

  if (course === undefined) return <CourseSkeleton />;
  if (course === null) return <Centered>{t("linkUnavailable")}</Centered>;

  const { onReference: isRef, key: activeKey } = activeNavItem(pathname);

  // Paid marketplace (ADR 0016): a Public link to a PAID Edition serves a Guest
  // only the free Preview + the table of contents (`publicCourse.paywall` is
  // present). WHICH items are locked is the server's call — each entry carries a
  // `locked` verdict from the shared paygate rule (architecture-deepening/03), so
  // the nav never re-derives it from `paywall.previewKey`. `preview` only says
  // whether the paygate is on show, which drives the "Free" badge and the
  // Resources/Q&A affordances. A free Edition has no paywall and reads as before.
  const preview = !!course.paywall;

  // The welcome panel's "start here" lesson: the Guest's resume point, or — on a
  // paid Edition, where everything past the free Preview is locked — the first
  // lesson they can actually open. Never point at a door that won't open.
  const startLesson = welcomeStartLesson(course.lessons, guestProgress(completed));
  // A Public link has no canonical-host bounce (only the authed course layout has
  // one), so the Guest may be reading a tenanted course on the apex — resolve the
  // portal's real front door rather than assuming "/" is it.
  const homeHref =
    typeof window === "undefined"
      ? "/"
      : tenantHomeHref(window.location.href, (course.tenantSlug as TenantSlug | null) ?? null);
  const showWelcome = firstOpen === true && !dismissed && !isRef;

  return (
    <Ctx.Provider value={{ src, course, completed, markComplete, initialLesson: initial?.lesson }}>
      <div className="flex min-h-dvh flex-col md:h-screen md:flex-row md:overflow-hidden">
        <header
          // Reduced motion (fluid-interface 05): a cross-fade rather than a slide.
          className={`chrome chrome--top chrome--solid sticky top-0 z-30 flex h-12 shrink-0 items-center gap-3 px-3 transition-transform duration-300 motion-reduce:translate-y-0 motion-reduce:transition-opacity md:hidden ${
            navHidden ? "-translate-y-full motion-reduce:pointer-events-none motion-reduce:opacity-0" : "translate-y-0"
          }`}
        >
          <Link
            href="/"
            aria-label={t("backToCoursesLabel") ?? "Back to courses"}
            title={t("backToCoursesLabel") ?? "Back to courses"}
            className="rounded-lg p-1.5 text-soft hover:bg-hi hover:text-accent"
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <line x1="19" y1="12" x2="5" y2="12" />
              <polyline points="12 19 5 12 12 5" />
            </svg>
          </Link>
          <button
            onClick={() => setMenuOpen((prev) => !prev)}
            className="flex items-center gap-1.5 text-base font-semibold tracking-tight text-accent hover:text-accent/80"
          >
            <span className="truncate max-w-[200px]">{course.title}</span>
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

        {/* Scrim mounted while the sheet is open or moving; opacity painted by
            the sheet's spring each frame, see CourseShell. */}
        {sheet.scrimMounted && (
          <div ref={sheet.scrimRef} onClick={() => setMenuOpen(false)} aria-hidden className="fixed inset-0 z-30 bg-black md:hidden" />
        )}

        {/* Below `md` the transform is useSheetDrag's, inline per frame;
            `translate-y-full` is the parked, shut position. */}
        <aside
          ref={sheet.sheetRef}
          className="fixed bottom-0 inset-x-0 z-40 flex max-h-[80vh] translate-y-full flex-col overflow-y-auto overscroll-y-none border-t border-line rounded-t-2xl bg-paper p-4 md:static md:z-auto md:w-64 md:h-auto md:border-e md:border-t-0 md:rounded-t-none md:translate-y-0 md:max-h-none"
        >
          {/* Drawer handle for mobile: the grab area for the sheet gesture. */}
          <div {...sheet.handle} className="-mt-1 mb-2.5 flex shrink-0 cursor-grab touch-none justify-center py-2 active:cursor-grabbing md:hidden">
            <span aria-hidden className="h-1.5 w-12 rounded-full bg-line" />
          </div>
          {/* The tenant lockup in the top-left corner. A Guest arrives on a Public
              link with no auth chrome, so this is their one way to the tenant's front
              door: "/" is the landing signed out, the dashboard signed in. */}
          <Link
            href="/"
            aria-label={t("backToCoursesLabel") ?? "Back to courses"}
            title={t("backToCoursesLabel") ?? "Back to courses"}
            className="mb-4 block shrink-0 hover:opacity-80"
          >
            <Brand className="h-8 w-auto max-w-40 object-contain" />
          </Link>
          <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-accent2">{t(preview ? "course" : "publicCourse")}</p>
          <div className="mb-4">
            <h1 className="truncate text-lg font-semibold tracking-tight text-accent">{course.title}</h1>
            {/* The Edition this token serves (course-translation). A Guest holds the
                one language their link is for — no switcher, just a small label. */}
            {course.lang !== "en" && (
              <p className="mt-0.5 text-xs text-soft" dir={course.dir}>
                {langInfo(course.lang).native}
              </p>
            )}
          </div>

          <nav className="flex flex-col gap-1">
            <p className="px-2 pt-2 text-xs font-semibold uppercase tracking-wider text-accent2">{t("lessons")}</p>
            {course.lessons.length === 0 && <p className="px-2 text-sm text-soft">{t("noLessonsPublished")}</p>}
            {course.lessons.map((l) => (
              <NavItem
                key={l.key}
                href={guestHref(src, `/lessons/${l.key}`)}
                active={!isRef && activeKey === l.key}
                done={completed.has(l.key)}
                locked={l.locked}
                free={preview && !l.locked}
              >
                {l.seq}. {lessonHeadTitle(l.title)}
              </NavItem>
            ))}

            {course.references.length > 0 && (
              <p className="px-2 pt-4 text-xs font-semibold uppercase tracking-wider text-accent2">{t("references")}</p>
            )}
            {course.references.map((r) => (
              <NavItem key={r.key} href={guestHref(src, `/references/${r.key}`)} active={isRef && activeKey === r.key} locked={r.locked}>
                {r.title}
              </NavItem>
            ))}

            {/* Open by default for EVERY caller (editing-obviousness unit 3),
                not just a paid preview as it was until 2026-08-31. */}
            {course.resources.length > 0 && (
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
                  {course.resources.map((r) => (
                    <ResourceItem key={r.id} resource={r} locked={preview} />
                  ))}
                </div>
              </details>
            )}
          </nav>

          <ThemeToggle />
        </aside>

        <section className="flex min-w-0 flex-1 flex-col md:overflow-hidden md:p-4">
          {/* The first-open welcome (welcome/01). Lessons only — a Guest who lands
              on a Reference deep link is looking something up, not starting out. */}
          {showWelcome && (
            <Welcome
              course={course.title}
              lessonCount={course.lessons.length}
              mission={course.mission}
              lessons={course.lessons.map((l) => ({ seq: l.seq, title: l.title, minutes: l.minutes, hasAudio: l.hasAudio }))}
              next={startLesson && { seq: startLesson.seq, title: startLesson.title, href: guestHref(src, `/lessons/${startLesson.key}`) }}
              homeHref={homeHref}
              onDismiss={dismiss}
            />
          )}
          {children}
        </section>
      </div>
    </Ctx.Provider>
  );
}

function ThemeToggle() {
  const tc = useTranslations("Common");
  const { theme, toggle } = useTheme();
  const dark = theme === "dark";
  return (
    <button
      onClick={toggle}
      aria-label={dark ? tc("themeToLight") : tc("themeToDark")}
      className="mt-auto flex items-center justify-between gap-2 rounded-lg border border-line px-3 py-2 text-sm text-soft transition-colors hover:bg-hi hover:text-accent"
    >
      <span>{dark ? tc("darkMode") : tc("lightMode")}</span>
      <span aria-hidden className="text-base">{dark ? "☾" : "☀"}</span>
    </button>
  );
}

// `/share/[token]` — redirect to the first Lesson, mirroring CourseIndex.
export function PublicCourseIndex({ src }: { src: GuestSource }) {
  const t = useTranslations("Reader");
  // From the shell this renders inside, which already settled loading and "not public".
  const { course } = useGuestCourse();
  const router = useRouter();
  const first = firstLessonKey(course.lessons);
  const firstHref = first ? guestHref(src, `/lessons/${first}`) : null;
  useEffect(() => {
    if (firstHref) router.replace(firstHref);
  }, [firstHref, router]);

  if (course.lessons.length === 0) return <Centered>{t("noLessonsPublished")}</Centered>;
  // Redirecting straight into a Lesson — mimic the reader, not a bare line.
  return <ReaderSkeleton />;
}

export function PublicLessonPane({ src, lessonKey }: { src: GuestSource; lessonKey: string }) {
  const t = useTranslations("Reader");
  const { theme } = useTheme();
  const { course, completed, markComplete, initialLesson } = useGuestCourse();
  const live = useQuery(api.public.publicLesson, { ...guestArgs(src), key: lessonKey });
  const lesson = live === undefined && initialLesson?.key === lessonKey ? initialLesson.data : live;
  const html = useContentHtml(lesson);
  // Narration for a Guest (2026-11-27): the same control and player bar as the
  // signed-in reader, wherever the server says this Guest may hear the lesson.
  const narrate = useLessonNarration(guestScope(src), lessonKey, guestArgs(src));
  const qa = course.questions.filter((q) => q.lessonKey === lessonKey);
  const next = nextLessonKey(course.lessons, lessonKey);

  if (lesson === undefined || html === undefined) return <ReaderSkeleton />;
  if (lesson === null) return <p className="text-soft">{t("lessonNotFound")}</p>;
  if (html === null) return <p className="text-soft">{t("loadLessonFailed")}</p>;

  // Paid marketplace: on a paid Edition's Public link a Guest gets the paygate for
  // every Lesson past the free Preview (the reader returns `locked`).
  const editionName = nonSourceEditionName(course.lang);
  if (lesson.locked) {
    return (
      <LockedPane title={lesson.title}>
        <Paygate
          kind="lesson"
          paywall={course.paywall ?? null}
          editionName={editionName}
          checkoutHref={checkoutLink(course.slug, course.lang)}
        />
      </LockedPane>
    );
  }
  const preview = !!course.paywall;
  // Teacher Q&A (teacher-qa): the Guest's half of the same branch the authed
  // reader makes, off the boolean on this bundle rather than off `questions`
  // being empty. The server has already withheld the thread when it is off
  // (public.publicCourse), so this only stops the empty panel being drawn.
  const teacherQa = course.teacherQa;

  return (
    <div className="flex flex-col gap-4 md:h-full md:flex-row">
      <div className="flex min-h-0 flex-1 flex-col gap-0 md:gap-3 md:overflow-y-auto">
        {/* Desktop only since 2026-09-18, mirroring the authed reader: on a phone
            this was a translucent sticky bar the lesson scrolled under, stacked
            below the course header and repeating the `<h1>` the lesson body opens
            with. LessonFootCard carries the Guest forward at the foot of the page
            like it does everywhere else. */}
        <div className="hidden items-center justify-between gap-3 md:flex">
          <h2 className="min-w-0 truncate text-lg font-semibold">{lesson.title}</h2>
          {next && (
            <Link
              href={guestHref(src, `/lessons/${next}`)}
              onClick={() => markComplete(lessonKey)}
              className="shrink-0 rounded-lg bg-accent px-3 py-1.5 text-sm text-white transition-colors hover:bg-accent/90"
            >
              {t("nextLesson")} →
            </Link>
          )}
        </div>
        {/* Quizzes stay interactive (self-check); nothing is recorded for a Guest.
            Resource links open from the in-bundle list (rich-media/11); a paid
            Preview withholds Resources, so those links no-op. */}
        <Frame
          html={html}
          withBridge
          theme={theme}
          dir={course.dir}
          lang={course.lang}
          resources={course.resources}
          teacherQa={course.teacherQa}
          narrate={narrate}
        />
        {/* The end-of-lesson Next card, mirroring the authed reader (they are
            deliberate twins until ui-overhaul 06 rules on collapsing them).
            Advancing ticks the Guest's per-device done set, like the top-bar
            Next link. Not on a paid Preview: the next lesson there is locked,
            and the top-bar link already carries the paygate hop. */}
        {!preview && (
          <GuestLessonFoot course={course} lessonKey={lessonKey} completed={completed} markComplete={markComplete} src={src} />
        )}
        {/* Q&A sits past the paygate — withheld from a paid-Edition Guest. */}
        {!preview && teacherQa && (
          <div className="p-3 md:hidden">
            <GuestQuestions qa={qa} />
          </div>
        )}
        {/* Last in the column, as in the signed-in reader, so it sticks to the
            foot of it on desktop. No tab bar under it here. */}
        {narrate && (
          <NarrationDock
            audio={narrate.audio}
            state={narrate.state}
            message={narrate.message}
            title={lessonHeadTitle(lesson.title)}
            onToggle={narrate.onToggle}
            voice={narrate.voice}
            voices={narrate.voices}
            onVoice={narrate.onVoice}
            course={course.title}
            tabBar={false}
          />
        )}
      </div>
      {!preview && teacherQa && (
        <aside className="hidden shrink-0 md:block md:w-80 md:overflow-y-auto">
          <GuestQuestions qa={qa} />
        </aside>
      )}
    </div>
  );
}

// The Guest flavour of the end-of-lesson card: next from the course bundle,
// completion in the per-device done set. On the first and last Lesson it also
// carries the sign-up invitation (a free listed Edition only, `joinable`) and the
// Full course offer (guest-signup, 2026-12-01; CourseInvite.tsx).
function GuestLessonFoot({
  course,
  lessonKey,
  completed,
  markComplete,
  src,
}: {
  course: GuestCourse;
  lessonKey: string;
  completed: ReadonlySet<string>;
  markComplete: (lessonKey: string) => void;
  src: GuestSource;
}) {
  const nextKey = nextLessonKey(course.lessons, lessonKey);
  const next = nextKey ? course.lessons.find((l) => l.key === nextKey) : undefined;
  const { opening, closing } = lessonEnds(course.lessons, lessonKey);
  useCarryForward(course);
  const invite = {
    slug: course.slug,
    lang: course.lang,
    title: course.title,
    lessonKeys: course.lessons.map((l) => l.key),
    certificate: course.certificate,
    teacherQa: course.teacherQa,
  };
  return (
    <>
      <LessonFootCard
        next={
          next
            ? {
                href: guestHref(src, `/lessons/${next.key}`),
                seq: next.seq,
                title: lessonHeadTitle(next.title),
              }
            : null
        }
        completed={completed.has(lessonKey)}
        onAdvance={() => markComplete(lessonKey)}
      />
      {course.joinable && closing && <FinishCard course={invite} at={lessonKey} done={completed} />}
      {course.joinable && opening && <SignUpCard course={invite} at={lessonKey} done={[...completed]} />}
      {course.fullCourse && closing && <FullCourseCard full={course.fullCourse} />}
      {course.fullCourse && opening && <FullCourseHint full={course.fullCourse} />}
    </>
  );
}

// A Guest who signed in from the invitation on a `/share/<token>` link is still on
// the Guest reader (that route is outside AppGate), so forward them to the same
// lesson on the course's own URL, where they read it signed in and their carried
// progress lands. On `/courses/<slug>` AppGate has already swapped readers and this
// never runs.
function useCarryForward(course: GuestCourse) {
  const { isAuthenticated } = useConvexAuth();
  const router = useRouter();
  useEffect(() => {
    if (!isAuthenticated || !course.joinable) return;
    const carry = readCarry();
    if (!carry || carry.slug !== course.slug) return;
    router.replace(
      guestHref({ slug: course.slug, lang: course.lang === "en" ? null : course.lang }, `/lessons/${carry.at}`),
    );
  }, [isAuthenticated, course.joinable, course.slug, course.lang, router]);
}

// The owner's Questions + Replies for this lesson, read-only (no ask form).
function GuestQuestions({ qa }: { qa: GuestCourse["questions"] }) {
  const t = useTranslations("Reader");
  return (
    <div className="rounded-xl border border-line bg-card p-4 md:flex md:h-full md:flex-col">
      <h3 className="mb-2 text-sm font-semibold uppercase tracking-wider text-accent2">{t("questionsAndReplies")}</h3>
      {qa.length === 0 && <p className="text-sm text-soft">{t("noQuestions")}</p>}
      <ul className="mt-1 flex flex-col gap-3 md:min-h-0 md:flex-1 md:overflow-y-auto">
        {qa.map((q) => (
          <li key={q.id} className="text-sm">
            <p className="font-medium text-ink">{q.text}</p>
            {q.reply ? (
              <div className="mt-1.5 rounded-lg border-s-2 border-accent2 bg-hi px-3 py-2">
                <p className="mb-0.5 text-[11px] font-semibold uppercase tracking-wider text-accent2">{t("teacher")}</p>
                <Markdown source={q.reply} className="flex flex-col gap-2 text-sm leading-relaxed text-ink" />
              </div>
            ) : (
              <p className="mt-1 text-xs text-soft">{t("notYetAnswered")}</p>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function PublicReferencePane({ src, refKey }: { src: GuestSource; refKey: string }) {
  const t = useTranslations("Reader");
  const { theme } = useTheme();
  const { course } = useGuestCourse();
  const ref = useQuery(api.public.publicReference, { ...guestArgs(src), key: refKey });
  const html = useContentHtml(ref);
  const cardTarget = useCardTarget(refKey);
  // A Guest is already on the course's public page, so the card share always has a
  // destination (reference-cards/03): the `/share/<token>` landing on this host.
  const shareUrl = typeof window !== "undefined" ? `${window.location.origin}${guestHref(src)}` : null;
  const share = shareUrl ? { courseTitle: course.title, url: shareUrl } : null;
  if (ref === undefined || html === undefined) return <ReaderSkeleton aside={false} />;
  if (ref === null) return <p className="text-soft">{t("referenceNotFound")}</p>;
  if (html === null) return <p className="text-soft">{t("loadReferenceFailed")}</p>;
  // Paid marketplace: References sit past the free Preview — the paygate for a
  // Guest on a paid Edition (a locked body is served as html:"" so it reaches here).
  if (ref.locked) {
    return (
      <LockedPane title={ref.title}>
        <Paygate
          kind="reference"
          paywall={course.paywall ?? null}
          editionName={nonSourceEditionName(course.lang)}
          checkoutHref={checkoutLink(course.slug, course.lang)}
        />
      </LockedPane>
    );
  }
  return (
    <div className="flex flex-col gap-0 md:h-full md:gap-3 md:overflow-y-auto">
      {/* Desktop only since 2026-09-18, with the other three title bars. */}
      <h2 className="hidden truncate text-lg font-semibold md:block">{ref.title}</h2>
      <Frame html={html} withBridge={false} theme={theme} themeCss dir={course.dir} lang={course.lang} resources={course.resources} reference cardTarget={cardTarget} share={share} />
    </div>
  );
}

// The signed-out branch of every `/courses/...` route (AppGate). A course whose
// Edition is published AND either priced (free Preview + paygate) or has its
// Public link on (full read, since 2026-11-25) is public on its own URL, so a
// stranger who follows that link gets the Guest reader instead of a login wall.
// Everything else, a private course, an unpublished one, a published free one
// with no Public link, resolves to null here and the visitor is asked to create
// an account. The rule lives in convex/guestEntrance.ts.
//
// `preloaded` is the server's answer to the same question (the (app) layout), so a
// public course is in the HTML rather than behind the auth check and two queries.
export function PublicCourseFallback({ preloaded }: { preloaded?: GuestPreload }) {
  const pathname = usePathname() ?? "";
  const lang = useEditionLang();
  const route = guestRoute(pathname);
  const src: GuestSource | null = route ? { slug: route.slug, lang } : null;
  const live = useQuery(api.public.publicCourse, src ? guestArgs(src) : "skip");
  if (!route || !src) return <SignIn />;
  const course = live === undefined && preloaded?.scope === guestScope(src) ? preloaded.course : live;
  if (course === undefined) return <CourseSkeleton />;
  if (course === null) return <SignIn />;
  return (
    <PublicCourseShell src={src} preloaded={preloaded}>
      {route.kind === "index" ? (
        <PublicCourseIndex src={src} />
      ) : route.kind === "lesson" ? (
        <PublicLessonPane src={src} lessonKey={route.key} />
      ) : (
        <PublicReferencePane src={src} refKey={route.key} />
      )}
    </PublicCourseShell>
  );
}
