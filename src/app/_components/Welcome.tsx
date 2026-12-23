"use client";

import Link from "next/link";
import { CourseLink } from "./CourseLink";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "./icons";
import { useTenant } from "./TenantContext";
import { Dialog, IconButton, Modal } from "./ui";
import { missionExcerpt } from "./welcomeDerive";

// Has the reader already dismissed the welcome panel this session? Not component
// state: both readers remount on every route change (and again after sign-in), so a
// plain `useState(false)` re-opened the panel on every single lesson — the panel
// followed you around instead of greeting you once. sessionStorage, not local: a
// fresh tab is a fresh visit and still gets the orientation, but within one visit
// one dismissal is final. Starts `true` so nothing flashes before the read, and a
// blocked/absent sessionStorage just means "not dismissed" — the panel still works,
// it simply can't remember.
export function useWelcomeDismissed(scope: string): [boolean, () => void] {
  const key = `welcome:dismissed:${scope}`;
  const [dismissed, setDismissed] = useState(true);
  useEffect(() => {
    try {
      setDismissed(sessionStorage.getItem(key) === "1");
    } catch {
      setDismissed(false);
    }
  }, [key]);
  const dismiss = useCallback(() => {
    setDismissed(true);
    try {
      sessionStorage.setItem(key, "1");
    } catch {
      /* ignore — dismissal holds for this mount either way */
    }
  }, [key]);
  return [dismissed, dismiss];
}

