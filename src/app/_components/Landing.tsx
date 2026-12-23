"use client";

import { useTranslations } from "next-intl";
import Image from "next/image";
import { useState, type CSSProperties } from "react";
import { DonateSection } from "./DonateSection";
import { Icon, type IconName } from "./icons";
import { Brand } from "./Brand";
import { InterestForm, type InterestFormCopy } from "./InterestForm";
import { CapabilityBand, Faq, FounderQuote, type CapabilityTile, type FaqItem } from "./LandingSections";
import { PhoneMockRow, QuizMock, type PhoneMockCopy } from "./PhoneMocks";
import { SignIn } from "./SignIn";
import { SiteFooter } from "./SiteFooter";
import { useTheme } from "./ThemeContext";

// The public front door (landing-page/01): what a logged-out visitor sees at `/`.
// Markets the real product in glossary terms — user-facing "course" is a Topic —
// and reuses the certificate stage's aurora + gold-fleck atmosphere (globals.css
// `.cert-stage`) so it reads as the same product. All motion is CSS (`.land-*`),
// suppressed under prefers-reduced-motion; no motion.dev dependency.
//
// **Restructured 2026-08-07** against spoorpet.com as a brief, which converts
// strangers well. What was taken from it:
//   - device mockups **built in CSS**, so they can't go stale like a screenshot;
//   - a band of **capability tiles** (its `24/7 · GPS · Weeks · SA`) — note those
//     are capabilities, not traction numbers, which is why the section works on a
//     page with no crowd yet;
//   - a **founder quote** as the trust anchor;
//   - an **objection-first FAQ**, hardest question at the top;
//   - **one** email-capture form, and its success state replaces it.
// What was deliberately NOT taken: its form sits above the fold because it has
// nothing to sell. Ours sat below sign-in until 2026-09-18 and now sits mid-page,
// after the product and the steps; sign-in stays the conversion and the address
// the fallback (see InterestForm).
//
// **The certificate is no longer a section.** It used to have half a page and a
// live demo card; it is a PNG with no compliance weight behind it, so leading on
// it oversold the product. It still exists, it just isn't the pitch.
//
// **Refreshed 2026-09-18** (.plan/maps/landing-page/spec.md), for conversion:
//   - the headline sells the outcome (courses you finish), not the mechanism;
//   - a materials line under the CTAs answers "will MY reading work?";
//   - the secondary CTA previews a sample lesson without an account
//     (`NEXT_PUBLIC_SAMPLE_LESSON_URL`, else it scrolls to the tappable mocks);
//   - the phone mocks moved up under the hero so the product peeks above the
//     fold on desktop, and the quiz frame is tappable (PhoneMocks);
//   - the founder quote is written and carries a portrait (`/images/founder.jpg`);
//   - the FAQ opens on "why not just paste it into ChatGPT?".

// Display copy lives in the "Landing" namespace; the constants hold only the
// stable per-item keys (step index, feature icon) and copy is resolved with
// t(...) inside the component at render.
const STEP_KEYS = ["seed", "author", "advance"] as const;

// Only the features the phone mocks do NOT already show. Grounded, interactive
// and ask used to be cards here too, which said the same thing twice on one
// page; the three frames under the hero now carry them (2026-09-18). Every
// entry here is built and live: narration is recorded per course and uploaded
// (convex/lessonAudio.ts; Kokoro since 2026-11-24, not on every course), the certificate is /certificate/[token], install is
// the web manifest plus InstallSheet. Offline READING is not built (ADR 0030),
// so the install line promises the app, not offline lessons.
const FEATURE_KEYS: { icon: IconName; key: string }[] = [
  { icon: "refresh", key: "references" },
  { icon: "globe", key: "language" },
  { icon: "play", key: "audio" },
  { icon: "link", key: "share" },
  { icon: "certificate", key: "certificate" },
  { icon: "phone", key: "install" },
];

// Icon-only light/dark toggle for the landing nav (ADR 0011) — the same compact
// per-surface copy the Dashboard, CourseShell and PublicReader headers carry.
function ThemeToggle() {
  const { theme, toggle } = useTheme();
  const tc = useTranslations("Common");
  const dark = theme === "dark";
  return (
    <button
      onClick={toggle}
      aria-label={dark ? tc("themeToLight") : tc("themeToDark")}
      title={dark ? tc("lightMode") : tc("darkMode")}
      className="rounded-lg p-1.5 text-soft transition-colors hover:bg-hi hover:text-accent"
    >
      <Icon name={dark ? "sun" : "moon"} className="h-4 w-4" />
    </button>
  );
}

