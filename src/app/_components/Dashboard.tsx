"use client";

import { useAction, useMutation } from "convex/react";
import { useQuery } from "convex-helpers/react/cache";
import { type FunctionReturnType } from "convex/server";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api } from "../../../convex/_generated/api";
import { editionChip } from "../../../convex/languages";
import { preferEdition } from "../../../convex/editionPreference";
import { tenantPill } from "~/design/tenantPill";
import { catalogueCacheKey, DASHBOARD_CACHE_KEY, TENANT_NAME_CACHE_KEY, writeCache } from "./offlineCache";
import { useCourseGridCount } from "./useCourseGridCount";
import { checkoutLink, withLang } from "./editionUrl";
import { Icon } from "./icons";
import { formatPrice } from "./Paygate";
import { Logo } from "./Logo";
import { missionPreview } from "./markdown";
import { refusalMessage } from "./mutationRun";
import { CardFoot, CardTitleLink } from "./CourseCardParts";
import { SiteFooter } from "./SiteFooter";
import { useTenant, useTenantSlug } from "./TenantContext";
import { useResourceUpload } from "./useResourceUpload";

type Course = {
  slug: string;
  title: string;
  status: "seeded" | "active" | "completed";
  mission: string | null;
  publicToken: string | null;
  // The course's owning tenant (`null` = default-site-only). Only ever rendered on
  // the default host, as the tenant pill (whitelabel ticket 25).
  tenantSlug: string | null;
  lessonCount: number;
  completedCount: number;
  // The soft "~N lessons" estimate of the course's eventual size (owner-only;
  // null while seeded/completed or before the teacher has forecast one).
  estimatedLessons: number | null;
  // Ready translation Editions (language codes), shown as chips (course-translation).
  editions: string[];
};

// One Edition chip: the language + how to display it (shared by the shared- and
// purchased-course cards, whose `langs` arrays are identical in shape).
type EditionChip = { lang: string; name: string; native: string; rtl: boolean };

type SharedCourse = {
  slug: string;
  title: string;
  ownerEmail: string | null;
  mission: string | null;
  lessonCount: number;
  completedCount: number;
  // The Edition languages this Viewer holds — chips + which one to open in.
  langs: EditionChip[];
};

// A purchased course (paid marketplace, ADR 0016) — the paid twin of a shared
// one: the same shape minus the owner attribution (a buyer reads it like a Viewer).
type PurchasedCourse = Omit<SharedCourse, "ownerEmail">;

// A course published in this member's site catalogue that they don't own
// (course-publishing). No progress (they haven't taken it up yet); `price` is null
// when a published Edition is free to read, else the cheapest published price.
type AvailableCourse = FunctionReturnType<typeof api.catalogue.list>[number];

