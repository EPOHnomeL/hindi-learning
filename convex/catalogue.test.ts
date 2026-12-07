/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { ConvexError } from "convex/values";
import { api } from "./_generated/api";
import schema from "./schema";
import type { Id } from "./_generated/dataModel";
import { slugOpenLangs } from "./guestEntrance";

// Course publishing at the **Edition** grain (course-publishing commit 1): an
// owner marks one (Topic, language) Edition `published`, which is what lists it
// in the tenant catalogue. Publishing is a row in `publishedEditions`, NOT a
// `topics.status` value (that grain is superseded — see the ADR), so it composes
// with prices, public links and shares instead of folding into the authoring
// lifecycle.

const modules = import.meta.glob("./**/*.ts");

function asUser(t: ReturnType<typeof convexTest>, userId: Id<"users">) {
  return t.withIdentity({ subject: `${userId}|session` });
}
async function seedUser(t: ReturnType<typeof convexTest>, email: string) {
  return await t.run((ctx) => ctx.db.insert("users", { email }));
}
async function seedTopic(t: ReturnType<typeof convexTest>, ownerId: Id<"users">, slug: string) {
  return await t.run((ctx) => ctx.db.insert("topics", { ownerId, slug, title: slug, status: "completed" as const }));
}
async function readRows(t: ReturnType<typeof convexTest>, topicId: Id<"topics">) {
  return await t.run((ctx) =>
    ctx.db.query("publishedEditions").withIndex("by_topic", (q) => q.eq("topicId", topicId)).collect(),
  );
}

test("the owner publishes and unpublishes one Edition", async () => {
  const t = convexTest(schema, modules);
  const owner = await seedUser(t, "owner@example.com");
  const topicId = await seedTopic(t, owner, "hindi");

  // Unpublished is the absence of a `published: true` row — no row to start with.
  expect(await readRows(t, topicId)).toEqual([]);

  await asUser(t, owner).mutation(api.catalogue.setEditionPublished, {
    topicSlug: "hindi",
    lang: "en",
    published: true,
  });
  expect(await readRows(t, topicId)).toMatchObject([{ lang: "en", published: true }]);

  // Unpublishing flips the boolean in place (one row per Edition, never a second).
  await asUser(t, owner).mutation(api.catalogue.setEditionPublished, {
    topicSlug: "hindi",
    lang: "en",
    published: false,
  });
  expect(await readRows(t, topicId)).toMatchObject([{ lang: "en", published: false }]);

  // Re-publishing reuses that row.
  await asUser(t, owner).mutation(api.catalogue.setEditionPublished, {
    topicSlug: "hindi",
    lang: "en",
    published: true,
  });
  expect(await readRows(t, topicId)).toMatchObject([{ lang: "en", published: true }]);
});

test("publishing is idempotent", async () => {
  const t = convexTest(schema, modules);
  const owner = await seedUser(t, "owner@example.com");
  const topicId = await seedTopic(t, owner, "hindi");
  const args = { topicSlug: "hindi", lang: "en", published: true };
  await asUser(t, owner).mutation(api.catalogue.setEditionPublished, args);
  await asUser(t, owner).mutation(api.catalogue.setEditionPublished, args);
  expect(await readRows(t, topicId)).toHaveLength(1);
});

test("unpublishing an Edition that was never published writes nothing", async () => {
  const t = convexTest(schema, modules);
  const owner = await seedUser(t, "owner@example.com");
  const topicId = await seedTopic(t, owner, "hindi");
  await asUser(t, owner).mutation(api.catalogue.setEditionPublished, {
    topicSlug: "hindi",
    lang: "en",
    published: false,
  });
  expect(await readRows(t, topicId)).toEqual([]);
});

test("publish is owner-only: a non-owner and an anonymous caller are refused", async () => {
  const t = convexTest(schema, modules);
  const owner = await seedUser(t, "owner@example.com");
  const other = await seedUser(t, "other@example.com");
  const topicId = await seedTopic(t, owner, "hindi");
  const args = { topicSlug: "hindi", lang: "en", published: true };

  // A Share does not confer publish — this is the owner's decision alone.
  await t.run((ctx) => ctx.db.insert("shares", { topicId, viewerId: other, lang: "en" }));

  await expect(asUser(t, other).mutation(api.catalogue.setEditionPublished, args)).rejects.toThrow();
  await expect(t.mutation(api.catalogue.setEditionPublished, args)).rejects.toThrow();
  expect(await readRows(t, topicId)).toEqual([]);
});