// The first-open welcome panel (welcome/01). Someone's first contact with a course
// is a lesson — they open one for the first time, or they arrive cold on a Public
// link — and the reader otherwise drops them straight into lesson content with no
// orientation. This says what the course is, how long it is, and which lesson to
// start on, plus a way back to the brand's front door.
//
// A modal, on the shared `Dialog` (user's call, 2026-07-28 — this reverses the
// scoping ticket's inline-card default). The ticket's objection to a modal was that
// it could trap a Guest behind a dialog on a page they were linked to; `Dialog` is
// the native `<dialog>`, so Esc, a backdrop click and the X all close it through one
// path, and the lesson is one dismissal away. Rendered by both readers (CourseShell
// and PublicReader) so the two stay in step.
// The purchase variant (ywampotch-launch 17) is this same panel with its opening
// line swapped: a card buyer back from PayFast is acknowledged HERE rather than by
// a second surface competing with it. `confirmed: false` is the in-flight ITN — the
// start CTA is withheld because the content isn't unlocked yet, and
// `market.checkoutStatus` is reactive, so it appears the moment the grant lands.
export function Welcome({
  course,
  lessonCount,
  mission,
  lessons = [],
  next,
  homeHref,
  onDismiss,
  purchase,
}: {
  course: string;
  lessonCount: number;
  mission: string | null;
  // The course's lessons, for the "what's inside" step. Optional: with none, the
  // first screen goes straight to "Start".
  lessons?: { seq: number; title: string; minutes?: number | null; hasAudio?: boolean }[];
  purchase?: { confirmed: boolean } | null;
  // The lesson to start on: `resumeLessonKey`'s target — lesson 1 for a genuinely
  // new reader, their next one if they carry progress. Null when the course has no
  // published lessons, and then there is nothing to offer.
  next: { seq: number; title: string; href: string } | null;
  // The tenant portal's front door (`tenantHomeHref`) — relative on the canonical
  // host, absolute when a Public link was opened off-host.
  homeHref: string;
  onDismiss: () => void;
}) {
  const t = useTranslations("Welcome");
  const brand = useTenant()?.displayName ?? "My Course";
  // 360, not 260: the full-screen hero has the room, and a longer limit lets a
  // typical first sentence finish instead of trailing into an ellipsis.
  const excerpt = missionExcerpt(mission, 360);
  // Nothing to start while the ITN is in flight — every lesson past the Preview is
  // still locked, and pointing at a door that won't open is worse than waiting.
  const start = purchase && !purchase.confirmed ? null : next;
  const [step, setStep] = useState<0 | 1>(0);
  // A total only when every lesson has an estimate: a sum over some would
  // understate the course. Otherwise the cover just counts lessons.
  const totalMinutes =
    lessons.length > 0 && lessons.every((l) => l.minutes) ? lessons.reduce((n, l) => n + (l.minutes ?? 0), 0) : null;
  const panel = useRef<HTMLDivElement>(null);
  const firstOpen = !purchase;
  // First-open screen only. A native modal does not lock the page behind it, so
  // the document's own scrollbar showed through beside the full-screen panel:
  // hold the page still while it is open. And `showModal` focuses the first
  // focusable thing, the close button, which paints a focus ring on arrival;
  // park focus on the panel itself instead (still inside the dialog, so Tab and
  // Escape behave), a frame later so it lands after `showModal` has run.
  useEffect(() => {
    if (!firstOpen) return;
    const root = document.documentElement;
    const prev = root.style.overflow;
    root.style.overflow = "hidden";
    const raf = requestAnimationFrame(() => panel.current?.focus());
    return () => {
      cancelAnimationFrame(raf);
      root.style.overflow = prev;
    };
  }, [firstOpen]);

  // First open (2026-12-02, the owner's call with their boss): two deliberate
  // screens instead of one blurb nobody read. The first is only the big idea, the
  // second previews every lesson, so the way in is a tap you chose rather than a
  // button that closes the panel over the page you were already on. Full screen
  // on a phone, a dialog from `md`. Coloured entirely from the tenant's own tokens
  // (`accent`, `accent2`, `paper`), never a literal, so every tenant gets the same
  // look in its own primary colour. The purchase variant below is unchanged.
  if (!purchase) {
    const showList = step === 1 && lessons.length > 0;
    return (
      <Modal
        onClose={onDismiss}
        shell="m-0 h-dvh max-h-none w-screen max-w-none overflow-hidden rounded-none bg-paper md:m-auto md:h-[36rem] md:max-h-[85vh] md:w-[92vw] md:max-w-lg md:rounded-2xl"
      >
        {() => (
          <div ref={panel} tabIndex={-1} className="flex h-full flex-col outline-none" aria-labelledby="welcome-heading">
            {showList ? (
              <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-4 pt-6">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-widest text-accent2">
                      {t("lessonCount", { count: lessonCount })}
                    </p>
                    <h2 id="welcome-heading" className="mt-1 text-2xl font-bold leading-tight tracking-tight text-accent">
                      {t("inside")}
                    </h2>
                  </div>
                  <IconButton icon="x" label={t("dismiss")} variant="ghost" onClick={onDismiss} />
                </div>
                {/* The course as an album (the owner's pick, 2026-12-02): a cover, then
                    every lesson as a numbered track. It answers "how big is this" at a
                    glance in a shape everyone already knows how to read. No per-lesson
                    length yet: the lesson list carries no duration, and a made-up
                    "10:00" on every row would be a number nobody measured. */}
                <div className="relative mt-5 flex h-36 items-end overflow-hidden rounded-3xl bg-gradient-to-br from-accent to-accent2 p-4 text-paper">
                  <svg
                    aria-hidden
                    viewBox="0 0 220 220"
                    className="pointer-events-none absolute -right-8 -top-8 h-44 w-44 opacity-30"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                  >
                    <circle cx="110" cy="110" r="30" />
                    <circle cx="110" cy="110" r="55" />
                    <circle cx="110" cy="110" r="80" />
                    <circle cx="110" cy="110" r="105" />
                  </svg>
                  <div className="relative">
                    <p className="text-xl font-bold leading-tight tracking-tight">{course}</p>
                    <p className="mt-1 text-xs font-medium opacity-85">
                      {totalMinutes
                        ? t("lessonsAndTime", { count: lessonCount, minutes: totalMinutes })
                        : t("lessonCount", { count: lessonCount })}
                    </p>
                  </div>
                </div>
                <ol className="mt-3">
                  {lessons.map((l, i) => (
                    <li
                      key={l.seq}
                      className={`grid grid-cols-[1.75rem_1fr_auto] items-center gap-3 border-t border-line px-2 py-3 text-[15px] font-semibold leading-snug ${
                        i === 0 ? "rounded-xl border-transparent bg-hi text-accent" : "text-ink"
                      }`}
                    >
                      <span className="flex justify-center text-sm font-semibold text-soft">
                        {i === 0 ? <Icon name="play" className="h-3.5 w-3.5 text-accent" /> : l.seq}
                      </span>
                      <span>{l.title}</span>
                      {/* Each part shows only when it is known: no icon without a
                          recording, no number without an estimate. */}
                      <span className="flex items-center gap-2 text-xs font-medium text-soft">
                        {l.hasAudio && (
                          <span role="img" aria-label={t("audioVersion")} title={t("audioVersion")} className="flex">
                            <Icon name="audio" className="h-4 w-4" />
                          </span>
                        )}
                        {l.minutes ? <span className="tabular-nums">{t("minutes", { count: l.minutes })}</span> : null}
                      </span>
                    </li>
                  ))}
                </ol>
              </div>
            ) : (
              <div className="relative flex min-h-0 flex-1 flex-col justify-end overflow-hidden bg-gradient-to-br from-accent to-accent2 px-6 pb-10 pt-6 text-paper">
                <svg
                  aria-hidden
                  viewBox="0 0 220 220"
                  className="pointer-events-none absolute -right-14 -top-14 h-64 w-64 opacity-30"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <circle cx="110" cy="110" r="30" />
                  <circle cx="110" cy="110" r="55" />
                  <circle cx="110" cy="110" r="80" />
                  <circle cx="110" cy="110" r="105" />
                  <circle cx="110" cy="110" r="9" fill="currentColor" stroke="none" />
                </svg>
                <div className="absolute end-3 top-3">
                  <IconButton icon="x" label={t("dismiss")} variant="ghost" onClick={onDismiss} className="!text-paper" />
                </div>
                <p className="text-[11px] font-semibold uppercase tracking-widest opacity-80">{t("eyebrow")}</p>
                <h2 id="welcome-heading" className="mt-2 text-4xl font-bold leading-[1.05] tracking-tight">
                  {course}
                </h2>
                {excerpt && <p className="mt-4 max-w-md text-base leading-relaxed opacity-90">{excerpt}</p>}
                <p className="mt-5 inline-flex w-fit rounded-full border border-paper/40 px-3 py-1 text-xs font-medium">
                  {t("lessonCount", { count: lessonCount })}
                </p>
              </div>
            )}

            <div className="shrink-0 border-t border-line bg-paper px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
              {lessons.length > 0 && (
                <div aria-hidden className="mb-3 flex justify-center gap-1.5">
                  <i className={`h-1.5 rounded-full ${step === 0 ? "w-5 bg-accent" : "w-1.5 bg-line"}`} />
                  <i className={`h-1.5 rounded-full ${step === 1 ? "w-5 bg-accent" : "w-1.5 bg-line"}`} />
                </div>
              )}
              {step === 0 && lessons.length > 0 ? (
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 py-3.5 text-[15px] font-semibold text-paper transition-opacity hover:opacity-90"
                >
                  {t("seeInside")}
                  <Icon name="chevron" className="h-4 w-4 -rotate-90" />
                </button>
              ) : (
                start && (
                  <CourseLink
                    href={start.href}
                    onClick={onDismiss}
                    className="flex w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 py-3.5 text-[15px] font-semibold text-paper transition-opacity hover:opacity-90"
                  >
                    {t("start", { seq: start.seq })}
                    <Icon name="chevron" className="h-4 w-4 -rotate-90" />
                  </CourseLink>
                )
              )}
              <div className="mt-2 flex items-center justify-between gap-3">
                {step === 1 ? (
                  <button type="button" onClick={() => setStep(0)} className="py-1.5 text-sm text-soft hover:text-accent">
                    {t("back")}
                  </button>
                ) : (
                  <span />
                )}
                <Link href={homeHref} className="py-1.5 text-sm text-soft underline-offset-2 hover:text-accent hover:underline">
                  {t("home", { brand })}
                </Link>
              </div>
            </div>
          </div>
        )}
      </Modal>
    );
  }

  return (
    <Dialog onClose={onDismiss}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span
            className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
              purchase?.confirmed ? "bg-gold/20 text-gold" : "bg-hi text-accent"
            }`}
            aria-busy={purchase && !purchase.confirmed ? true : undefined}
          >
            {purchase ? (
              purchase.confirmed ? (
                <Icon name="check" className="h-5 w-5" />
              ) : (
                <span aria-hidden className="h-2.5 w-2.5 animate-pulse rounded-full bg-gold" />
              )
            ) : (
              <Icon name="book" className="h-5 w-5" />
            )}
          </span>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-accent2">
              {t(purchase ? (purchase.confirmed ? "paidEyebrow" : "confirmingEyebrow") : "eyebrow")}
            </p>
            <h2 id="welcome-heading" className="text-lg font-semibold tracking-tight text-accent md:text-xl">
              {course}
            </h2>
            <p className="mt-0.5 text-xs text-soft">{t("lessonCount", { count: lessonCount })}</p>
          </div>
        </div>
        <IconButton icon="x" label={t("dismiss")} variant="ghost" onClick={onDismiss} />
      </div>

      {/* The purchase line stands in for the mission excerpt rather than sitting
          above it: a buyer who has just paid is owed one clear sentence, not a
          receipt followed by a course blurb. */}
      {purchase ? (
        <p className="mt-4 text-sm leading-relaxed text-ink">
          {t(purchase.confirmed ? "paidBody" : "confirmingBody")}
        </p>
      ) : (
        excerpt && <p className="mt-4 text-sm leading-relaxed text-ink">{excerpt}</p>
      )}

      <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-3">
        {start && (
          <CourseLink
            href={start.href}
            onClick={onDismiss}
            className="inline-flex items-center gap-2 rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-paper transition-opacity hover:opacity-90"
          >
            {t("start", { seq: start.seq })}
            <Icon name="chevron" className="h-4 w-4 -rotate-90" />
          </CourseLink>
        )}
        <Link href={homeHref} className="text-sm text-soft underline-offset-2 hover:text-accent hover:underline">
          {t("home", { brand })}
        </Link>
      </div>

      {start && <p className="mt-2 text-xs text-soft">{start.title}</p>}
    </Dialog>
  );
}