// The home dashboard (`/`): the course grid (create / edit / open) plus the
// "Shared with me" section. Opening a course is a real navigation to
// /courses/[slug] (ADR 0012), not a local view toggle.
export function Dashboard() {
  const courses = useQuery(api.content.reader.dashboard);
  // The /admin door, for **both** admin tiers. `amIAdmin` is `isCallerAdmin(ctx)`
  // unscoped — i.e. "is a sys admin" — so gating the link on it left a tenant admin
  // with a panel that existed and authorised them but had no way in. `myAdminScope`
  // is the tier-aware read: `role` is sys / tenant / none. UX only; AdminPanel and
  // every mutation behind it re-check server-side.
  const scope = useQuery(api.whitelist.myAdminScope);
  // Course creation is Allowlist-gated (ADR 0021): non-members get a clean
  // library with no "New course" card (UX only — seedTopic enforces server-side).
  const amAllowlisted = useQuery(api.whitelist.amIAllowlisted);
  // Shared / purchased are queried here (not only inside their sections) so we can
  // tell a truly-empty library from one that merely lacks *owned* courses. Convex
  // dedupes the subscription with SharedSection/PurchasedSection, so it's free.
  const shared = useQuery(api.shares.listSharedTopics);
  const purchased = useQuery(api.market.myPurchases);
  // A transfer in flight counts as having something here. Without it the buyer
  // who has just EFT'd is told "No courses yet — a marketplace is coming soon"
  // directly above the course they paid for, which reads as the payment having
  // been lost.
  const pending = useQuery(api.eft.myPendingIntents);
  // Placeholder count for the in-flight grid, from the same source page.tsx uses
  // for its AuthLoading skeleton, so the two agree (ticket 06).
  const gridCards = useCourseGridCount(6);
  const router = useRouter();
  const tc = useTranslations("Common");
  const ts = useTranslations("Settings");
  const tenant = useTenant();

  // Keep the Offline Catalogue's last-known-good list (installable-app 05):
  // every resolve overwrites the cache, so what OfflineHome renders offline is
  // exactly the last list this browser saw. Trimmed to the rendered fields so
  // the cached shape stays stable as this query grows.
  useEffect(() => {
    if (tenant?.displayName) writeCache(window.localStorage, TENANT_NAME_CACHE_KEY, tenant.displayName);
  }, [tenant?.displayName]);
  useEffect(() => {
    if (courses === undefined) return;
    writeCache(
      window.localStorage,
      DASHBOARD_CACHE_KEY,
      courses.map((c) => ({
        slug: c.slug,
        title: c.title,
        lessonCount: c.lessonCount,
        completedCount: c.completedCount,
        // For the gold "complete" edge the offline card copies (installable-app 06).
        complete: c.status === "completed",
      })),
    );
  }, [courses]);

  // A learner with nothing to their name who also can't author (open sign-up
  // admits everyone; the Allowlist gates creation, not existence — ADR 0021).
  // They get a friendly "marketplace coming soon" note instead of a bare grid;
  // allowlisted members get the "New course" card as their empty state instead.
  const emptyLibrary =
    courses !== undefined &&
    courses.length === 0 &&
    shared !== undefined &&
    shared.length === 0 &&
    purchased !== undefined &&
    purchased.length === 0 &&
    pending !== undefined &&
    pending.length === 0 &&
    amAllowlisted === false;

  return (
    <>
      {/* The home screen sits on the same `.cert-stage` atmosphere as the
          sign-in section of the landing page (2026-09-21): drifting aurora
          blobs and a faint gold-fleck field over paper, brand-coloured from
          the live palette tokens, so a signed-in learner does not land on a
          flat cream page after the page they signed in on. Full-bleed, with
          the column inside it, because the wash reads as a band if it stops
          at the content width. `z-10` on the column: the stage paints its
          decoration in positioned pseudo-elements at z-0, which would
          otherwise sit over in-flow content. */}
      <div className="cert-stage min-h-dvh">
        <div className="relative z-10 mx-auto max-w-5xl px-4 py-8 md:py-12">
          <header className="mb-8 flex items-end justify-between gap-4">
            <div className="flex items-center gap-3">
              {tenant?.logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element -- Convex storage URL, not a static asset.
                <img
                  src={tenant.logoUrl}
                  alt={tenant.displayName}
                  className="h-9 w-auto max-w-40 shrink-0 object-contain md:h-10 md:max-w-48"
                />
              ) : (
                <Logo className="h-9 w-9 shrink-0 text-accent md:h-10 md:w-10" />
              )}
              <div>
                <h1 className="text-2xl font-semibold leading-display tracking-display text-accent md:text-3xl">
                  {tenant?.displayName ?? "My Course"}
                </h1>
                {(tenant ? tenant.motto : tc("tagline")) && (
                  <p className="mt-0.5 text-sm text-soft">{tenant ? tenant.motto : tc("tagline")}</p>
                )}
              </div>
            </div>
            {/* On a phone the header keeps only the brand (mobile bottom nav,
                2026-08-23): Admin is a tab in the bar, and the account controls
                live on the /settings page. Desktop keeps the two that are not
                tabs there, iconed and worded like the tab bar's own settings and
                admin tabs. Sign out went on 2026-09-21: /settings carries it. */}
            <div className="flex shrink-0 items-center gap-1 max-md:hidden">
              {/* /settings, the page the mobile tab bar opens, not the old
                  SettingsDialog (2026-09-21). The dialog carried three
                  preferences; the page carries those plus the account email,
                  the legal pages and sign out, and it is linkable and
                  back-button-able. One settings surface now, not two. */}
              <Link
                href="/settings"
                className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm text-soft transition-colors hover:bg-hi hover:text-accent"
              >
                <Icon name="settings" className="h-4 w-4 shrink-0" />
                {ts("title")}
              </Link>
              {scope && scope.role !== "none" && (
                // The label names the page the link opens: a sys admin lands on
                // the platform dashboard ("Admin"), a tenant admin on their own
                // tenant's panel, whose heading already reads "Tenant".
                <Link
                  href="/admin"
                  className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm text-soft transition-colors hover:bg-hi hover:text-accent"
                >
                  <Icon name="users" className="h-4 w-4 shrink-0" />
                  {scope.role === "tenant" ? "Tenant" : "Admin"}
                </Link>
              )}
            </div>
          </header>

          <HomeBanner />

          {courses === undefined ? (
            // Sized from the last-known-good list, and matching what page.tsx drew
            // during AuthLoading a moment earlier (perceived-performance ticket
            // 06). This used to be a hardcoded three against that skeleton's six,
            // so a cold load painted the course area at three different heights
            // before any content arrived.
            //
            // `bg-soft/20`, not `bg-card`: the fill has to lift off paper to read
            // as a placeholder at all, which is the convention `ui.tsx` records and
            // this one call site had drifted from.
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-busy>
              {Array.from({ length: gridCards }).map((_, i) => (
                <div key={i} className="h-44 animate-pulse rounded-2xl border border-line bg-soft/20" />
              ))}
            </div>
          ) : emptyLibrary ? (
            <EmptyLibrary />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {courses.map((c) => (
                <CourseCard key={c.slug} course={c} />
              ))}
              {amAllowlisted && <NewCourseCard />}
            </div>
          )}

          {/* **These four reserve no space while they load, deliberately**
              (perceived-performance ticket 06, which asked the question and this is
              the answer). Each renders null for both `undefined` and `[]`, so they
              do pop in. Reserving for them anyway would be worse, not better: most
              learners hold no shared course, no purchase and no pending transfer,
              so three placeholders that resolve to nothing would collapse the page
              on nearly every load, and a collapse is a bigger shift than the
              appearance it replaced. Nothing available before the query lands can
              tell those cases apart, unlike the course grid, which has a
              last-known-good count.
              What makes that acceptable is position: all four sit BELOW the course
              grid, so they push only the footer, never content being read. */}
          <SharedSection />
          {/* Above Purchased, deliberately: a transfer you are waiting on is more
              urgent than the courses you already hold, and it must not sit below
              the fold on a phone. */}
          <AwaitingPaymentSection />
          <PurchasedSection />
          <AvailableSection />
        </div>
      </div>
      {/* No global language select on the home screen (2026-08-25): language is
          chosen per course, from the card action row beside "Open course". */}
      <SiteFooter localePicker={false} />
    </>
  );
}