test("only a real Edition can be published: a non-English language needs a ready translation", async () => {
  const t = convexTest(schema, modules);
  const owner = await seedUser(t, "owner@example.com");
  const topicId = await seedTopic(t, owner, "hindi");
  const es = { topicSlug: "hindi", lang: "es", published: true };

  // No translation job at all.
  await expect(asUser(t, owner).mutation(api.catalogue.setEditionPublished, es)).rejects.toThrow();

  // A job still translating is not yet an Edition.
  const jobId = await t.run((ctx) =>
    ctx.db.insert("translationJobs", { topicId, lang: "es", status: "translating", total: 1, done: 0, failed: 0 }),
  );
  await expect(asUser(t, owner).mutation(api.catalogue.setEditionPublished, es)).rejects.toThrow();

  await t.run((ctx) => ctx.db.patch(jobId, { status: "ready" as const }));
  await asUser(t, owner).mutation(api.catalogue.setEditionPublished, es);
  expect(await readRows(t, topicId)).toMatchObject([{ lang: "es", published: true }]);
});

// ---- catalogue.list: the signed-in home's "available courses" section --------

async function seedTenant(t: ReturnType<typeof convexTest>, slug: string) {
  await t.run((ctx) =>
    ctx.db.insert("tenants", {
      slug,
      displayName: slug,
      theme: { light: {} },
      flags: { certificates: true, translations: true, publicLinks: true, qa: true, seeding: true },
    }),
  );
}
async function seedTenantTopic(
  t: ReturnType<typeof convexTest>,
  ownerId: Id<"users">,
  slug: string,
  tenantSlug?: string,
) {
  return await t.run((ctx) =>
    ctx.db.insert("topics", { ownerId, slug, title: slug, status: "completed" as const, tenantSlug }),
  );
}
async function publish(t: ReturnType<typeof convexTest>, topicId: Id<"topics">, lang: string) {
  await t.run((ctx) => ctx.db.insert("publishedEditions", { topicId, lang, published: true }));
}

// The regression this replaced: the catalogue used to scope on `users.tenantSlug`,
// a field NO production path ever writes (`auth.ts` inserts `{ email }` and nothing
// else) — so it resolved to `undefined` for every real account and a tenant member
// saw an empty catalogue forever. The old test passed only because it seeded that
// impossible row shape by hand. Scope now follows the **host being browsed**, which
// is the only thing that actually knows the tenant. Note the single member below
// carries no tenant field at all: that IS the shape every sign-up has.
test("the catalogue is scoped to the tenant site being browsed", async () => {
  const t = convexTest(schema, modules);
  await seedTenant(t, "upf");
  const owner = await seedUser(t, "owner@example.com");
  const upfTopic = await seedTenantTopic(t, owner, "upf-course", "upf");
  const siteTopic = await seedTenantTopic(t, owner, "site-course");
  const awTopic = await seedTenantTopic(t, owner, "aw-course", "almighty-warriors");
  for (const id of [upfTopic, siteTopic, awTopic]) await publish(t, id, "en");

  const member = await seedUser(t, "member@example.com");
  const seen = async (tenantSlug: string | null) =>
    (await asUser(t, member).query(api.catalogue.list, { tenantSlug })).map((c) => c.slug);

  // On a tenant subdomain: that tenant's courses only, never the apex's or a
  // sibling tenant's.
  expect(await seen("upf")).toEqual(["upf-course"]);
  expect(await seen("almighty-warriors")).toEqual(["aw-course"]);
  // Symmetric on the default site: only the courses with no tenant at all.
  expect(await seen(null)).toEqual(["site-course"]);
});

test("the catalogue lists published courses only, and never the caller's own", async () => {
  const t = convexTest(schema, modules);
  const owner = await seedUser(t, "owner@example.com");
  const member = await seedUser(t, "member@example.com");
  const listed = await seedTenantTopic(t, owner, "listed");
  await seedTenantTopic(t, owner, "unlisted");
  const mine = await seedTenantTopic(t, member, "mine");
  await publish(t, listed, "en");
  await publish(t, mine, "en");

  // The caller's own courses are already their library — no duplicate card here.
  expect((await asUser(t, member).query(api.catalogue.list, { tenantSlug: null })).map((c) => c.slug)).toEqual(["listed"]);
  // Signed out there is no catalogue at all (it is a member surface).
  expect(await t.query(api.catalogue.list, { tenantSlug: null })).toEqual([]);
});