export function Landing() {
  const t = useTranslations("Landing");
  const steps = STEP_KEYS.map((key) => ({
    key,
    title: t(`steps.${key}.title`),
    body: t(`steps.${key}.body`),
  }));
  const features = FEATURE_KEYS.map(({ icon, key }) => ({
    icon,
    key,
    title: t(`features.${key}.title`),
    body: t(`features.${key}.body`),
  }));

  const phoneCopy: PhoneMockCopy = {
    courseTitle: t("mocks.phone.courseTitle"),
    lessonProgress: t("mocks.phone.lessonProgress"),
    askCta: t("mocks.phone.askCta"),
    quizQuestion: t("mocks.phone.quizQuestion"),
    quizOptions: [t("mocks.phone.quizOptionA"), t("mocks.phone.quizOptionB"), t("mocks.phone.quizOptionC")],
    quizFeedback: t("mocks.phone.quizFeedback"),
    quizRetry: t("mocks.phone.quizRetry"),
    quizNudge: t("mocks.phone.quizNudge"),
    askHeading: t("mocks.phone.askHeading"),
    askedQuestion: t("mocks.phone.askedQuestion"),
    askTeacher: t("mocks.phone.askTeacher"),
    askPlaceholder: t("mocks.phone.askPlaceholder"),
  };

  const tiles: CapabilityTile[] = [1, 2, 3, 4].map((n) => ({
    v: t(`capabilities.t${n}v`),
    l: t(`capabilities.t${n}l`),
  }));

  // Hardest objection first: "why not just paste it into ChatGPT?" is the one
  // every prospect is already asking, so it leads (spec, 2026-09-18).
  const faqItems: FaqItem[] = [
    { q: t("faq.chatgptQ"), a: t("faq.chatgptA") },
    ...[1, 2, 3, 4, 5].map((n) => ({ q: t(`faq.q${n}`), a: t(`faq.a${n}`) })),
  ];

  // The portrait beside the founder quote. `public/images/founder.jpg` is the
  // slot; if it ever fails to load the aside drops away and the quote widens to
  // fill the row, which beats a broken-image icon beside a personal statement.
  const [portrait, setPortrait] = useState(true);

  // Where "Preview a sample lesson" goes: a public share link when the operator
  // has set one, otherwise the tappable phone mocks just under the hero.
  // process.env, not env.js: that import ships zod to the browser (PostHogClient).
  const sampleLessonHref = process.env.NEXT_PUBLIC_SAMPLE_LESSON_URL || "#see-it";

  const interestCopy: InterestFormCopy = {
    heading: t("interest.heading"),
    body: t("interest.body"),
    placeholder: t("interest.placeholder"),
    submit: t("interest.submit"),
    submitting: t("interest.submitting"),
    invalid: t("interest.invalid"),
    failed: t("interest.failed"),
    doneTitle: t("interest.doneTitle"),
    doneBody: t("interest.doneBody"),
    fieldLabel: t("interest.fieldLabel"),
  };

  // The founder quote is the operator's own words or it is nothing. It shipped
  // EMPTY until 2026-09-18 so this section could not render invented origin-story
  // prose; the operator wrote it that day (messages/*.json), and blanking the key
  // again switches the section off with no code change.
  const founderQuote = t("founder.quote");

  return (
    <div className="land-page min-h-screen">
      {/* ── Hero — the certificate stage's aurora + gold flecks as atmosphere ── */}
      <header className="cert-stage cert-stage-still">
        <nav className="relative z-10 mx-auto flex w-full max-w-5xl items-center justify-between px-6 py-5">
          <Brand />
          <span className="flex items-center gap-2">
            <ThemeToggle />
            <a
              href="#get-started"
              className="rounded-lg border border-line bg-card/60 px-4 py-1.5 text-sm font-medium text-ink transition-colors hover:border-gold hover:text-accent"
            >
              {t("nav.signIn")}
            </a>
          </span>
        </nav>

        {/* Two columns from lg: the pitch on the left, and on the right the
            tappable quiz phone, tilted and floating on a gold glow, so the
            product itself is the thing that catches the eye above the fold. On
            smaller screens the phone is left out (the mocks section directly
            below carries it) and the text centres as before. Bottom padding is
            short so that section's heading peeks above the fold on desktop. */}
        <div className="relative z-10 mx-auto grid w-full max-w-6xl items-center gap-12 px-6 pb-16 pt-14 sm:pb-20 sm:pt-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] lg:gap-16 lg:pb-24">
          <div className="flex flex-col items-center text-center lg:items-start lg:text-start">
            <p className="land-rise text-xs font-semibold uppercase tracking-[0.35em] text-accent2">
              {t("hero.eyebrow")}
            </p>
            <h1
              className="land-rise land-rise-solid mt-4 text-4xl font-semibold leading-display tracking-display text-ink sm:text-5xl lg:text-6xl"
              style={{ "--d": "80ms" } as CSSProperties}
            >
              {t.rich("hero.headline", { em: (chunks) => <em className="text-accent">{chunks}</em> })}
            </h1>
            <p
              className="land-rise mt-6 max-w-xl text-base text-soft sm:text-lg"
              style={{ "--d": "160ms" } as CSSProperties}
            >
              {t("hero.subhead")}
            </p>
            <div
              className="land-rise mt-10 flex flex-wrap items-center justify-center gap-3 lg:justify-start"
              style={{ "--d": "240ms" } as CSSProperties}
            >
            <a
              href="#get-started"
              className="rounded-lg bg-accent px-6 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-accent/90"
            >
              {t("hero.getStarted")}
            </a>
            <a
              href={sampleLessonHref}
              className="rounded-lg border border-line bg-card px-6 py-3 text-sm font-semibold text-ink transition-colors hover:border-gold hover:text-accent"
            >
              {t("hero.sampleLesson")}
            </a>
          </div>
          {/* What goes in: one quiet line, not a row of badges, so it answers the
              "will my reading work?" question without competing with the CTAs. */}
          <p
            className="land-rise mt-6 inline-flex items-center gap-2 rounded-full border border-line bg-card/60 px-4 py-1.5 text-xs text-soft"
            style={{ "--d": "320ms" } as CSSProperties}
          >
            <Icon name="book" className="h-3.5 w-3.5 shrink-0 text-accent" />
            {t("hero.materialsPill")}
          </p>
          </div>

          {/* The eye-catcher: the same tappable quiz frame as the mocks section,
              scaled up, tilted a few degrees and drifting on a gold glow. Hover
              straightens it, which is the invitation to tap. */}
          <div
            className="land-rise relative hidden justify-self-center lg:block"
            style={{ "--d": "320ms" } as CSSProperties}
          >
            <div aria-hidden className="absolute -inset-8 -z-10 rounded-full bg-gold/30 blur-3xl" />
            <div className="land-float w-[17rem] -rotate-3 transition-transform duration-500 hover:rotate-0 motion-reduce:transition-none">
              <QuizMock copy={phoneCopy} />
            </div>
          </div>
        </div>
      </header>

      {/* ── The product itself, in CSS phone frames, straight under the hero so
             it peeks above the fold. A lesson, a quiz you can tap, and a question
             answered where it was asked. Also the fallback target of "Preview a
             sample lesson" when no public link is configured. ── */}
      <section id="see-it" className="scroll-mt-8 border-y border-line bg-card/60">
        <div className="mx-auto w-full max-w-5xl px-6 pb-20 pt-14">
          <h2 className="land-reveal text-center text-2xl font-semibold leading-display tracking-display text-ink sm:text-3xl">
            {t("mocks.heading")}
          </h2>
          <PhoneMockRow
            copy={phoneCopy}
            captions={[
              { title: t("mocks.lesson.title"), body: t("mocks.lesson.body") },
              { title: t("mocks.quiz.title"), body: t("mocks.quiz.body") },
              { title: t("mocks.ask.title"), body: t("mocks.ask.body") },
            ]}
          />
        </div>
      </section>

      {/* ── How it works ── */}
      <section id="how" className="mx-auto w-full max-w-5xl scroll-mt-8 px-6 py-20">
        <h2 className="text-center text-2xl font-semibold leading-display tracking-display text-ink sm:text-3xl">{t("how.heading")}</h2>
        {/* A flow, drawn as one: the three numbers sit on a single gold rule so
            the eye reads left to right (top to bottom on a phone) instead of
            three unrelated columns. The rule is a pseudo-element on the list,
            the numbers cover it with a paper disc. */}
        <ol className="relative mt-12 grid gap-10 before:absolute before:start-5 before:top-0 before:bottom-0 before:w-px before:bg-gold/50 sm:grid-cols-3 sm:gap-8 sm:before:start-[16.67%] sm:before:end-[16.67%] sm:before:top-5 sm:before:bottom-auto sm:before:h-px sm:before:w-auto">
          {steps.map((step, i) => (
            <li
              key={step.key}
              className={`${["land-reveal", "land-reveal-mid", "land-reveal-late"][i]} relative flex gap-5 sm:flex-col sm:items-center sm:gap-0 sm:text-center`}
            >
              <span className="relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-gold bg-paper text-base font-semibold text-accent">
                {i + 1}
              </span>
              <div className="sm:mt-4">
                <h3 className="text-lg font-semibold text-ink">{step.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-soft">{step.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      {/* ── The rest of the features: six tiles in one bordered panel, divided
             by hairlines rather than boxed one by one, each with a gold icon
             disc, a title and one line. Distinct from the phones above (those
             show the lesson) and from the capability tiles below (those are
             numbers). ── */}
      <section className="mx-auto w-full max-w-5xl px-6 pb-20">
        <h2 className="text-center text-xs font-semibold uppercase tracking-[0.25em] text-accent2">{t("features.heading")}</h2>
        {/* The dividers are the grid's own 1px gaps showing the panel's
            background through them, NOT per-tile borders: an nth-child chain
            has to be rewritten for every column count and drew lines in the
            wrong places at two columns (2026-09-18). Six tiles fill one, two
            and three columns exactly, so no gap is ever left hanging. */}
        <ul className="land-reveal mt-6 grid gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-2 lg:grid-cols-3">
          {features.map((f) => (
            <li
              key={f.key}
              className="flex gap-4 bg-card p-6 transition-colors hover:bg-hi/40"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gold/15 text-accent">
                <Icon name={f.icon} className="h-5 w-5" />
              </span>
              <div>
                <h3 className="font-semibold text-ink">{f.title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-soft">{f.body}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      {/* ── The softer ask (ADR 0028), mid-page since 2026-09-18 rather than
             under sign-in: a visitor who has just seen the product and how it
             works is the one most likely to leave an address, and the ones who
             scroll on still meet sign-in below. ── */}
      <section className="border-y border-line bg-card/60">
        <div className="mx-auto w-full max-w-xl px-6 py-16">
          <InterestForm source="landing-footer" copy={interestCopy} />
        </div>
      </section>

      {/* ── Capability tiles ── */}
      <CapabilityBand heading={t("capabilities.heading")} body={t("capabilities.body")} tiles={tiles} />

      {/* ── Founder quote — renders only once the operator has written one ── */}
      {founderQuote !== "" && (
        <FounderQuote
          quote={founderQuote}
          byline={t("founder.byline")}
          aside={
            portrait ? (
              <div className="relative mx-auto aspect-square w-full max-w-[16rem] overflow-hidden rounded-2xl border border-line bg-card shadow-sm">
                <Image
                  src="/images/founder.jpg"
                  alt={t("founder.byline")}
                  fill
                  sizes="(min-width: 1024px) 16rem, 60vw"
                  // q60, not the default 75 (lighthouse 03, 2026-12-08): at 75
                  // the desktop w=384 variant was 21 KB for 288x288 visible
                  // pixels and Lighthouse's image-delivery audit fired "increase
                  // compression"; q60 is 17 KB, under its 1/6 byte per pixel line.
                  quality={60}
                  // The photo is a landscape selfie with the face in its left
                  // quarter, so a centred square crop cut it in half. Anchoring
                  // the crop left puts the face a third of the way in.
                  className="object-cover object-left"
                  onError={() => setPortrait(false)}
                />
              </div>
            ) : undefined
          }
        />
      )}

      {/* ── FAQ, hardest objection first ── */}
      <section className="mx-auto w-full max-w-3xl px-6 py-20">
        <h2 className="text-center text-2xl font-semibold leading-display tracking-display text-ink sm:text-3xl">{t("faq.heading")}</h2>
        <Faq items={faqItems} />
      </section>

      {/* ── Donations (ADR 0027) — renders itself only on a tenant whose
             `donations` flag is on, so the default site and every unflagged
             tenant see nothing here. Placed automatically on this shared page:
             a bespoke landing (YwamPotch) has to place it by hand, but a tenant
             that hasn't paid for one shouldn't need a code change to be able to
             switch the flag on. ── */}
      <DonateSection />

      {/* ── Get started — the existing sign-in flow, embedded on the stage ── */}
      <section id="get-started" className="cert-stage cert-stage-still border-t border-line">
        <div className="relative z-10">
          <SignIn />
        </div>
      </section>

      <SiteFooter />
    </div>
  );
}