// The tenant's home banner (2026-09-11): a wide image the tenant chooses, shown
// between the header and the courses. Renders nothing at all when there is no
// tenant, while the tenant query is still loading, or when the tenant simply has
// no banner set, so the default site and every un-bannered tenant keep today's
// layout with no reserved gap and no placeholder.
//
// Fixed aspect + object-cover rather than the natural height: tenants upload
// whatever shape they have, and an unconstrained image would either dwarf the
// course grid (a square photo) or letterbox into a sliver (a 7:1 lockup). A
// banner is decoration beside the brand lockup already in the header, so its alt
// is empty: a screen reader should reach the courses, not hear the name twice.
function HomeBanner() {
  const tenant = useTenant();
  if (!tenant?.bannerUrl) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- Convex storage URL, not a static asset.
    <img
      src={tenant.bannerUrl}
      alt=""
      className="mb-8 aspect-[16/5] w-full rounded-2xl border border-line object-cover"
    />
  );
}

// A course's Edition languages, as small pills (course-translation). Shows up to
// three endonyms; a "+N" chip stands in for the rest. RTL endonyms render
// right-to-left. Shown on owner cards (their translations) and Viewer shared
// cards (the Editions they hold).
function LangChips({ langs }: { langs: { lang: string; native: string; rtl: boolean }[] }) {
  if (langs.length === 0) return null;
  const shown = langs.slice(0, 3);
  const extra = langs.length - shown.length;
  return (
    <div className="mt-3 flex flex-wrap gap-1.5">
      {shown.map((l) => (
        <span
          key={l.lang}
          dir={l.rtl ? "rtl" : undefined}
          className="rounded-full bg-hi px-2 py-0.5 text-[0.6875rem] font-medium text-accent2"
        >
          {l.native}
        </span>
      ))}
      {extra > 0 && <span className="rounded-full px-2 py-0.5 text-[0.6875rem] font-medium text-soft">+{extra}</span>}
    </div>
  );
}

// The single status pill on an owner card. One badge only, by priority:
// Complete (the course is concluded) → Public (a link is live) → Setting up.
function StatusPill({ course }: { course: Course }) {
  const t = useTranslations("Dashboard");
  if (course.status === "completed") {
    return (
      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-gold/20 px-2 py-0.5 text-[0.65rem] font-bold uppercase tracking-label text-gold">
        <Icon name="award" className="h-3 w-3" /> {t("complete")}
      </span>
    );
  }
  if (course.publicToken) {
    return (
      <span
        title={t("publicLinkLive")}
        className="inline-flex shrink-0 items-center gap-1 rounded-full bg-accent2/15 px-2 py-0.5 text-[0.65rem] font-bold uppercase tracking-label text-accent2"
      >
        <Icon name="globe" className="h-3 w-3" /> {t("public")}
      </span>
    );
  }
  if (course.status === "seeded") {
    return (
      <span className="shrink-0 rounded-full bg-hi px-2 py-0.5 text-[0.65rem] font-bold uppercase tracking-label text-accent">
        {t("settingUp")}
      </span>
    );
  }
  return null;
}

// A course's paid Editions, as a single gold pill (paid marketplace, ADR 0016).
// Shown on the owner card in place of the status pill: a marketplace listing is
// the most salient state, and only a completed course can be priced. "from" when
// several Editions are priced (they may differ in price/currency).
function PaidPill({ pricing }: { pricing: { amount: number; currency: string }[] }) {
  const t = useTranslations("Dashboard");
  const min = pricing.reduce((a, b) => (b.amount < a.amount ? b : a));
  return (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-gold/20 px-2 py-0.5 text-[0.65rem] font-bold uppercase tracking-label text-gold">
      <Icon name="tag" className="h-3 w-3" />
      {pricing.length > 1 ? t("from") : ""}
      {formatPrice(min.amount, min.currency)}
    </span>
  );
}

// Which tenant a course belongs to, as a small colour-coded pill (whitelabel
// ticket 25). Renders ONLY on the default host, where the catalogue spans every
// tenant; `tenantPill` holds that whole decision (and is tested), so this component
// is just its paint. The colour arrives as a hex from the deterministic slug→colour
// map rather than as a design token, so it rides inline styles: `color-mix` tints
// the same hex into a background that works on the light and the dark card.
function TenantPill({ tenantSlug }: { tenantSlug: string | null }) {
  const pill = tenantPill(useTenantSlug(), tenantSlug);
  if (!pill) return null;
  return (
    <span
      className="shrink-0 rounded-full px-2 py-0.5 text-[0.65rem] font-bold uppercase tracking-label"
      style={{
        color: pill.colour,
        backgroundColor: `color-mix(in oklab, ${pill.colour} 16%, transparent)`,
      }}
    >
      {pill.label}
    </span>
  );
}

