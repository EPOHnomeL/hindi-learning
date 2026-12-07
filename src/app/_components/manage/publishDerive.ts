// The guided Publish dialog's logic (ADR 0038), kept free of React and Convex so
// it is tested with plain vitest (the repo has no React test environment, see
// mutationRun.test.ts). The dialog builds `PublishFacts` from its queries, keeps
// a `Plan` in state, and sends `toArgs(...)` to `catalogue.publishEdition`.

export type CourseStatus = "seeded" | "active" | "completed";
export type SellerStage = "ready" | "not-granted" | "granted-no-payout-details" | "payments-unconfigured";
export type Listing = { amount: number; usdAmount?: number; eurAmount?: number };
export type PublishFacts = {
  status: CourseStatus;
  lessonCount: number;
  publicLinksAllowed: boolean;
  edition: {
    lang: string;
    name: string;
    source: boolean;
    status: "ready" | "translating" | "failed";
    published: boolean;
    publicToken: string | null;
  };
  listing: Listing | null;
  seller: SellerStage;
};
export type Plan = { markDone: boolean; listed: boolean; publicLink: boolean; paid: boolean; rands: string };
export type Step = "finish" | "access" | "price" | "review";
export type Blocker = "not-started" | "no-lessons" | "translating" | "failed";
export type PriceGate = "ok" | "needs-done" | "selling-off" | "not-seller" | "no-payout-details";
export type ParsedPrice = { ok: true; cents: number } | { ok: false; reason: "empty" | "format" | "too-low" | "too-high" };
export type Audience = "private" | "private-paid" | "link-free" | "link-paid" | "members-free" | "open-paid" | "open-free";
export type PriceArg = "keep" | "free" | { amount: number; usdAmount?: number; eurAmount?: number };
export type PublishArgs = {
  topicSlug: string;
  lang: string;
  markDone: boolean;
  listed: boolean;
  publicLink: boolean;
  price: PriceArg;
};
export type ReviewLine = { key: string; values?: Record<string, string>; tone: "plain" | "danger"; step: Step };

// The server's bounds (market.ts boundedPrice): R0.01 to R1 000 000, in cents.
const MAX_CENTS = 100_000_000;

// What stops this Edition going live. It does not stop it going offline: when
// isLive(f) is also true (lessons withdrawn, or a re-translate flipped the ready
// job back to translating/failed), the sheet shows the blocker AND Take offline,
// which never goes live, so the server accepts it.
export function blocker(f: PublishFacts): Blocker | null {
  if (f.status === "seeded") return "not-started";
  if (f.lessonCount === 0) return "no-lessons";
  if (f.edition.status === "translating") return "translating";
  if (f.edition.status === "failed") return "failed";
  return null;
}

export function headerState(published: boolean, publicToken: string | null, priced: boolean): "live" | "draft" {
  return published || publicToken !== null || priced ? "live" : "draft";
}

// Listed, linked or priced. Priced counts on its own because checkout ignores
// the publish row: an unlisted priced Edition is still buyable by its address.
export function isLive(f: PublishFacts): boolean {
  return headerState(f.edition.published, f.edition.publicToken, f.listing !== null) === "live";
}

// The locale's decimal mark ("," for af/es/fr), so the seeded input, the kept
// price and the review lines read the way the owner types. parsePrice reads both.
export function decimalSep(locale: string): string {
  return new Intl.NumberFormat(locale).formatToParts(1.5).find((p) => p.type === "decimal")?.value ?? ".";
}

export function randsInput(cents: number, sep = "."): string {
  const whole = Math.floor(cents / 100);
  const part = cents % 100;
  return part === 0 ? String(whole) : `${whole}${sep}${String(part).padStart(2, "0")}`;
}

export function initialPlan(f: PublishFacts, sep = "."): Plan {
  return {
    markDone: false,
    listed: isLive(f) ? f.edition.published : true,
    publicLink: f.edition.publicToken !== null,
    paid: f.listing !== null,
    rands: f.listing ? randsInput(f.listing.amount, sep) : "",
  };
}

export function steps(f: PublishFacts): Step[] {
  return f.status === "completed" ? ["access", "price", "review"] : ["finish", "access", "price", "review"];
}

export function startStep(f: PublishFacts): Step {
  if (isLive(f)) return "review";
  return f.status === "completed" ? "access" : "finish";
}

export function priceGate(f: PublishFacts, plan: Plan): PriceGate {
  if (f.status !== "completed" && !plan.markDone) return "needs-done";
  if (f.seller === "payments-unconfigured") return "selling-off";
  if (f.seller === "not-granted") return "not-seller";
  if (f.seller === "granted-no-payout-details") return "no-payout-details";
  return "ok";
}

// Rand as owners type it: "150", "R150", "1 500", "149,99" (af/es/fr decimal
// comma). Cents come from string math, never parseFloat.
export function parsePrice(raw: string): ParsedPrice {
  let s = raw.trim().replace(/^r/i, "").replace(/\s/g, "");
  if (s === "") return { ok: false, reason: "empty" };
  if (s.split(",").length === 2 && !s.includes(".")) s = s.replace(",", ".");
  const m = /^(\d+)(?:\.(\d{1,2}))?$/.exec(s);
  if (!m) return { ok: false, reason: "format" };
  const cents = Number(m[1]) * 100 + Number((m[2] ?? "").padEnd(2, "0"));
  if (cents < 1) return { ok: false, reason: "too-low" };
  if (cents > MAX_CENTS) return { ok: false, reason: "too-high" };
  return { ok: true, cents };
}

