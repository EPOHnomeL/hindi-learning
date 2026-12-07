import { expect, test } from "vitest";
import {
  audience,
  blocker,
  decimalSep,
  errors,
  headerState,
  initialPlan,
  isLive,
  lowPrice,
  offlineArgs,
  parsePrice,
  priceArg,
  priceGate,
  randsInput,
  refusalKey,
  reviewLines,
  startStep,
  steps,
  toArgs,
  type Plan,
  type PublishFacts,
} from "./publishDerive";

const facts = (over: Partial<PublishFacts> = {}, edition: Partial<PublishFacts["edition"]> = {}): PublishFacts => ({
  status: "active",
  lessonCount: 3,
  publicLinksAllowed: true,
  listing: null,
  seller: "ready",
  ...over,
  edition: { lang: "en", name: "English", source: true, status: "ready", published: false, publicToken: null, ...edition },
});
const live = facts({ status: "completed", listing: { amount: 15000 } }, { published: true, publicToken: "tok" });
const plan = (over: Partial<Plan> = {}): Plan => ({
  markDone: false,
  listed: true,
  publicLink: false,
  paid: false,
  rands: "",
  ...over,
});

test("blocker names the first reason the Edition can't be published", () => {
  expect(blocker(facts({ status: "seeded", lessonCount: 0 }))).toBe("not-started");
  expect(blocker(facts({ lessonCount: 0 }))).toBe("no-lessons");
  expect(blocker(facts({}, { status: "translating" }))).toBe("translating");
  expect(blocker(facts({}, { status: "failed" }))).toBe("failed");
  expect(blocker(facts())).toBeNull();
});

test("a blocked Edition that is already live can still be taken offline", () => {
  // Every lesson withdrawn, or a re-translate that flipped the ready job back:
  // the Edition stays listed and linked, so the sheet shows the blocker AND
  // Take offline (offlineArgs never goes live, so the server accepts it).
  for (const f of [
    facts({ lessonCount: 0 }, { published: true }),
    facts({}, { lang: "es", source: false, status: "translating", publicToken: "tok" }),
    facts({ listing: { amount: 15000 } }, { lang: "es", source: false, status: "failed" }),
  ]) {
    expect(blocker(f)).not.toBeNull();
    expect(isLive(f)).toBe(true);
    const off = offlineArgs("hindi", f, true);
    expect([off.listed, off.publicLink, off.markDone]).toEqual([false, false, false]);
    expect(typeof off.price).toBe("string");
  }
});

test("any one of listed, linked or priced makes an Edition live", () => {
  expect(isLive(facts())).toBe(false);
  expect(isLive(facts({}, { published: true }))).toBe(true);
  expect(isLive(facts({}, { publicToken: "tok" }))).toBe(true);
  expect(isLive(facts({ listing: { amount: 100 } }))).toBe(true);
  expect(headerState(false, null, false)).toBe("draft");
  expect(headerState(true, null, false)).toBe("live");
  expect(headerState(false, "tok", false)).toBe("live");
  expect(headerState(false, null, true)).toBe("live");
});

test("the plan opens on the Edition's current state, or a sensible first publish", () => {
  expect(initialPlan(live)).toEqual({ markDone: false, listed: true, publicLink: true, paid: true, rands: "150" });
  expect(initialPlan(facts())).toEqual({ markDone: false, listed: true, publicLink: false, paid: false, rands: "" });
  // A live but unlisted Edition stays unlisted.
  expect(initialPlan(facts({}, { publicToken: "tok" })).listed).toBe(false);
});

test("the finish step shows only while the course isn't done; a live Edition opens on review", () => {
  expect(steps(facts())).toEqual(["finish", "access", "price", "review"]);
  expect(steps(facts({ status: "completed" }))).toEqual(["access", "price", "review"]);
  expect(startStep(facts())).toBe("finish");
  expect(startStep(facts({ status: "completed" }))).toBe("access");
  expect(startStep(live)).toBe("review");
});

test("priceGate gives the first reason Paid is off", () => {
  expect(priceGate(facts(), plan())).toBe("needs-done");
  expect(priceGate(facts(), plan({ markDone: true }))).toBe("ok");
  const done = { status: "completed" as const };
  expect(priceGate(facts({ ...done, seller: "payments-unconfigured" }), plan())).toBe("selling-off");
  expect(priceGate(facts({ ...done, seller: "not-granted" }), plan())).toBe("not-seller");
  expect(priceGate(facts({ ...done, seller: "granted-no-payout-details" }), plan())).toBe("no-payout-details");
  expect(priceGate(facts(done), plan())).toBe("ok");
});

