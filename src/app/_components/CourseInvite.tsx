"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { useEffect, useState } from "react";
import { checkoutLink, withLang } from "./editionUrl";
import { writeCarry } from "./guestCarry";
import { useDisplayPrice, type Paywall } from "./Paygate";
import dynamic from "next/dynamic";

// The sign-up invitations and the Full course offer at the foot of an intro
// course's first and last Lesson (guest-signup, 2026-12-01; prototype approved by
// the operator that day). Generic: any free published course read signed out gets
// the invitation, and any course with a Full course on sale gets the offer.
//
// "The full course" has two meanings here and both are on screen:
//   - the SAME course in the reader's own account. A free listed Edition reads in
//     full for every signed-in account (grants.ts `freePublishedLangs`), so the
//     invitation is a sign-in, not a grant: progress on every device, the
//     certificate, asking the teacher.
//   - the PAID course this one introduces (`topics.fullCourseId`), sold by the
//     dark card. It shows in the signed-in reader too, so signing up never makes
//     the offer disappear; only holding that course does (fullCourse.ts).

export type FullCourse = {
  slug: string;
  lang: string;
  title: string;
  lessonCount: number;
  paywall: Paywall;
};

const Check = () => (
  <svg aria-hidden className="mt-0.5 shrink-0 text-gold" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="20 6 9 17 4 12" />
  </svg>
);
const Book = ({ className = "" }: { className?: string }) => (
  <svg aria-hidden className={className} width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M2 4h7a3 3 0 0 1 3 3v13a2 2 0 0 0-2-2H2z" />
    <path d="M22 4h-7a3 3 0 0 0-3 3v13a2 2 0 0 1 2-2h8z" />
  </svg>
);
// Only opened by a press, so the reader does not carry the sign-in form with it.
const SignIn = dynamic(() => import("./SignIn").then((m) => m.SignIn));
const kicker = "block text-[0.625rem] font-bold uppercase tracking-widest";
const wrap = "px-3 pb-1 pt-3 md:mx-auto md:w-full md:max-w-2xl";
const primary =
  "flex w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 py-3.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-accent/90";

function Perks({ items }: { items: string[] }) {
  return (
    <ul className="mb-4 mt-2 flex flex-col gap-2 text-[0.9375rem] leading-snug text-ink">
      {items.map((p) => (
        <li key={p} className="flex gap-2.5">
          <Check />
          <span>{p}</span>
        </li>
      ))}
    </ul>
  );
}

// What the invitation is about, shared by both cards.
export type InviteCourse = {
  slug: string;
  lang: string;
  title: string;
  lessonKeys: string[];
  certificate: boolean;
  teacherQa: boolean;
};

function useSheet(course: InviteCourse, at: string, done: string[]) {
  const [open, setOpen] = useState(false);
  return {
    open,
    close: () => setOpen(false),
    // The note goes down BEFORE the form shows, so a Google round trip (a full
    // page load) still finds it on the way back.
    start: () => {
      writeCarry({ slug: course.slug, lang: course.lang, at, done });
      setOpen(true);
    },
  };
}

// Lesson 1: keep your place. Dismissable per device and per course.
export function SignUpCard({ course, at, done }: { course: InviteCourse; at: string; done: string[] }) {
  const t = useTranslations("Invite");
  const sheet = useSheet(course, at, done);
  const dismissKey = `hindi:invite-dismissed:${course.slug}:${course.lang}`;
  const [hidden, setHidden] = useState(true);
  useEffect(() => {
    try {
      setHidden(localStorage.getItem(dismissKey) === "1");
    } catch {
      setHidden(false);
    }
  }, [dismissKey]);
  if (hidden) return null;
  const perks = [t("perkPlace"), ...(course.certificate ? [t("perkCertificate", { count: course.lessonKeys.length })] : []), ...(course.teacherQa ? [t("perkAsk")] : [])];
  return (
    <div className={wrap}>
      <div className="rounded-2xl border border-line bg-card p-4">
        <span className={`${kicker} text-accent2`}>{t("freeAccount")}</span>
        <h3 className="mt-1 text-lg font-semibold leading-snug text-accent">{t("keepPlace", { course: course.title })}</h3>
        <Perks items={perks} />
        <button type="button" onClick={sheet.start} className={primary}>
          {t("savePlace")}
        </button>
        <div className="mt-2 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              try {
                localStorage.setItem(dismissKey, "1");
              } catch {
                // Hidden for this visit only.
              }
              setHidden(true);
            }}
            className="py-1.5 text-sm text-soft underline underline-offset-2 hover:text-accent"
          >
            {t("notNow")}
          </button>
          <span className="text-end text-xs text-soft">{t("oneStep")}</span>
        </div>
      </div>
      {sheet.open && <SignInSheet title={t("sheetTitle", { course: course.title })} onClose={sheet.close} />}
    </div>
  );
}