test("a card carries its Editions and its price, English first", async () => {
  const t = convexTest(schema, modules);
  const owner = await seedUser(t, "owner@example.com");
  const member = await seedUser(t, "member@example.com");
  const free = await seedTenantTopic(t, owner, "free-course");
  const paid = await seedTenantTopic(t, owner, "paid-course");
  await t.run((ctx) => ctx.db.patch(free, { mission: "Learn to read Hindi" }));
  await t.run(async (ctx) => {
    await ctx.db.insert("translationJobs", { topicId: free, lang: "es", status: "ready", total: 1, done: 1, failed: 0 });
    // A listed language whose translation is still running is not an Edition yet.
    await ctx.db.insert("translationJobs", { topicId: free, lang: "fr", status: "translating", total: 1, done: 0, failed: 0 });
  });
  await publish(t, free, "es");
  await publish(t, free, "en");
  await publish(t, free, "fr");
  await publish(t, paid, "en");
  await t.run((ctx) => ctx.db.insert("listings", { topicId: paid, lang: "en", amount: 25000, currency: "zar" }));

  const cards = await asUser(t, member).query(api.catalogue.list, { tenantSlug: null });
  expect(cards.find((c) => c.slug === "free-course")).toMatchObject({
    title: "free-course",
    mission: "Learn to read Hindi",
    // English first, and no `fr` — its Edition isn't ready.
    langs: [{ lang: "en" }, { lang: "es" }],
    // `null` price = there is a free Edition to read.
    price: null,
  });
  expect(cards.find((c) => c.slug === "paid-course")).toMatchObject({
    price: { amount: 25000, currency: "zar" },
  });
});

test("the owner's Editions panel reports each Edition's published state", async () => {
  const t = convexTest(schema, modules);
  const owner = await seedUser(t, "owner@example.com");
  const topicId = await seedTopic(t, owner, "hindi");
  await t.run((ctx) =>
    ctx.db.insert("translationJobs", { topicId, lang: "es", status: "ready", total: 1, done: 1, failed: 0 }),
  );

  const editions = async () =>
    (await asUser(t, owner).query(api.translate.editions, { topicSlug: "hindi" }))!.editions.map((e) => [
      e.lang,
      e.published,
    ]);
  expect(await editions()).toEqual([
    ["en", false],
    ["es", false],
  ]);

  await asUser(t, owner).mutation(api.catalogue.setEditionPublished, {
    topicSlug: "hindi",
    lang: "es",
    published: true,
  });
  expect(await editions()).toEqual([
    ["en", false],
    ["es", true],
  ]);
});

test("unpublishing a language whose Edition has gone away still works", async () => {
  const t = convexTest(schema, modules);
  const owner = await seedUser(t, "owner@example.com");
  const topicId = await seedTopic(t, owner, "hindi");
  await t.run((ctx) => ctx.db.insert("publishedEditions", { topicId, lang: "es", published: true }));

  // The ready-Edition guard is create-side only, so an owner can always take a
  // stranded Edition out of the catalogue (mirrors clearEditionPrice staying un-gated).
  await asUser(t, owner).mutation(api.catalogue.setEditionPublished, {
    topicSlug: "hindi",
    lang: "es",
    published: false,
  });
  expect(await readRows(t, topicId)).toMatchObject([{ lang: "es", published: false }]);
});

// ---- publishEdition: the guided Publish dialog's one atomic write (ADR 0038) ----
//
// One owner-only mutation takes the WHOLE desired state of one Edition (mark the
// course done, listed, public link, price) and either writes all of it or none
// of it. Prechecks throw tagged ConvexErrors the dialog maps onto copy; the
// shared writer helpers stay the backstop. An existing link is never re-minted
// and `price: "keep"` never touches a listing, so regional prices survive.

type PriceArg = "keep" | "free" | { amount: number; usdAmount?: number; eurAmount?: number };
type Plan = { topicSlug: string; lang: string; markDone: boolean; listed: boolean; publicLink: boolean; price: PriceArg };

