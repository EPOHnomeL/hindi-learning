import { ConvexError, v } from "convex/values";
import { getAuthUserId } from "@convex-dev/auth/server";
import { mutation, query } from "./_generated/server";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import type { Doc, Id } from "./_generated/dataModel";
import { markCourseDone } from "./content/authoring";
import { writeEditionPublicLink } from "./shares";
import { boundedPrice, removeEditionPrice, writeEditionPrice } from "./market";
import { sellingEnabled } from "./payfast";
import { getSeller, sellerStatusOf } from "./sellerStatus";
import { tenantFlagOn } from "./tenantFlags";
import { topicLessonCounts } from "./progressCounts";
import { livePublishedLangs } from "./publishedEditions";
import { heldPersonally } from "./grants";
import { getOwnedTopic, requireOwnedTopic } from "./topicAccess";
import { SOURCE_LANG } from "./sourceLang";
import { editionChip } from "./languages";

// Course publishing & the tenant catalogue (.scratch/course-publishing/PRD.md, as
// amended — publishing is a per-Edition ROW, not a course status).
//
// "Publish" here means **list this Edition in its tenant's catalogue**, and is
// distinct from the two neighbours it is easy to confuse it with: a **Public
// link** (`shares.setEditionPublic` — an anonymous bearer token) and the
// teach→Hub **publish** push (`content/publish.ts`).

// Mark one Edition of a course published (listed) or not. **Owner-only** — a
// Share, an Editor role or a tenant admin never publishes someone's course; it is
// the owner's decision alone.
//
// Publishing an Edition needs it to actually exist (the English source, or a
// language with a READY translation job — the same gate `setEditionPublic` uses,
// so the catalogue never advertises a language that would serve English).
// Unpublishing is un-gated so an owner can always pull a stranded Edition out of
// the catalogue (mirrors `clearEditionPrice`).
//
// Deliberately NOT gated on the course's `status`: publishing is orthogonal to
// the authoring lifecycle (that was the superseded course-level grain), so an
// owner may list a course that is still `active`.
export const setEditionPublished = mutation({
  args: { topicSlug: v.string(), lang: v.string(), published: v.boolean() },
  returns: v.null(),
  handler: async (ctx, { topicSlug, lang, published }) => {
    const { topic } = await requireOwnedTopic(ctx, topicSlug);
    await writeEditionPublished(ctx, topic, lang, published);
    return null;
  },
});

// The write behind `setEditionPublished`, shared with `publishEdition` below.
// The caller has already checked ownership.
export async function writeEditionPublished(
  ctx: MutationCtx,
  topic: Doc<"topics">,
  lang: string,
  published: boolean,
): Promise<void> {
  if (published && lang !== SOURCE_LANG && !(await readyJob(ctx, topic._id, lang))) {
    throw new Error("that language edition isn't ready yet");
  }
  const existing = await ctx.db
    .query("publishedEditions")
    .withIndex("by_topic_lang", (q) => q.eq("topicId", topic._id).eq("lang", lang))
    .unique();
  if (existing) await ctx.db.patch(existing._id, { published });
  // No row is the unlisted state, so unpublishing an Edition that was never
  // published writes nothing.
  else if (published) await ctx.db.insert("publishedEditions", { topicId: topic._id, lang, published });
}

async function readyJob(ctx: QueryCtx, topicId: Id<"topics">, lang: string): Promise<boolean> {
  const job = await ctx.db
    .query("translationJobs")
    .withIndex("by_topic_lang", (q) => q.eq("topicId", topicId).eq("lang", lang))
    .unique();
  return job?.status === "ready";
}