// The last lesson: you got to the end, now keep it. Never dismissable.
export function FinishCard({ course, at, done }: { course: InviteCourse; at: string; done: ReadonlySet<string> }) {
  const t = useTranslations("Invite");
  // Reaching the last lesson's foot counts as reading it, so it travels too.
  const carried = [...new Set([...done, at])].filter((k) => course.lessonKeys.includes(k));
  const sheet = useSheet(course, at, carried);
  const all = carried.length === course.lessonKeys.length;
  const certNow = course.certificate && all;
  const perks = [
    t("perkCarried", { count: carried.length }),
    ...(course.certificate ? [all ? t("perkClaim") : t("perkClaimLater")] : []),
    ...(course.teacherQa ? [t("perkAskOpen")] : []),
  ];
  return (
    <div className={wrap}>
      <div className="relative overflow-hidden rounded-2xl border border-accent bg-card p-4 pt-5">
        <span aria-hidden className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-accent to-gold" />
        <span className={`${kicker} text-accent2`}>{all ? t("finished") : t("almost")}</span>
        <h3 className="mt-1 text-xl font-semibold leading-tight text-accent">{all ? t("reachedEnd", { course: course.title }) : t("reachedLast")}</h3>
        <ol className="mt-3 flex flex-wrap gap-1.5" aria-label={t("progressLabel", { done: carried.length, total: course.lessonKeys.length })}>
          {course.lessonKeys.map((k, i) => {
            const on = carried.includes(k);
            return (
              <li
                key={k}
                className={`grid h-6.5 w-6.5 place-items-center rounded-full border-[1.5px] border-accent text-xs font-bold ${on ? "bg-accent text-paper" : "text-accent"}`}
              >
                {on ? "✓" : i + 1}
              </li>
            );
          })}
        </ol>
        <p className="mt-3 text-[0.9375rem] text-ink">{all ? t("keepIt") : t("keepSome", { done: carried.length, total: course.lessonKeys.length })}</p>
        <Perks items={perks} />
        <button type="button" onClick={sheet.start} className={primary}>
          {certNow ? t("getCertificate") : t("saveProgress")}
        </button>
        <p className="mt-2 text-center text-xs text-soft">{t("freeOneStep")}</p>
      </div>
      {sheet.open && <SignInSheet title={t("sheetTitle", { course: course.title })} onClose={sheet.close} />}
    </div>
  );
}

// The existing one-door sign-in form, opened over the lesson rather than on a page
// of its own, so the reader never loses their place. A bottom sheet on a phone, a
// centred dialog from `md`. Signing in is what closes it: on `/courses/<slug>`
// AppGate swaps the whole Guest reader for the signed-in one, and on a share link
// the Guest reader forwards to the course URL (useCarryForward).
export function SignInSheet({ title, onClose }: { title: string; onClose: () => void }) {
  const t = useTranslations("Invite");
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 md:items-center md:p-6" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className="max-h-[92dvh] w-full overflow-y-auto rounded-t-3xl bg-paper px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-3 md:max-w-md md:rounded-3xl md:p-6"
      >
        <div aria-hidden className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-line md:hidden" />
        <h2 className="text-xl font-semibold leading-snug text-accent">{title}</h2>
        <p className="mb-4 mt-1 text-sm text-soft">{t("sheetLead")}</p>
        <SignIn embedded />
        <button type="button" onClick={onClose} className="mx-auto mt-3 block py-2 text-sm text-soft underline underline-offset-2 hover:text-accent">
          {t("notNow")}
        </button>
      </div>
    </div>
  );
}

function fullHrefs(full: FullCourse) {
  return {
    buy: checkoutLink(full.slug, full.lang),
    try: withLang(`/courses/${full.slug}`, full.lang === "en" ? null : full.lang),
  };
}

// Lesson 1: a quiet pointer to the paid course this one introduces.
export function FullCourseHint({ full }: { full: FullCourse }) {
  const t = useTranslations("Invite");
  return (
    <div className={wrap}>
      <Link
        href={fullHrefs(full).try}
        className="flex items-center gap-3 rounded-2xl border border-gold/60 bg-gold/10 px-4 py-3 text-sm leading-snug text-ink transition-colors hover:border-gold"
      >
        <Book className="shrink-0 text-gold" />
        <span className="min-w-0 flex-1">
          <b>{t("hintLead")}</b> {t("hintBody", { course: full.title, count: full.lessonCount })}
        </span>
        <span className="shrink-0 font-semibold text-accent">{t("seeIt")} →</span>
      </Link>
    </div>
  );
}

// The last lesson: the paid course this one introduces, with its price. Inverted
// (ink ground, paper text) so it reads as the one thing on the page for sale, and
// holds contrast in both themes without leaning on `accent` as a fill.
export function FullCourseCard({ full }: { full: FullCourse }) {
  const t = useTranslations("Invite");
  const price = useDisplayPrice(full.paywall);
  const hrefs = fullHrefs(full);
  return (
    <div className={wrap}>
      <div className="relative overflow-hidden rounded-2xl bg-ink p-4 pt-5 text-paper">
        <span aria-hidden className="absolute inset-x-0 top-0 h-1.5 bg-gold" />
        <div className="flex items-center gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-paper/10">
            <Book className="text-gold" />
          </span>
          <div className="min-w-0">
            <span className={`${kicker} text-paper/70`}>{t("fullKicker")}</span>
            <h3 className="mt-0.5 text-lg font-semibold leading-tight">{full.title}</h3>
          </div>
        </div>
        <p className="mt-3 text-[0.9375rem] leading-relaxed text-paper/85">{t("fullBody", { count: full.lessonCount })}</p>
        <div className="mt-3 flex flex-wrap items-baseline justify-between gap-2">
          <span className="text-sm text-paper/75">{t("fullLessons", { count: full.lessonCount })}</span>
          {price && <span className="text-2xl font-semibold tabular-nums">{price.main}</span>}
        </div>
        {price?.charged && <p className="text-end text-xs text-paper/70">{t("charged", { amount: price.charged })}</p>}
        <Link href={hrefs.buy} className="mt-4 flex w-full items-center justify-center rounded-2xl bg-paper px-4 py-3.5 text-sm font-semibold text-ink transition-opacity hover:opacity-90">
          {t("getFull")}
        </Link>
        <Link href={hrefs.try} className="mt-2.5 block text-center text-sm text-paper underline underline-offset-2">
          {t("tryFree")}
        </Link>
      </div>
    </div>
  );
}