function CourseCard({ course }: { course: Course }) {
  const t = useTranslations("Dashboard");
  const pct = course.lessonCount > 0 ? Math.round((course.completedCount / course.lessonCount) * 100) : 0;
  const complete = course.status === "completed";
  const seeded = course.status === "seeded";
  // Only a completed course can carry a listing, so only then is a price lookup
  // worthwhile. A priced course shows the gold "Paid" pill instead of "Complete".
  const pricing = useQuery(api.market.editionPricing, complete ? { topicSlug: course.slug } : "skip");
  const priced = pricing && pricing.length > 0 ? pricing : null;

  const editions = course.editions.map(editionChip);

  return (
    // A seeded course has no lesson to open, so it is NOT a click-through card:
    // no `.open-card`, no stretched title link, and its one action stays a named
    // button. Every other owned course opens by clicking anywhere on it.
    <article
      className={`relative flex flex-col rounded-2xl border bg-card p-5 shadow-sm hover:shadow-md ${
        seeded ? "transition-shadow" : "open-card"
      } ${complete ? "border-gold/55 hover:border-gold" : "border-line hover:border-accent/45"}`}
    >
      <div className="mb-2.5 flex items-start justify-between gap-2.5">
        {seeded ? (
          <h2 className="min-w-0 text-lg font-semibold leading-snug tracking-heading text-ink">{course.title}</h2>
        ) : (
          <CardTitleLink href={`/courses/${course.slug}`} className="tracking-heading">
            {course.title}
          </CardTitleLink>
        )}
        {/* Tenant (default host only) sits before the state pill: whose course it is
            reads before what state it's in, and the two never conflict for the slot. */}
        <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
          <TenantPill tenantSlug={course.tenantSlug} />
          {priced ? <PaidPill pricing={priced} /> : <StatusPill course={course} />}
        </div>
      </div>

      {course.mission ? (
        <p className="line-clamp-2 min-h-[2.375rem] text-[0.85rem] leading-snug text-soft">
          {missionPreview(course.mission)}
        </p>
      ) : (
        <p className="min-h-[2.375rem] text-[0.85rem] text-soft">
          {seeded ? t("preparingMission") : t("noMission")}
        </p>
      )}

      {/* Ready translation Editions (course-translation). Managed under Editions. */}
      <LangChips langs={editions} />

      {/* Progress */}
      <div className="mt-3.5">
        <div className="mb-1.5 flex items-center justify-between text-xs text-soft">
          <span>
            {course.lessonCount === 0 ? (
              t("noLessonsYet")
            ) : (
              <>
                <span className="tabular-nums font-medium text-ink">{course.completedCount}</span> / {course.lessonCount}{" "}
                {t("lessons", { count: course.lessonCount })}
              </>
            )}
            {/* Soft estimate of the eventual total (owner-only; server-gated). */}
            {course.estimatedLessons != null && (
              <span title={t("estimatedTotalTitle")}>
                {t("estimatedTotal", { count: course.estimatedLessons })}
              </span>
            )}
          </span>
          {course.lessonCount > 0 && <span className={complete ? "font-semibold text-gold" : ""}>{pct}%</span>}
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-line">
          <div
            // Fills by `scaleX`, not `width` (fluid-interface 05): a compositor-only
            // property, stepped under reduced motion. The fill drops its own
            // `rounded-full`, since scaling would squash that radius into an
            // ellipse; the track's `overflow-hidden rounded-full` shapes it instead.
            className={`h-full w-full origin-left transition-transform duration-300 motion-reduce:transition-none rtl:origin-right ${complete ? "bg-gradient-to-r from-accent2 to-gold" : "bg-accent2"}`}
            style={{ transform: `scaleX(${pct / 100})` }}
          />
        </div>
      </div>

      <div className="min-h-[14px] flex-1" />

      {/* A seeded course's one action goes to the course, which with no lessons
          IS the setting-up page (CourseSetupPane): stages, elapsed clock, and the
          honest three states off the generation lock. Navigation, NOT a mutation
          (2026-09-08). This button used to fire `requestSetup` straight from the
          dashboard, which was a blind second door: setup has almost always
          already been fired for this course (the create flow fires it in the
          background before it navigates away), so the button's real effect was
          usually to re-fire a run, reported through nothing but its own label
          flicking to "Started". If the fire genuinely never landed, the pane says
          so and offers the ONE deliberate retry, on the screen that shows what is
          actually happening.

          It stays a button rather than becoming the card's cue because a seeded
          course is not an openable course: it has no lesson behind it, and the
          two cards on this screen that cannot be opened are the two that need a
          decision, so they are the only ones that shout. */}
      {seeded ? (
        <Link
          href={`/courses/${course.slug}`}
          className="mt-3.5 rounded-lg bg-gold/20 px-3 py-2 text-center text-sm font-medium text-accent transition-colors hover:bg-gold/30"
        >
          {t("setUpNow")}
        </Link>
      ) : (
        <CardFoot slug={course.slug} manage certificate />
      )}
    </article>
  );
}

// Courses other learners have shared with me — read-only. Hidden when none.
function SharedSection() {
  const t = useTranslations("Dashboard");
  const shared = useQuery(api.shares.listSharedTopics);
  if (!shared || shared.length === 0) return null;
  return (
    <section className="mt-12">
      <h2 className="mb-1 text-lg font-semibold leading-heading tracking-heading text-accent">{t("sharedWithMe")}</h2>
      <p className="mb-4 text-sm text-soft">{t("sharedSubtitle")}</p>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {shared.map((c) => (
          <SharedCourseCard key={c.slug} course={c} />
        ))}
      </div>
    </section>
  );
}