test("parsePrice reads rand the way owners type it, with string math", () => {
  const ok = (cents: number) => ({ ok: true, cents });
  expect(parsePrice("150")).toEqual(ok(15000));
  expect(parsePrice("150.5")).toEqual(ok(15050));
  expect(parsePrice("150.50")).toEqual(ok(15050));
  expect(parsePrice("R150")).toEqual(ok(15000));
  expect(parsePrice(" r 150 ")).toEqual(ok(15000));
  expect(parsePrice("1 500")).toEqual(ok(150000));
  expect(parsePrice("149,99")).toEqual(ok(14999));
  expect(parsePrice("0.01")).toEqual(ok(1));
  expect(parsePrice("1000000")).toEqual(ok(100_000_000));
  const no = (reason: string) => ({ ok: false, reason });
  expect(parsePrice("")).toEqual(no("empty"));
  expect(parsePrice("  ")).toEqual(no("empty"));
  for (const bad of ["abc", "1abc", "1.234", "1,2.3", "-5", "1,000,00"]) expect(parsePrice(bad)).toEqual(no("format"));
  expect(parsePrice("0")).toEqual(no("too-low"));
  expect(parsePrice("0.00")).toEqual(no("too-low"));
  expect(parsePrice("1000000.01")).toEqual(no("too-high"));
});

test("a price under R10 is flagged as low", () => {
  expect(lowPrice(999)).toBe(true);
  expect(lowPrice(1000)).toBe(false);
});

test("priceArg sends keep, free or a new amount carrying the regional prices", () => {
  const regional = facts({ status: "completed", listing: { amount: 15000, usdAmount: 999, eurAmount: 899 } });
  expect(priceArg(regional, plan({ paid: true, rands: "150" }))).toBe("keep");
  expect(priceArg(regional, plan({ paid: true, rands: "200" }))).toEqual({ amount: 20000, usdAmount: 999, eurAmount: 899 });
  expect(priceArg(regional, plan({ paid: false }))).toBe("free");
  expect(priceArg(facts(), plan({ paid: false }))).toBe("keep");
  // A seller who can no longer price keeps what is there.
  const gated = facts({ status: "completed", seller: "not-granted", listing: { amount: 15000 } });
  expect(priceArg(gated, plan({ paid: true, rands: "200" }))).toBe("keep");
  // A first price on a course with no listing.
  expect(priceArg(facts({ status: "completed" }), plan({ paid: true, rands: "99" }))).toEqual({ amount: 9900 });
});

test("errors block the primary button only for a real problem", () => {
  expect(errors(facts(), plan({ paid: true, rands: "150" }))).toEqual(["needs-done"]);
  expect(errors(facts(), plan({ paid: true, rands: "150", markDone: true }))).toEqual([]);
  expect(errors(facts({ status: "completed" }), plan({ paid: true, rands: "" }))).toEqual(["empty"]);
  expect(errors(facts({ status: "completed" }), plan({ paid: true, rands: "abc" }))).toEqual(["format"]);
  // An unchanged price is not re-validated.
  expect(errors(live, plan({ paid: true, rands: "150", publicLink: true }))).toEqual([]);
  expect(errors(facts(), plan({ paid: false, rands: "abc" }))).toEqual([]);
  expect(errors(facts({ publicLinksAllowed: false }), plan({ publicLink: true }))).toEqual(["links-off"]);
  // A link that is already on can stay on.
  expect(errors(facts({ publicLinksAllowed: false }, { publicToken: "tok" }), plan({ publicLink: true }))).toEqual([]);
});

test("toArgs is null when nothing changes, and the full desired state otherwise", () => {
  expect(toArgs("hindi", live, initialPlan(live))).toBeNull();
  expect(toArgs("hindi", facts({ status: "completed" }), plan({ markDone: true, listed: false }))).toBeNull();
  expect(toArgs("hindi", facts(), plan({ markDone: true, publicLink: true, paid: true, rands: "150" }))).toEqual({
    topicSlug: "hindi",
    lang: "en",
    markDone: true,
    listed: true,
    publicLink: true,
    price: { amount: 15000 },
  });
});

test("audience mirrors the slug entrance and the paid Preview", () => {
  expect(audience(plan({ listed: false }))).toBe("private");
  expect(audience(plan({ listed: false, paid: true }))).toBe("private-paid");
  expect(audience(plan({ listed: false, publicLink: true }))).toBe("link-free");
  expect(audience(plan({ listed: false, publicLink: true, paid: true }))).toBe("link-paid");
  expect(audience(plan({ listed: true }))).toBe("members-free");
  expect(audience(plan({ listed: true, paid: true }))).toBe("open-paid");
  expect(audience(plan({ listed: true, paid: true, publicLink: true }))).toBe("open-paid");
  expect(audience(plan({ listed: true, publicLink: true }))).toBe("open-free");
});

