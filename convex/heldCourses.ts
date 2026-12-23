import { v, type Infer } from "convex/values";
import type { QueryCtx } from "./_generated/server";
import type { Doc, Id } from "./_generated/dataModel";
import { loadEdition } from "./edition";
import { preferEdition } from "./editionPreference";
import { editionChip } from "./languages";
import { topicLessonCounts } from "./progressCounts";

// The dashboard card for a course somebody holds but does not own. (Plain module,
// no Convex functions registered here.) A Viewer and a buyer read a course the same
// way, so "Shared with me" (shares.listSharedTopics) and "Purchased"
// (market.myPurchases) draw the same card from different grant tables. The caller
// reads its own table; everything from there to the card is here.

export const heldCourseCard = {
  slug: v.string(),
  title: v.string(),
  mission: v.union(v.string(), v.null()),
  lessonCount: v.number(),
  completedCount: v.number(),
  // Every Edition held on the Topic: the card shows chips and opens in one.
  langs: v.array(v.object({ lang: v.string(), name: v.string(), native: v.string(), rtl: v.boolean() })),
};
const cardValidator = v.object(heldCourseCard);

// One card per Topic, whatever number of Editions `held` names on it, in the order
// the Topics first appear. A Topic that has since been deleted is dropped. `topic`
// rides along for a caller whose card says more than this one does.
//
// The counts are the holder's own Progress, not the owner's. The title is in an
// Edition they hold, so somebody given only Spanish is not shown an English title
// they cannot read: the same ladder the card's Open link uses, minus the locale
// rung, which a server query cannot know.
export async function heldCourseCards(
  ctx: QueryCtx,
  userId: Id<"users">,
  held: { topicId: Id<"topics">; lang: string }[],
): Promise<{ topic: Doc<"topics">; card: Infer<typeof cardValidator> }[]> {
  const byTopic = new Map<Id<"topics">, Set<string>>();
  for (const { topicId, lang } of held) byTopic.set(topicId, (byTopic.get(topicId) ?? new Set<string>()).add(lang));
  const cards = await Promise.all(
    [...byTopic].map(async ([topicId, langSet]) => {
      const topic = await ctx.db.get(topicId);
      if (!topic) return null;
      const langs = [...langSet].sort();
      const card = {
        slug: topic.slug,
        title: await loadEdition(ctx, topic, preferEdition(langs)!).title(),
        mission: topic.mission ?? null,
        ...(await topicLessonCounts(ctx, topicId, userId)),
        langs: langs.map(editionChip),
      };
      return { topic, card };
    }),
  );
  return cards.filter((c) => c !== null);
}