// The guided **Publish** dialog's one write (ADR 0038): the WHOLE desired state
// of one Edition (mark the course done, listed, public link, price) applied in
// one transaction, so any refusal leaves nothing half-done. Owner-only, like
// every switch it drives.
//
// The prechecks below throw ConvexError TAGS the dialog maps onto copy (a plain
// Error's message is redacted in production). The shared writers they call keep
// their own checks as the backstop, so this path can never be looser than the
// Sharing tab's toggles. Three rules the toggles do not have:
//   - an already-on link is never re-minted (the writer always mints on true, so
//     it is only called when desired differs from current);
//   - `price: "keep"` touches no listing, which is what keeps regional prices;
//   - `markDone: false` never reopens (Reopen stays in Course settings).
export const publishEdition = mutation({
  args: {
    topicSlug: v.string(),
    lang: v.string(),
    markDone: v.boolean(),
    listed: v.boolean(),
    publicLink: v.boolean(),
    price: v.union(
      v.literal("keep"),
      v.literal("free"),
      v.object({ amount: v.number(), usdAmount: v.optional(v.number()), eurAmount: v.optional(v.number()) }),
    ),
  },
  returns: v.object({ publicToken: v.union(v.string(), v.null()) }),
  handler: async (ctx, { topicSlug, lang, markDone, listed, publicLink, price }) => {
    const owned = await requireOwnedTopic(ctx, topicSlug);
    const userId = owned.userId;
    let topic = owned.topic;
    const goingLive = listed || publicLink || typeof price === "object";

    // Going offline stays possible for a language whose translation has gone away.
    if (goingLive && lang !== SOURCE_LANG && !(await readyJob(ctx, topic._id, lang))) {
      throw new ConvexError("edition-not-ready");
    }
    if (topic.status === "seeded" && (markDone || goingLive)) throw new ConvexError("not-started");
    if (goingLive && (await topicLessonCounts(ctx, topic._id, userId)).lessonCount === 0) {
      throw new ConvexError("no-lessons");
    }
    if (typeof price === "object") {
      if ((topic.status ?? "active") !== "completed" && !markDone) throw new ConvexError("needs-done");
      if (!sellingEnabled()) throw new ConvexError("selling-off");
      const stage = sellerStatusOf(await getSeller(ctx, userId));
      if (stage === "not-granted") throw new ConvexError("not-seller");
      if (stage === "granted-no-payout-details") throw new ConvexError("no-payout-details");
      const amounts = [price.amount, price.usdAmount, price.eurAmount].filter((n) => n !== undefined);
      if (!amounts.every(boundedPrice)) throw new ConvexError("bad-price");
    }
    const linkRow = await ctx.db
      .query("publicLinks")
      .withIndex("by_topic_lang", (q) => q.eq("topicId", topic._id).eq("lang", lang))
      .unique();
    const currentToken = lang === SOURCE_LANG ? (topic.publicToken ?? null) : (linkRow?.token ?? null);
    const currentLink = currentToken !== null;
    if (publicLink && !currentLink && !(await tenantFlagOn(ctx, topic.tenantSlug, "publicLinks"))) {
      throw new ConvexError("links-off");
    }

    if (markDone && topic.status !== "completed") {
      await markCourseDone(ctx, topic);
      // Load-bearing: the price writer checks `status` on the doc it is given.
      topic = (await ctx.db.get(topic._id))!;
    }
    if (price === "free") await removeEditionPrice(ctx, topic._id, lang);
    else if (price !== "keep") await writeEditionPrice(ctx, topic, userId, lang, { ...price, currency: "zar" });
    let publicToken = currentToken;
    if (publicLink !== currentLink) publicToken = await writeEditionPublicLink(ctx, topic, lang, publicLink);
    await writeEditionPublished(ctx, topic, lang, listed);
    return { publicToken };
  },
});