export function lowPrice(cents: number): boolean {
  return cents < 1000;
}

// Whether the plan writes a new price: Paid, not a kept price the owner can no
// longer change, and not the amount already listed.
function priceChanging(f: PublishFacts, plan: Plan): boolean {
  if (!plan.paid) return false;
  if (f.listing && priceGate(f, plan) !== "ok") return false;
  const parsed = parsePrice(plan.rands);
  return !(parsed.ok && f.listing?.amount === parsed.cents);
}

export function priceArg(f: PublishFacts, plan: Plan): PriceArg {
  if (!plan.paid) return f.listing ? "free" : "keep";
  if (!priceChanging(f, plan)) return "keep";
  const parsed = parsePrice(plan.rands);
  // An unparsed amount never reaches the server: `errors` disables the button.
  const amount = parsed.ok ? parsed.cents : NaN;
  if (!f.listing) return { amount };
  return { amount, usdAmount: f.listing.usdAmount, eurAmount: f.listing.eurAmount };
}

export function errors(f: PublishFacts, plan: Plan): string[] {
  const out: string[] = [];
  if (priceChanging(f, plan)) {
    if (priceGate(f, plan) === "needs-done") out.push("needs-done");
    const parsed = parsePrice(plan.rands);
    if (!parsed.ok) out.push(parsed.reason);
  }
  if (plan.publicLink && f.edition.publicToken === null && !f.publicLinksAllowed) out.push("links-off");
  return out;
}

export function toArgs(slug: string, f: PublishFacts, plan: Plan): PublishArgs | null {
  const args: PublishArgs = {
    topicSlug: slug,
    lang: f.edition.lang,
    markDone: plan.markDone && f.status !== "completed",
    listed: plan.listed,
    publicLink: plan.publicLink,
    price: priceArg(f, plan),
  };
  const unchanged =
    !args.markDone &&
    args.listed === f.edition.published &&
    args.publicLink === (f.edition.publicToken !== null) &&
    args.price === "keep";
  return unchanged ? null : args;
}

// Who can open the Edition under this plan. Mirrors guestEntrance.slugOpenLangs
// (listed and priced or linked opens by slug) and edition.ts, where a Public
// link on a paid Edition opens only the Preview.
export function audience(plan: Plan): Audience {
  if (plan.listed) return plan.paid ? "open-paid" : plan.publicLink ? "open-free" : "members-free";
  if (plan.publicLink) return plan.paid ? "link-paid" : "link-free";
  return plan.paid ? "private-paid" : "private";
}

export function reviewLines(f: PublishFacts, plan: Plan, sep = "."): ReviewLine[] {
  const lines: ReviewLine[] = [];
  if (plan.markDone && f.status !== "completed") lines.push({ key: "lineMarkDone", tone: "plain", step: "finish" });
  if (plan.listed !== f.edition.published) {
    lines.push({ key: plan.listed ? "lineListOn" : "lineListOff", tone: "plain", step: "access" });
  }
  if (plan.publicLink !== (f.edition.publicToken !== null)) {
    lines.push(
      plan.publicLink
        ? { key: "lineLinkOn", tone: "plain", step: "access" }
        : { key: "lineLinkOff", tone: "danger", step: "access" },
    );
  }
  const price = priceArg(f, plan);
  if (price === "free") lines.push({ key: "linePriceFree", tone: "danger", step: "price" });
  // An unparsed amount (NaN) gets no line: errors() already names the problem.
  else if (price !== "keep" && Number.isInteger(price.amount)) {
    const to = randsInput(price.amount, sep);
    lines.push(
      f.listing
        ? { key: "linePriceChange", values: { from: randsInput(f.listing.amount, sep), to }, tone: "plain", step: "price" }
        : { key: "linePriceSet", values: { price: to }, tone: "plain", step: "price" },
    );
  }
  return lines;
}

export function offlineArgs(slug: string, f: PublishFacts, stopSelling: boolean): PublishArgs {
  return {
    topicSlug: slug,
    lang: f.edition.lang,
    markDone: false,
    listed: false,
    publicLink: false,
    price: stopSelling && f.listing ? "free" : "keep",
  };
}

const REFUSALS = new Map<string, string>(Object.entries({
  "edition-not-ready": "errEditionNotReady",
  "not-started": "errNotStarted",
  "no-lessons": "errNoLessons",
  "needs-done": "errNeedsDone",
  "selling-off": "errSellingOff",
  "not-seller": "errNotSeller",
  "no-payout-details": "errNoPayout",
  "bad-price": "errBadPrice",
  "links-off": "errLinksOff",
}));

// The `Publish` catalogue key for a server refusal tag (`refusalTag` in
// mutationRun.ts reads the tag).
export function refusalKey(tag: string): string {
  return REFUSALS.get(tag) ?? "errorGeneric";
}
