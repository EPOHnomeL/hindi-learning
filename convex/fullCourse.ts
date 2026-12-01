import { v } from "convex/values";
import type { QueryCtx } from "./_generated/server";
import type { Doc, Id } from "./_generated/dataModel";
import { buildPaywall, editionAccessLevel, loadEdition, paywallValidator } from "./edition";
import { livePublishedLangs } from "./publishedEditions";
import { SOURCE_LANG } from "./sourceLang";

// The **Full course** (guest-signup map, 2026-12-01): a free course can name the
// one paid course it introduces (`topics.fullCourseId`), and both readers offer
// that course at the foot of the intro's first and last Lesson. Built for
// `hearing-god-s-voice`, the free eight-lesson introduction to `prophetic-school`,
// but nothing here knows either slug.
//
// The offer resolves server-side so neither reader re-derives it, and it is null
// whenever there is nothing honest to sell:
//   - no link set, or the target is gone or no longer has the intro's owner;
//   - the target has no Edition that is both live-published and priced (an
//     unpriced course is not "the full course to buy", and an unlisted one would
//     send a buyer to a checkout that refuses);
//   - a signed-in caller who already reads the target (owner, Share, Entitlement,
//     seat): they hold it, so there is nothing to buy. Only `preview` is offered.
//
// The Edition offered is the reader's own language when the target sells it,
// else the English source. Only the fields the card draws leave this function:
// the Guest bundle that carries it is anonymous and allowlisted (public.ts).
export const fullCourseValidator = v.union(
  v.null(),
  v.object({
    slug: v.string(),
    lang: v.string(),
    title: v.string(),
    lessonCount: v.number(),
    paywall: paywallValidator,
  }),
);
export type FullCourseOffer = {
  slug: string;
  lang: string;
  title: string;
  lessonCount: number;
  paywall: NonNullable<Awaited<ReturnType<typeof buildPaywall>>>;
} | null;

export async function fullCourseOffer(
  ctx: QueryCtx,
  intro: Doc<"topics">,
  lang: string,
  userId: Id<"users"> | null,
): Promise<FullCourseOffer> {
  if (!intro.fullCourseId) return null;
  const target = await ctx.db.get(intro.fullCourseId);
  if (!target || target._id === intro._id || !target.ownerId || target.ownerId !== intro.ownerId) return null;
  const live = await livePublishedLangs(ctx, target._id);
  const pick = [lang, SOURCE_LANG].filter((l) => live.has(l));
  for (const offerLang of pick) {
    const paywall = await buildPaywall(ctx, target._id, offerLang);
    if (!paywall) continue;
    if (userId && (await editionAccessLevel(ctx, target, offerLang, userId)) !== "preview") return null;
    return {
      slug: target.slug,
      lang: offerLang,
      title: await loadEdition(ctx, target, offerLang).title(),
      lessonCount: await liveLessonCount(ctx, target._id),
      paywall,
    };
  }
  return null;
}

async function liveLessonCount(ctx: QueryCtx, topicId: Id<"topics">): Promise<number> {
  let n = 0;
  for await (const l of ctx.db.query("lessons").withIndex("by_topic_seq", (q) => q.eq("topicId", topicId))) {
    if (!l.supersededBy) n++;
  }
  return n;
}