// The signed-in home's **available courses**: every published course in the
// member's own tenant, minus the ones they already own (those are their library).
// Nothing else is filtered out — a free published Edition already reads as a
// Viewer (edition.ts), so there is no join step to gate the card on.
//
// Tenant scope is **symmetric** and follows the **host being browsed**, passed in
// by the caller (`useTenantSlug()`, resolved server-side from the host — the client
// never parses it): on a subdomain, that tenant's courses; on the default site, only
// the courses with no tenant at all. Never cross-tenant — one indexed `by_tenant`
// read.
//
// It scopes on the host and NOT on `users.tenantSlug` because nothing ever writes
// that field — sign-up (`auth.ts`) inserts `{ email }` alone, and tenant membership
// is recorded on the Allowlist row, not the account. Reading it here made every real
// member's catalogue permanently empty. The host is the only thing that knows which
// site someone is on, and a member may legitimately visit more than one.
//
// A client-supplied slug is safe here: tenancy is a visibility filter and a skin,
// not a hard partition (schema, `tenants`), and a free published Edition already
// reads as a Viewer for any signed-in caller (`grantsFor`), so widening this
// argument reveals nothing that the course URL itself wouldn't.
//
// `price` is the whole acquisition story in one field: **null** means some
// published Edition is free to read, otherwise it is the cheapest published
// Edition's price. Either way the card's action just opens the course — a priced
// Edition lands the reader on its Preview + the existing paygate, so no checkout
// logic is duplicated here. Title and mission are the source language (localising
// them per Edition is the deferred follow-up, PRD non-goals).
export const list = query({
  // `null` is the default site (an absent slug on the topic), not "any tenant".
  args: { tenantSlug: v.union(v.string(), v.null()) },
  returns: v.array(
    v.object({
      slug: v.string(),
      title: v.string(),
      mission: v.union(v.string(), v.null()),
      langs: v.array(v.object({ lang: v.string(), native: v.string(), rtl: v.boolean() })),
      price: v.union(v.object({ amount: v.number(), currency: v.string() }), v.null()),
    }),
  ),
  handler: async (ctx, { tenantSlug }) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return [];
    const topics = await ctx.db
      .query("topics")
      .withIndex("by_tenant", (q) => q.eq("tenantSlug", tenantSlug ?? undefined))
      .collect();
    const cards = [];
    for (const topic of topics) {
      if (topic.ownerId === userId) continue;
      const listed = await livePublishedLangs(ctx, topic._id);
      if (listed.size === 0) continue;
      // **A course the caller already holds is not a course to discover.** Owning it
      // was skipped above; this covers the other three ways in, because a card
      // offering to sell somebody a course already sitting in their own list reads as
      // "your purchase did not count", the same reason the Dashboard filters out a
      // course awaiting an EFT.
      //
      // **Not `heldLangs`, and that distinction is the whole of this check.** A held
      // set includes a FREE PUBLISHED Edition, which everybody signed in "holds", so
      // filtering on it empties the catalogue of exactly the free courses it exists to
      // show. What has to be filtered is the caller's PERSONAL holdings: an
      // Entitlement they bought or were granted, a Share somebody sent them, and a
      // grandfathered Enrollment. Those are the three that survive whatever the owner
      // does next, which is the same set the voucher rail refuses to redeem on top of.
      if (await heldPersonally(ctx, topic._id, userId)) continue;
      const prices = await ctx.db
        .query("listings")
        .withIndex("by_topic", (q) => q.eq("topicId", topic._id))
        .collect();
      const priced = prices.filter((p) => listed.has(p.lang));
      const cheapest =
        priced.length === listed.size
          ? priced.reduce((a, b) => (b.amount < a.amount ? b : a))
          : null; // some listed Edition is free
      cards.push({
        slug: topic.slug,
        title: topic.title,
        mission: topic.mission ?? null,
        // English (the source) first, then the translations alphabetically —
        // the order the Editions panel and the reader's switcher already use.
        langs: [...listed]
          .sort((a, b) => (a === SOURCE_LANG ? -1 : b === SOURCE_LANG ? 1 : a.localeCompare(b)))
          // The Catalogue card shows the native name only, so it takes two of
          // the chip's three fields rather than spelling the projection again.
          .map((lang) => {
            const { native, rtl } = editionChip(lang);
            return { lang, native, rtl };
          }),
        price: cheapest ? { amount: cheapest.amount, currency: cheapest.currency } : null,
      });
    }
    return cards;
  },
});


// The **Full course** link (guest-signup, 2026-12-01; fullCourse.ts): which paid
// course this one introduces. **Owner-only**, like publishing, and only to another
// course the same owner holds: an owner can advertise their own course, never
// someone else's. `null` clears it. Whether the card actually shows is decided on
// read (published and priced), so linking an unpriced course is allowed and simply
// shows nothing until it is listed.
export const setFullCourse = mutation({
  args: { topicSlug: v.string(), fullCourseSlug: v.union(v.string(), v.null()) },
  returns: v.null(),
  handler: async (ctx, { topicSlug, fullCourseSlug }) => {
    const { userId, topic } = await requireOwnedTopic(ctx, topicSlug);
    if (fullCourseSlug === null) {
      await ctx.db.patch(topic._id, { fullCourseId: undefined });
      return null;
    }
    const target = await getOwnedTopic(ctx, userId, fullCourseSlug);
    if (!target) throw new Error("full course not found");
    if (target._id === topic._id) throw new Error("a course can't be its own full course");
    await ctx.db.patch(topic._id, { fullCourseId: target._id });
    return null;
  },
});

// The Course settings picker for the link above: the owner's other courses, and
// which one (if any) is linked now. Empty for anyone but the owner.
export const fullCourseChoices = query({
  args: { topicSlug: v.string() },
  returns: v.object({
    current: v.union(v.string(), v.null()),
    choices: v.array(v.object({ slug: v.string(), title: v.string() })),
  }),
  handler: async (ctx, { topicSlug }) => {
    const empty = { current: null, choices: [] };
    const userId = await getAuthUserId(ctx);
    if (!userId) return empty;
    const topic = await getOwnedTopic(ctx, userId, topicSlug);
    if (!topic) return empty;
    const mine = await ctx.db
      .query("topics")
      .withIndex("by_owner", (q) => q.eq("ownerId", userId))
      .collect();
    const current = topic.fullCourseId ? (mine.find((t) => t._id === topic.fullCourseId)?.slug ?? null) : null;
    return {
      current,
      choices: mine
        .filter((t) => t._id !== topic._id)
        .map((t) => ({ slug: t.slug, title: t.title }))
        .sort((a, b) => a.title.localeCompare(b.title)),
    };
  },
});