// A shared course (Viewer): attributed to its owner, read-only. Clicking the card
// opens it, and that is the only thing on it besides the Viewer's own certificate
// once they finish (no manage door, no editions, no sharing). The certificate used
// to be a second kebab here; it is the same chip the owned card wears now. They
// read the single edition shared to them (viewer-cannot-switch-edition); the chips
// are informational.
function SharedCourseCard({ course }: { course: SharedCourse }) {
  const t = useTranslations("Dashboard");
  const pct = course.lessonCount > 0 ? Math.round((course.completedCount / course.lessonCount) * 100) : 0;
  // Open in the active UI language when the Viewer holds that Edition, else the
  // source, else their first. `preferEdition` is that ladder, shared with the two
  // server queries that title these cards; see its own note on why the server
  // asks without the locale rung.
  const locale = useLocale();
  const openLang = preferEdition(course.langs.map((l) => l.lang), locale);

  return (
    <article className="open-card relative flex flex-col rounded-2xl border border-line bg-card p-5 shadow-sm hover:border-accent/45 hover:shadow-md">
      <div className="mb-2 flex items-start justify-between gap-2">
        <CardTitleLink href={withLang(`/courses/${course.slug}`, openLang)}>{course.title}</CardTitleLink>
        <span className="shrink-0 rounded-full bg-hi px-2 py-0.5 text-[0.65rem] font-bold uppercase tracking-label text-accent">
          {t("sharedBadge")}
        </span>
      </div>

      {course.mission && (
        <p className="line-clamp-2 min-h-[2.375rem] text-[0.85rem] leading-snug text-soft">
          {missionPreview(course.mission)}
        </p>
      )}

      <p className="mt-1 text-xs text-soft">
        {t.rich("sharedBy", {
          owner: () => <span className="text-ink">{course.ownerEmail ?? t("anotherLearner")}</span>,
        })}
      </p>

      <LangChips langs={course.langs} />

      <div className="mt-3.5">
        <div className="mb-1.5 flex items-center justify-between text-xs text-soft">
          <span>
            {course.lessonCount === 0 ? (
              t("noLessonsYet")
            ) : (
              <>
                <span className="tabular-nums font-medium text-ink">{course.completedCount}</span> / {course.lessonCount}{" "}
                {t("lessons", { count: course.lessonCount })}
              </>
            )}
          </span>
          {course.lessonCount > 0 && <span>{pct}%</span>}
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-line">
          {/* scaleX fill, see the note on the course card's bar above. */}
          <div
            className="h-full w-full origin-left bg-accent2 transition-transform duration-300 motion-reduce:transition-none rtl:origin-right"
            style={{ transform: `scaleX(${pct / 100})` }}
          />
        </div>
      </div>

      <div className="min-h-[14px] flex-1" />

      <CardFoot slug={course.slug} certificate />
    </article>
  );
}

// Courses with a bank transfer outstanding (manual EFT rail, ADR 0026). A
// pending buyer holds no Entitlement — access comes only on the operator's
// confirmation — so they are invisible to `myPurchases` and, until this section
// existed, their course showed only under "Available" at full price, as though
// they had never started. Someone who has just moved real money needs the app to
// say so.
//
// Reactive: the intent leaves `pending` in the same transaction that mints the
// Entitlement, so on confirmation the card disappears from here and reappears
// under Purchased, with no reload.
function AwaitingPaymentSection() {
  const t = useTranslations("Dashboard");
  const pending = useQuery(api.eft.myPendingIntents);
  if (!pending || pending.length === 0) return null;
  return (
    <section className="mt-12">
      <h2 className="mb-1 text-lg font-semibold leading-heading tracking-heading text-accent">{t("awaitingPayment")}</h2>
      <p className="mb-4 text-sm text-soft">{t("awaitingPaymentSubtitle")}</p>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {pending.map((c) => (
          <article
            key={`${c.slug}:${c.lang}`}
            className="flex flex-col rounded-2xl border border-gold/40 bg-card p-5 shadow-sm"
          >
            <div className="mb-2 flex items-start justify-between gap-2">
              <h2 className="min-w-0 text-lg font-semibold leading-snug text-ink">{c.title}</h2>
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-gold/15 px-2 py-0.5 text-[0.65rem] font-bold uppercase tracking-label text-gold">
                <span aria-hidden className="h-1.5 w-1.5 animate-pulse rounded-full bg-gold" />
                {t("awaitingBadge")}
              </span>
            </div>
            <p className="text-[0.85rem] leading-snug text-soft">
              {t("awaitingBody", { price: formatPrice(c.amount, "zar"), edition: c.langName })}
            </p>
            {/* The reference restated, because it is the one thing the buyer may
                need again — to check it against what they typed into their bank. */}
            <div className="mt-3.5 rounded-lg border border-gold/50 bg-gold/10 px-3 py-2">
              <span className="text-[0.65rem] font-semibold uppercase tracking-label text-accent2">
                {t("awaitingRef")}
              </span>
              <b className="mt-0.5 block select-all text-lg font-bold tracking-[0.1em] text-ink">{c.ref}</b>
            </div>
            <div className="min-h-[14px] flex-1" />
            <Link
              href={checkoutLink(c.slug, c.lang)}
              className="mt-3.5 rounded-lg border border-line px-3 py-2 text-center text-sm font-medium text-accent transition-colors hover:border-gold"
            >
              {t("awaitingDetails")}
            </Link>
          </article>
        ))}
      </div>
    </section>
  );
}