describe("publishEdition", () => {
  const PAYFAST = {
    PAYFAST_MERCHANT_ID: "10000100",
    PAYFAST_MERCHANT_KEY: "46f0cd694581a",
    PAYFAST_PASSPHRASE: "jt7NOE43FZPn",
  };
  beforeAll(() => Object.assign(process.env, PAYFAST));
  afterAll(() => {
    for (const k of Object.keys(PAYFAST)) delete process.env[k];
  });
  async function sellingOff<T>(fn: () => Promise<T>): Promise<T> {
    for (const k of Object.keys(PAYFAST)) delete process.env[k];
    try {
      return await fn();
    } finally {
      Object.assign(process.env, PAYFAST);
    }
  }

  const PAYOUT = { accountHolder: "A. Author", bank: "FNB", accountNumber: "62000000001", branchCode: "250655" };
  const plan = (over: Partial<Plan> = {}): Plan => ({
    topicSlug: "hindi",
    lang: "en",
    markDone: false,
    listed: false,
    publicLink: false,
    price: "keep",
    ...over,
  });
  const goLive = plan({ markDone: true, listed: true, publicLink: true, price: { amount: 15000 } });

  async function course(
    t: ReturnType<typeof convexTest>,
    opts: { status?: "seeded" | "active" | "completed"; tenantSlug?: string; lessons?: boolean; seller?: "ready" | "granted" } = {},
  ) {
    const owner = await seedUser(t, "owner@example.com");
    const topicId = await t.run((ctx) =>
      ctx.db.insert("topics", {
        ownerId: owner,
        slug: "hindi",
        title: "hindi",
        status: opts.status ?? "active",
        tenantSlug: opts.tenantSlug,
      }),
    );
    if (opts.lessons !== false) {
      await t.run((ctx) => ctx.db.insert("lessons", { topicId, key: "l1", seq: 1, title: "Lesson 1" }));
    }
    if (opts.seller === "ready") await t.run((ctx) => ctx.db.insert("sellers", { userId: owner, payout: PAYOUT }));
    if (opts.seller === "granted") await t.run((ctx) => ctx.db.insert("sellers", { userId: owner }));
    return { owner, topicId };
  }
  async function tenant(t: ReturnType<typeof convexTest>, slug: string, publicLinks: boolean) {
    await t.run((ctx) =>
      ctx.db.insert("tenants", {
        slug,
        displayName: slug,
        theme: { light: {} },
        flags: { certificates: true, translations: true, publicLinks, qa: true, seeding: true },
      }),
    );
  }
  async function snapshot(t: ReturnType<typeof convexTest>, topicId: Id<"topics">) {
    return await t.run(async (ctx) => {
      const topic = (await ctx.db.get(topicId))!;
      const byTopic = <T extends "publishedEditions" | "publicLinks" | "listings">(table: T) =>
        ctx.db
          .query(table)
          .withIndex("by_topic", (q) => q.eq("topicId", topicId))
          .collect();
      return {
        status: topic.status,
        publicToken: topic.publicToken ?? null,
        published: (await byTopic("publishedEditions")).map((r) => ({ lang: r.lang, published: r.published })),
        links: (await byTopic("publicLinks")).map((r) => ({ lang: r.lang, token: r.token })),
        listings: (await byTopic("listings")).map((r) => ({
          lang: r.lang,
          amount: r.amount,
          currency: r.currency,
          usdAmount: r.usdAmount,
          eurAmount: r.eurAmount,
        })),
      };
    });
  }
  async function tag(p: Promise<unknown>): Promise<string> {
    try {
      await p;
      return "resolved";
    } catch (e) {
      return e instanceof ConvexError && typeof e.data === "string" ? e.data : `untagged: ${String(e)}`;
    }
  }
  const run = (t: ReturnType<typeof convexTest>, owner: Id<"users">, args: Plan) =>
    asUser(t, owner).mutation(api.catalogue.publishEdition, args);

  test("a first publish marks done, lists, links and prices in one call", async () => {
    const t = convexTest(schema, modules);
    const { owner, topicId } = await course(t, { seller: "ready" });
    const { publicToken } = await run(t, owner, goLive);
    const s = await snapshot(t, topicId);
    expect(s.status).toBe("completed");
    expect(s.published).toEqual([{ lang: "en", published: true }]);
    expect(publicToken).toEqual(expect.any(String));
    expect(s.publicToken).toBe(publicToken);
    expect(s.listings).toEqual([{ lang: "en", amount: 15000, currency: "zar", usdAmount: undefined, eurAmount: undefined }]);

    // Downstream: the signed-out slug entrance opens English, and the course now
    // passes the status half of certificate eligibility (certificates.ts isEligible).
    const open = await t.run(async (ctx) => [...(await slugOpenLangs(ctx, (await ctx.db.get(topicId))!))]);
    expect(open).toEqual(["en"]);
  });

  test("selling off refuses the whole plan and writes nothing", async () => {
    const t = convexTest(schema, modules);
    const { owner, topicId } = await course(t, { seller: "ready" });
    const before = await snapshot(t, topicId);
    expect(await sellingOff(() => tag(run(t, owner, goLive)))).toBe("selling-off");
    expect(await snapshot(t, topicId)).toEqual(before);
    expect(before).toMatchObject({ status: "active", publicToken: null, published: [], listings: [] });
  });

  test("an unready Seller is refused by stage, and nothing is written", async () => {
    const t1 = convexTest(schema, modules);
    const a = await course(t1);
    const before1 = await snapshot(t1, a.topicId);
    expect(await tag(run(t1, a.owner, goLive))).toBe("not-seller");
    expect(await snapshot(t1, a.topicId)).toEqual(before1);

    const t2 = convexTest(schema, modules);
    const b = await course(t2, { seller: "granted" });
    const before2 = await snapshot(t2, b.topicId);
    expect(await tag(run(t2, b.owner, goLive))).toBe("no-payout-details");
    expect(await snapshot(t2, b.topicId)).toEqual(before2);
  });

  test("a price needs the course done, and marking it done in the same plan is enough", async () => {
    const t = convexTest(schema, modules);
    const { owner, topicId } = await course(t, { seller: "ready" });
    expect(await tag(run(t, owner, plan({ price: { amount: 15000 } })))).toBe("needs-done");
    expect((await snapshot(t, topicId)).listings).toEqual([]);
    await run(t, owner, plan({ markDone: true, price: { amount: 15000 } }));
    expect(await snapshot(t, topicId)).toMatchObject({ status: "completed", listings: [{ amount: 15000 }] });
  });

  test("an English link that is already on is never re-minted", async () => {
    const t = convexTest(schema, modules);
    const { owner, topicId } = await course(t);
    const { publicToken: first } = await run(t, owner, plan({ publicLink: true }));
    const { publicToken: again } = await run(t, owner, plan({ publicLink: true, listed: true }));
    expect(again).toBe(first);
    expect((await snapshot(t, topicId)).publicToken).toBe(first);
    // The Sharing tab's own toggle still rotates (regenerate is its job).
    const rotated = await asUser(t, owner).mutation(api.shares.setEditionPublic, {
      topicSlug: "hindi",
      lang: "en",
      isPublic: true,
    });
    expect(rotated).not.toBe(first);
  });

  test("turning the link off clears the token and the English publicLinks row", async () => {
    const t = convexTest(schema, modules);
    const { owner, topicId } = await course(t);
    await run(t, owner, plan({ publicLink: true }));
    await t.run((ctx) => ctx.db.insert("publicLinks", { topicId, lang: "en", token: "legacy-link" }));
    const { publicToken } = await run(t, owner, plan({ publicLink: false }));
    expect(publicToken).toBeNull();
    expect(await snapshot(t, topicId)).toMatchObject({ publicToken: null, links: [] });
  });

  test("a tenant with links off refuses a new link and rolls back the whole plan", async () => {
    const t = convexTest(schema, modules);
    await tenant(t, "upf", false);
    const { owner, topicId } = await course(t, { tenantSlug: "upf" });
    const before = await snapshot(t, topicId);
    expect(await tag(run(t, owner, plan({ markDone: true, listed: true, publicLink: true })))).toBe("links-off");
    expect(await snapshot(t, topicId)).toEqual(before);
    await run(t, owner, plan({ markDone: true, listed: true }));
    expect(await snapshot(t, topicId)).toMatchObject({ status: "completed", published: [{ lang: "en", published: true }] });

    // A tenant slug with no tenants row fails closed, like assertTenantFlag.
    const t2 = convexTest(schema, modules);
    const ghost = await course(t2, { tenantSlug: "ghost" });
    expect(await tag(run(t2, ghost.owner, plan({ publicLink: true })))).toBe("links-off");
  });

  test("keep leaves regional prices alone; a new ZAR amount carries them", async () => {
    const t = convexTest(schema, modules);
    const { owner, topicId } = await course(t, { status: "completed", seller: "ready" });
    await t.run((ctx) =>
      ctx.db.insert("listings", { topicId, lang: "en", amount: 15000, currency: "zar", usdAmount: 999, eurAmount: 899 }),
    );
    await t.run(async (ctx) => {
      const s = await ctx.db.query("sellers").withIndex("by_user", (q) => q.eq("userId", owner)).unique();
      await ctx.db.delete(s!._id);
    });
    await run(t, owner, plan({ listed: true }));
    expect((await snapshot(t, topicId)).listings).toEqual([
      { lang: "en", amount: 15000, currency: "zar", usdAmount: 999, eurAmount: 899 },
    ]);

    await t.run((ctx) => ctx.db.insert("sellers", { userId: owner, payout: PAYOUT }));
    await run(t, owner, plan({ listed: true, price: { amount: 20000, usdAmount: 999, eurAmount: 899 } }));
    expect((await snapshot(t, topicId)).listings).toEqual([
      { lang: "en", amount: 20000, currency: "zar", usdAmount: 999, eurAmount: 899 },
    ]);
  });

  test("free deletes the listing with selling off and no Seller row", async () => {
    const t = convexTest(schema, modules);
    const { owner, topicId } = await course(t, { status: "completed" });
    await t.run((ctx) => ctx.db.insert("listings", { topicId, lang: "en", amount: 15000, currency: "zar" }));
    await sellingOff(() => run(t, owner, plan({ price: "free" })));
    expect((await snapshot(t, topicId)).listings).toEqual([]);
  });

  test("a price outside 1..100 000 000 minor units is bad-price", async () => {
    const t = convexTest(schema, modules);
    const { owner, topicId } = await course(t, { status: "completed", seller: "ready" });
    for (const amount of [0, 1.5, 100_000_001]) {
      expect(await tag(run(t, owner, plan({ price: { amount } })))).toBe("bad-price");
    }
    expect(await tag(run(t, owner, plan({ price: { amount: 15000, usdAmount: 0 } })))).toBe("bad-price");
    expect((await snapshot(t, topicId)).listings).toEqual([]);
    await run(t, owner, plan({ price: { amount: 1 } }));
    expect((await snapshot(t, topicId)).listings).toMatchObject([{ amount: 1 }]);
    await run(t, owner, plan({ price: { amount: 100_000_000 } }));
    expect((await snapshot(t, topicId)).listings).toMatchObject([{ amount: 100_000_000 }]);
  });

  test("a seeded course refuses marking done and going live", async () => {
    const t = convexTest(schema, modules);
    const { owner, topicId } = await course(t, { status: "seeded" });
    expect(await tag(run(t, owner, plan({ markDone: true })))).toBe("not-started");
    expect(await tag(run(t, owner, plan({ listed: true })))).toBe("not-started");
    expect((await snapshot(t, topicId)).status).toBe("seeded");
  });

  test("a course with nothing to read can't go live, but can be taken offline", async () => {
    const t = convexTest(schema, modules);
    const { owner, topicId } = await course(t, { lessons: false });
    await t.run((ctx) => ctx.db.insert("lessons", { topicId, key: "old", seq: 1, title: "Old", supersededBy: "new" }));
    expect(await tag(run(t, owner, plan({ listed: true })))).toBe("no-lessons");
    expect(await tag(run(t, owner, plan()))).toBe("resolved");
  });

  test("a non-English Edition needs a ready translation to go live", async () => {
    const t = convexTest(schema, modules);
    const { owner, topicId } = await course(t);
    const es = plan({ lang: "es", listed: true, publicLink: true });
    const before = await snapshot(t, topicId);
    expect(await tag(run(t, owner, es))).toBe("edition-not-ready");
    expect(await snapshot(t, topicId)).toEqual(before);

    await t.run((ctx) =>
      ctx.db.insert("translationJobs", { topicId, lang: "es", status: "ready", total: 1, done: 1, failed: 0 }),
    );
    const { publicToken } = await run(t, owner, es);
    const s = await snapshot(t, topicId);
    expect(s.published).toEqual([{ lang: "es", published: true }]);
    expect(s.links).toEqual([{ lang: "es", token: publicToken }]);
    expect(s.publicToken).toBeNull();
  });

  test("a live translated Edition whose job went back to translating or failed can still be taken offline", async () => {
    for (const status of ["translating", "failed"] as const) {
      const t = convexTest(schema, modules);
      const { owner, topicId } = await course(t);
      const job = await t.run((ctx) =>
        ctx.db.insert("translationJobs", { topicId, lang: "es", status: "ready", total: 1, done: 1, failed: 0 }),
      );
      await run(t, owner, plan({ lang: "es", listed: true, publicLink: true }));
      // A re-translate (startTranslation) or a failed fire (failTranslation) flips the job.
      await t.run((ctx) => ctx.db.patch(job, { status }));
      expect(await tag(run(t, owner, plan({ lang: "es", listed: true })))).toBe("edition-not-ready");
      expect(await tag(run(t, owner, plan({ lang: "es" })))).toBe("resolved");
      expect(await snapshot(t, topicId)).toMatchObject({ published: [{ lang: "es", published: false }], links: [] });
    }
  });

  test("markDone false never reopens a completed course", async () => {
    const t = convexTest(schema, modules);
    const { owner, topicId } = await course(t, { status: "completed" });
    await run(t, owner, plan({ listed: true }));
    expect((await snapshot(t, topicId)).status).toBe("completed");
  });

  test("take offline: keep leaves the price, free removes it, and a never-listed Edition gets no row", async () => {
    const t = convexTest(schema, modules);
    const { owner, topicId } = await course(t, { status: "completed", seller: "ready" });
    const offline = plan();
    // Never published: no publishedEditions row appears.
    await run(t, owner, offline);
    expect((await snapshot(t, topicId)).published).toEqual([]);

    await run(t, owner, plan({ listed: true, publicLink: true, price: { amount: 15000 } }));
    await run(t, owner, offline);
    expect(await snapshot(t, topicId)).toMatchObject({
      publicToken: null,
      published: [{ lang: "en", published: false }],
      listings: [{ amount: 15000 }],
    });
    await run(t, owner, plan({ price: "free" }));
    expect((await snapshot(t, topicId)).listings).toEqual([]);
  });

  test("owner-only: a non-owner, an admin non-owner and an anonymous caller are refused", async () => {
    const t = convexTest(schema, modules);
    const { topicId } = await course(t, { seller: "ready" });
    const other = await seedUser(t, "other@example.com");
    const admin = await seedUser(t, "admin@example.com");
    await t.run((ctx) => ctx.db.insert("whitelist", { email: "admin@example.com", isAdmin: true }));
    const before = await snapshot(t, topicId);
    await expect(run(t, other, goLive)).rejects.toThrow();
    await expect(run(t, admin, goLive)).rejects.toThrow();
    await expect(t.mutation(api.catalogue.publishEdition, goLive)).rejects.toThrow();
    expect(await snapshot(t, topicId)).toEqual(before);
  });

  test("the editions query reports status, live lesson count and whether links are allowed", async () => {
    const t = convexTest(schema, modules);
    await tenant(t, "upf", false);
    const { owner, topicId } = await course(t, { tenantSlug: "upf" });
    await t.run((ctx) => ctx.db.insert("lessons", { topicId, key: "old", seq: 2, title: "Old", supersededBy: "l1" }));
    const eds = await asUser(t, owner).query(api.translate.editions, { topicSlug: "hindi" });
    expect(eds).toMatchObject({ status: "active", lessonCount: 1, publicLinksAllowed: false, completed: false });

    const other = await seedUser(t, "other@example.com");
    expect(await asUser(t, other).query(api.translate.editions, { topicSlug: "hindi" })).toBeNull();

    const t2 = convexTest(schema, modules);
    const def = await course(t2, { status: "completed" });
    expect(await asUser(t2, def.owner).query(api.translate.editions, { topicSlug: "hindi" })).toMatchObject({
      status: "completed",
      publicLinksAllowed: true,
    });
  });
});