test("reviewLines lists only the real changes, with their step and tone", () => {
  expect(reviewLines(live, initialPlan(live))).toEqual([]);
  expect(reviewLines(facts(), plan({ markDone: true, publicLink: true, paid: true, rands: "150" }))).toEqual([
    { key: "lineMarkDone", tone: "plain", step: "finish" },
    { key: "lineListOn", tone: "plain", step: "access" },
    { key: "lineLinkOn", tone: "plain", step: "access" },
    { key: "linePriceSet", values: { price: "150" }, tone: "plain", step: "price" },
  ]);
  expect(reviewLines(live, plan({ listed: false, publicLink: false, paid: false }))).toEqual([
    { key: "lineListOff", tone: "plain", step: "access" },
    { key: "lineLinkOff", tone: "danger", step: "access" },
    { key: "linePriceFree", tone: "danger", step: "price" },
  ]);
  expect(reviewLines(live, plan({ publicLink: true, paid: true, rands: "199.50" }))).toEqual([
    { key: "linePriceChange", values: { from: "150", to: "199.50" }, tone: "plain", step: "price" },
  ]);
});

test("reviewLines never prints an amount the owner hasn't typed validly", () => {
  // errors() reports the reason and blocks the button; review must not read "RNaN.NaN".
  const done = facts({ status: "completed" });
  for (const rands of ["", "abc", "0", "1.234"]) {
    expect(reviewLines(done, plan({ paid: true, rands }))).toEqual([{ key: "lineListOn", tone: "plain", step: "access" }]);
    expect(reviewLines(live, plan({ publicLink: true, paid: true, rands }))).toEqual([]);
  }
  expect(JSON.stringify(reviewLines(live, plan({ paid: true, rands: "abc" })))).not.toContain("NaN");
});

test("amounts are shown with the owner's locale decimal mark", () => {
  expect(decimalSep("en")).toBe(".");
  expect(decimalSep("hi")).toBe(".");
  expect(decimalSep("ur")).toBe(".");
  expect(decimalSep("af")).toBe(",");
  expect(decimalSep("es")).toBe(",");
  expect(decimalSep("fr")).toBe(",");
  expect(randsInput(14999, ",")).toBe("149,99");
  expect(randsInput(15000, ",")).toBe("150");
  const priced = facts({ status: "completed", listing: { amount: 14999 } }, { published: true });
  expect(initialPlan(priced, ",").rands).toBe("149,99");
  // What the input was seeded with parses back to the same cents.
  expect(parsePrice(initialPlan(priced, ",").rands)).toEqual({ ok: true, cents: 14999 });
  expect(reviewLines(priced, plan({ paid: true, rands: "199,5" }), ",")).toEqual([
    { key: "linePriceChange", values: { from: "149,99", to: "199,50" }, tone: "plain", step: "price" },
  ]);
  expect(reviewLines(facts({ status: "completed" }), plan({ paid: true, rands: "99,99" }), ",")).toEqual([
    { key: "lineListOn", tone: "plain", step: "access" },
    { key: "linePriceSet", values: { price: "99,99" }, tone: "plain", step: "price" },
  ]);
});

test("offlineArgs unlists, drops the link, and stops selling only when asked", () => {
  const base = { topicSlug: "hindi", lang: "en", markDone: false, listed: false, publicLink: false };
  expect(offlineArgs("hindi", live, true)).toEqual({ ...base, price: "free" });
  expect(offlineArgs("hindi", live, false)).toEqual({ ...base, price: "keep" });
  expect(offlineArgs("hindi", facts({}, { published: true }), true)).toEqual({ ...base, price: "keep" });
});

test("refusalKey maps every server tag, and anything else to the generic line", () => {
  expect(refusalKey("edition-not-ready")).toBe("errEditionNotReady");
  expect(refusalKey("not-started")).toBe("errNotStarted");
  expect(refusalKey("no-lessons")).toBe("errNoLessons");
  expect(refusalKey("needs-done")).toBe("errNeedsDone");
  expect(refusalKey("selling-off")).toBe("errSellingOff");
  expect(refusalKey("not-seller")).toBe("errNotSeller");
  expect(refusalKey("no-payout-details")).toBe("errNoPayout");
  expect(refusalKey("bad-price")).toBe("errBadPrice");
  expect(refusalKey("links-off")).toBe("errLinksOff");
  expect(refusalKey("something-else")).toBe("errorGeneric");
  expect(refusalKey("")).toBe("errorGeneric");
  expect(refusalKey("toString")).toBe("errorGeneric");
});

test("the price ceiling never wraps between its digit groups", async () => {
  // Plain spaces let a 360px sheet break "R1" from "000 000".
  for (const code of ["en", "af", "es", "fr", "hi", "ur"]) {
    const { default: m } = (await import(`../../../../messages/${code}.json`)) as {
      default: { Publish: { errTooHigh: string } };
    };
    expect(m.Publish.errTooHigh, code).toMatch(/R1 000 000/);
  }
});

test("randsInput writes cents back as the owner would type them", () => {
  expect(randsInput(15000)).toBe("150");
  expect(randsInput(15050)).toBe("150.50");
  expect(randsInput(1)).toBe("0.01");
});