// Courses I've bought (paid marketplace, ADR 0016) — read-only, full access, my
// own progress + certificate. Hidden when none. The paid twin of SharedSection.
function PurchasedSection() {
  const t = useTranslations("Dashboard");
  const purchased = useQuery(api.market.myPurchases);
  if (!purchased || purchased.length === 0) return null;
  return (
    <section className="mt-12">
      <h2 className="mb-1 text-lg font-semibold leading-heading tracking-heading text-accent">{t("purchased")}</h2>
      <p className="mb-4 text-sm text-soft">{t("purchasedSubtitle")}</p>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {purchased.map((c) => (
          <PurchasedCourseCard key={c.slug} course={c} />
        ))}
      </div>
    </section>
  );
}

// A purchased course: an entitled buyer is a first-class reader (own progress,
// own certificate), so this mirrors SharedCourseCard, clicking the card opens it
// and the certificate chip is the only other thing on it, but it carries a gold
// "Purchased" badge and no owner attribution. They read the Edition(s) they
// bought (chips are informational); buying another language is a separate
// purchase.
function PurchasedCourseCard({ course }: { course: PurchasedCourse }) {
  const t = useTranslations("Dashboard");
  const pct = course.lessonCount > 0 ? Math.round((course.completedCount / course.lessonCount) * 100) : 0;
  const locale = useLocale();
  const openLang = preferEdition(course.langs.map((l) => l.lang), locale);

  return (
    <article className="open-card relative flex flex-col rounded-2xl border border-line bg-card p-5 shadow-sm hover:border-accent/45 hover:shadow-md">
      <div className="mb-2 flex items-start justify-between gap-2">
        <CardTitleLink href={withLang(`/courses/${course.slug}`, openLang)}>{course.title}</CardTitleLink>
        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-gold/15 px-2 py-0.5 text-[0.65rem] font-bold uppercase tracking-label text-gold">
          <Icon name="check" className="h-3 w-3" /> {t("purchased")}
        </span>
      </div>

      {course.mission && (
        <p className="line-clamp-2 min-h-[2.375rem] text-[0.85rem] leading-snug text-soft">
          {missionPreview(course.mission)}
        </p>
      )}

      <p className="mt-1 text-xs text-soft">{t("yoursForLife")}</p>

      <LangChips langs={course.langs} />

      <div className="mt-3.5">
        <div className="mb-1.5 flex items-center justify-between text-xs text-soft">
          <span>
            {course.lessonCount === 0 ? (
              t("noLessonsYet")
            ) : (
              <>
                <span className="tabular-nums font-medium text-ink">{course.completedCount}</span> / {course.lessonCount}{" "}
                {t("lessons", { count: course.lessonCount })}
              </>
            )}
          </span>
          {course.lessonCount > 0 && <span>{pct}%</span>}
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-line">
          {/* scaleX fill, see the note on the course card's bar above. */}
          <div
            className="h-full w-full origin-left bg-accent2 transition-transform duration-300 motion-reduce:transition-none rtl:origin-right"
            style={{ transform: `scaleX(${pct / 100})` }}
          />
        </div>
      </div>

      <div className="min-h-[14px] flex-1" />

      <CardFoot slug={course.slug} certificate />
    </article>
  );
}

// Courses published in the catalogue of the site being browsed that this member
// doesn't own (course-publishing) — the discovery surface, deliberately a section
// on the signed-in home rather than a route of its own. Hidden when nothing is
// published. Free editions are already readable (publishing IS the grant), so
// there is no "join" step: the card just opens the course, and a priced course
// lands the reader on its Preview + the existing paygate.
//
// Scoped by the host's tenant, not by a field on the account: `users.tenantSlug`
// is never written, so scoping on it left every tenant member's catalogue empty.
function AvailableSection() {
  const t = useTranslations("Dashboard");
  const tenantSlug = useTenantSlug();
  const catalogue = useQuery(api.catalogue.list, { tenantSlug });
  // The public catalogue's last-known-good copy, per tenant (installable-app
  // 05). Written where the query lives; today that is only this signed-in
  // section, so the cache fills from signed-in browsing.
  useEffect(() => {
    if (catalogue === undefined) return;
    writeCache(
      window.localStorage,
      catalogueCacheKey(tenantSlug),
      catalogue.map((c) => ({ slug: c.slug, title: c.title })),
    );
  }, [catalogue, tenantSlug]);
  // A course you've already transferred money for is not a course to discover.
  // It has its own card under "Awaiting payment", with the reference on it —
  // leaving it here too would offer the buyer its price a second time, which
  // reads as "your payment didn't count". Convex dedupes the subscription with
  // AwaitingPaymentSection, so the second read is free.
  const pending = useQuery(api.eft.myPendingIntents);
  const awaiting = new Set((pending ?? []).map((p) => p.slug));
  const available = catalogue?.filter((c) => !awaiting.has(c.slug));
  if (!available || available.length === 0) return null;
  return (
    <section className="mt-12">
      <h2 className="mb-1 text-lg font-semibold leading-heading tracking-heading text-accent">{t("availableCourses")}</h2>
      <p className="mb-4 text-sm text-soft">{t("availableSubtitle")}</p>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {available.map((c) => (
          <AvailableCourseCard key={c.slug} course={c} />
        ))}
      </div>
    </section>
  );
}

// One catalogue card: title + a Free/price badge, the mission, the Edition chips
// and Open. No progress bar — this is a course the member hasn't taken up yet; it
// moves to their own list once they start it.
function AvailableCourseCard({ course }: { course: AvailableCourse }) {
  const t = useTranslations("Dashboard");
  const locale = useLocale();
  const openLang = preferEdition(course.langs.map((l) => l.lang), locale);

  return (
    <article className="open-card relative flex flex-col rounded-2xl border border-line bg-card p-5 shadow-sm hover:border-accent/45 hover:shadow-md">
      <div className="mb-2 flex items-start justify-between gap-2">
        <CardTitleLink href={withLang(`/courses/${course.slug}`, openLang)}>{course.title}</CardTitleLink>
        {course.price ? (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-gold/20 px-2 py-0.5 text-[0.65rem] font-bold uppercase tracking-label text-gold">
            <Icon name="tag" className="h-3 w-3" />
            {formatPrice(course.price.amount, course.price.currency)}
          </span>
        ) : (
          <span className="shrink-0 rounded-full bg-accent2/15 px-2 py-0.5 text-[0.65rem] font-bold uppercase tracking-label text-accent2">
            {t("free")}
          </span>
        )}
      </div>

      {course.mission && (
        <p className="line-clamp-2 min-h-[2.375rem] text-[0.85rem] leading-snug text-soft">
          {missionPreview(course.mission)}
        </p>
      )}

      <LangChips langs={course.langs} />

      <div className="min-h-[14px] flex-1" />

      <CardFoot slug={course.slug} />
    </article>
  );
}

// The empty state for a signed-in learner who owns nothing yet and can't author
// their own courses. Open sign-up admits everyone, but the Allowlist gates course
// creation (ADR 0021) — so rather than strand these learners on a bare grid, we
// tell them their account works and that a way to get courses is on its way. The
// paid marketplace exists in the backend (ADR 0016) but has no public browse
// surface yet, hence "coming soon".
function EmptyLibrary() {
  const t = useTranslations("Dashboard");
  return (
    <div className="flex flex-col items-center rounded-2xl border border-dashed border-line bg-card px-6 py-16 text-center">
      <span className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-hi text-accent">
        <Icon name="book" className="h-6 w-6" />
      </span>
      <h2 className="text-lg font-semibold leading-heading tracking-heading text-ink">{t("noCoursesYet")}</h2>
      <p className="mt-2 max-w-md text-sm leading-relaxed text-soft">{t("emptyLibraryBody")}</p>
    </div>
  );
}

// Seed a new course (title + free-text "why"); the Routine drafts the Mission +
// first Lesson on its next run. On create, open it so they can upload Resources.
function NewCourseCard() {
  const t = useTranslations("Dashboard");
  const seedTopic = useMutation(api.content.authoring.seedTopic);
  // The site being browsed, resolved server-side from the Host. The new course is
  // stamped with it so it lists in this tenant's catalogue and its canonical host
  // stays this subdomain, instead of bouncing to the apex (2026-09-18).
  const tenantSlug = useTenantSlug();
  const requestSetup = useAction(api.routine.requestSetup);
  const { uploadFile, addLink } = useResourceUpload();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [why, setWhy] = useState("");
  // The course's Provider (ADR 0014). Defaults to Claude — the quality-guaranteed
  // line; OpenRouter is the experimental spike.
  const [provider, setProvider] = useState<"claude" | "openrouter">("claude");
  const [links, setLinks] = useState<string[]>([]);
  const [files, setFiles] = useState<File[]>([]);
  const [linkDraft, setLinkDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const addDraftLink = () => {
    const l = linkDraft.trim();
    if (l) setLinks((xs) => [...xs, l]);
    setLinkDraft("");
  };

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="flex min-h-44 flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-line p-5 text-soft transition-colors hover:border-gold/60 hover:bg-hi/40 hover:text-accent"
      >
        <span className="flex h-9 w-9 items-center justify-center rounded-[11px] bg-hi text-accent">
          <Icon name="plus" className="h-5 w-5" />
        </span>
        <span className="text-sm font-medium">{t("newCourse")}</span>
      </button>
    );
  }
  return (
    <form
      className="flex flex-col gap-2 rounded-2xl border border-gold/50 bg-card p-5 shadow-sm"
      onSubmit={async (e) => {
        e.preventDefault();
        const trimmed = title.trim();
        if (!trimmed) return;
        setBusy(true);
        setError(null);
        // Snapshot the chosen Resources before we reset the form and navigate away.
        const chosenLinks = links;
        const chosenFiles = files;
        try {
          const { slug } = await seedTopic({ title: trimmed, why: why.trim(), provider, ...(tenantSlug ? { tenantSlug } : {}) });
          // Land on the new course immediately so the learner sees its "setting up"
          // page right away — instead of watching this form sit in "Creating…"
          // (next to the card the reactive dashboard has already rendered) for the
          // length of the uploads. Attaching Resources and kicking off setup then
          // run in the background: these promises outlive this component, so a
          // rejection must not surface as an unhandled rejection (hence the catches).
          void (async () => {
            try {
              await Promise.all([
                ...chosenLinks.map((l) => addLink(slug, l)),
                ...chosenFiles.map((f) => uploadFile(slug, f)),
              ]);
            } catch (err) {
              console.warn("some resources couldn't be attached", err);
            }
            // Kick off setup once Resources are attached — no waiting for the daily
            // cron. Best-effort: if the fire can't land, the card still shows
            // "Setting up" (with a "Set up now" retry) and the cron picks it up.
            try {
              await requestSetup({ topicSlug: slug });
            } catch (err) {
              console.warn("couldn't start setup immediately; the routine will pick it up", err);
            }
          })();
          setTitle("");
          setWhy("");
          setProvider("claude");
          setLinks([]);
          setFiles([]);
          setOpen(false);
          router.push(`/courses/${slug}`);
        } catch (e) {
          // Show the server's refusal when it sends a readable one. `seedTopic`
          // throws plain `Error`s as of 2026-09-18 (the daily cap, the allowlist),
          // and production redacts those, so the daily cap stays as the fallback:
          // it is the most likely reason a valid title fails.
          setError(refusalMessage(e, t("oneCoursePerDay")));
        } finally {
          setBusy(false);
        }
      }}
    >
      <label className="text-xs font-semibold uppercase tracking-label text-accent2">{t("newCourse")}</label>
      <input
        autoFocus
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder={t("courseTitlePlaceholder")}
        className="rounded-lg border border-line bg-card px-3 py-2 text-sm focus:border-gold focus:outline-none"
      />
      <textarea
        value={why}
        onChange={(e) => setWhy(e.target.value)}
        rows={3}
        placeholder={t("whyPlaceholder")}
        className="resize-none rounded-lg border border-line bg-card px-3 py-2 text-sm focus:border-gold focus:outline-none"
      />

      <label className="mt-1 text-xs font-semibold uppercase tracking-label text-accent2">{t("teacher")}</label>
      <select
        value={provider}
        onChange={(e) => setProvider(e.target.value as "claude" | "openrouter")}
        className="rounded-lg border border-line bg-card px-3 py-2 text-sm focus:border-gold focus:outline-none"
      >
        <option value="claude">{t("providerClaude")}</option>
        <option value="openrouter">{t("providerOpenRouter")}</option>
      </select>
      {provider === "openrouter" && (
        <p className="text-xs text-soft">{t("providerExperimental")}</p>
      )}

      <label className="mt-1 text-xs font-semibold uppercase tracking-label text-accent2">{t("resourcesOptional")}</label>
      {(links.length > 0 || files.length > 0) && (
        <ul className="flex flex-col gap-1">
          {links.map((l, i) => (
            <li key={`l-${i}`} className="flex items-center justify-between gap-2 rounded bg-hi/50 px-2 py-1 text-xs text-ink">
              <span className="flex min-w-0 items-center gap-1.5 truncate">
                <Icon name="link" className="h-3.5 w-3.5 shrink-0 text-soft" /> {l}
              </span>
              <button type="button" onClick={() => setLinks((xs) => xs.filter((_, j) => j !== i))} className="shrink-0 text-soft hover:text-accent" aria-label={t("removeLink")}>
                <Icon name="x" className="h-3.5 w-3.5" />
              </button>
            </li>
          ))}
          {files.map((f, i) => (
            <li key={`f-${i}`} className="flex items-center justify-between gap-2 rounded bg-hi/50 px-2 py-1 text-xs text-ink">
              <span className="flex min-w-0 items-center gap-1.5 truncate">
                <Icon name="book" className="h-3.5 w-3.5 shrink-0 text-soft" /> {f.name}
              </span>
              <button type="button" onClick={() => setFiles((xs) => xs.filter((_, j) => j !== i))} className="shrink-0 text-soft hover:text-accent" aria-label={t("removeFile")}>
                <Icon name="x" className="h-3.5 w-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="flex gap-1">
        <input
          value={linkDraft}
          onChange={(e) => setLinkDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              addDraftLink();
            }
          }}
          placeholder={t("pasteLinkPlaceholder")}
          className="min-w-0 flex-1 rounded-lg border border-line bg-card px-2 py-1.5 text-sm focus:border-gold focus:outline-none"
        />
        <button type="button" onClick={addDraftLink} className="rounded-lg border border-line px-2 py-1.5 text-sm text-soft hover:bg-hi">
          {t("addLink")}
        </button>
      </div>
      <label className="cursor-pointer rounded-lg border border-dashed border-line px-2 py-1.5 text-center text-sm text-soft hover:bg-hi">
        {files.length > 0 ? t("attachFiles") : t("attachFile")}
        <input
          type="file"
          multiple
          accept=".pdf,.md,.markdown,application/pdf,text/markdown"
          className="hidden"
          onChange={(e) => {
            const picked = Array.from(e.target.files ?? []);
            if (picked.length) setFiles((xs) => [...xs, ...picked]);
            e.target.value = "";
          }}
        />
      </label>

      {error && <p className="text-xs text-danger">{error}</p>}

      <div className="mt-1 flex gap-2">
        <button type="submit" disabled={busy} className="flex-1 rounded-lg bg-accent px-3 py-2 text-sm font-medium text-white disabled:opacity-60">
          {busy ? t("creating") : t("create")}
        </button>
        <button type="button" onClick={() => setOpen(false)} className="rounded-lg border border-line px-3 py-2 text-sm text-soft hover:bg-hi">
          {t("cancel")}
        </button>
      </div>
    </form>
  );
}
