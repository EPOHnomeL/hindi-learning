// The Manage route's **Translators** tab (translator-sheet, 2026-12-03): a
// per-Edition data sheet the course owner reads live, and the two links (ad,
// poster) they paste onto it. Spec: `.plan/maps/translator-sheet/spec.md`.
//
// It answers only what the client does not already hold. The edition list, the
// published flag, prices and the editors (who the owner calls the translator)
// come from `translate.editions`, `market.editionPricing` and
// `dashboard.courseStats`, which the tab reads beside this.

import { getAuthUserId } from "@convex-dev/auth/server";
import { ConvexError, v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import { mutation, query, type QueryCtx } from "./_generated/server";
import { isCurrent } from "./lessonAudio";
import { narrationVoices } from "./narrationVoices";
import { SOURCE_LANG } from "./sourceLang";
import { getOwnedTopic } from "./topicAccess";

async function ownedTopic(ctx: QueryCtx, topicSlug: string): Promise<Doc<"topics"> | null> {
  const userId = await getAuthUserId(ctx);
  return userId ? await getOwnedTopic(ctx, userId, topicSlug) : null;
}

// The course's Editions: the source plus one per translation job, which is how
// `translate.editions` lists them.
async function editionLangs(ctx: QueryCtx, topicId: Id<"topics">): Promise<string[]> {
  const jobs = await ctx.db.query("translationJobs").withIndex("by_topic", (q) => q.eq("topicId", topicId)).collect();
  return [SOURCE_LANG, ...new Set(jobs.map((j) => j.lang).filter((l) => l !== SOURCE_LANG))];
}

export const sheet = query({
  args: { topicSlug: v.string() },
  returns: v.union(
    v.null(),
    v.object({
      lessonCount: v.number(),
      editions: v.array(
        v.object({
          lang: v.string(),
          // Live lessons whose body a person has saved. For the source that is
          // every lesson with a body.
          edited: v.number(),
          voices: v.array(
            v.object({ voiceId: v.string(), uploaded: v.number(), sampleUrl: v.union(v.string(), v.null()) }),
          ),
          adUrl: v.union(v.string(), v.null()),
          posterUrl: v.union(v.string(), v.null()),
        }),
      ),
    }),
  ),
  handler: async (ctx, { topicSlug }) => {
    const topic = await ownedTopic(ctx, topicSlug);
    if (!topic) return null;
    const lessons = (
      await ctx.db.query("lessons").withIndex("by_topic_seq", (q) => q.eq("topicId", topic._id)).collect()
    ).filter((l) => !l.supersededBy);
    // Bounded like `lessonAudio.uploaded`: tens of lessons by a handful of voices
    // per Edition. ponytail: paginate if a course nears that many recordings.
    const audio = await ctx.db
      .query("lessonAudio")
      .withIndex("by_lesson", (q) => q.eq("topicId", topic._id))
      .take(4000);
    const links = await ctx.db
      .query("editionLinks")
      .withIndex("by_topic_lang", (q) => q.eq("topicId", topic._id))
      .collect();

    const editions = [];
    for (const lang of await editionLangs(ctx, topic._id)) {
      // The body each lesson reads in this Edition, when a person has saved one:
      // the same rule `lessonAudio` narrates by, so "edited" and "can be
      // narrated" never disagree.
      const body = new Map<string, Id<"_storage">>();
      if (lang === SOURCE_LANG) {
        for (const l of lessons) if (l.htmlStorageId) body.set(l.key, l.htmlStorageId);
      } else {
        // Only rows with a blob body. Never read the others: a machine
        // translation keeps its whole lesson inline, and reading every one of
        // them across seven Editions exceeded the 16 MB per-query read limit on
        // prod (2026-12-03). Edited rows clear their inline html, so these are small.
        const rows = await ctx.db
          .query("translations")
          .withIndex("by_topic_lang_kind_htmlStorageId", (q) =>
            q.eq("topicId", topic._id).eq("lang", lang).eq("kind", "lesson").gt("htmlStorageId", undefined),
          )
          .take(2000);
        const live = new Set(lessons.map((l) => l.key));
        for (const r of rows) if (r.htmlStorageId && live.has(r.key)) body.set(r.key, r.htmlStorageId);
      }

      const voices = [];
      for (const voiceId of narrationVoices(lang)) {
        // A recording counts only if the reader would play it: today's voice and
        // model, made from the body the lesson reads now. Uploaded only; what
        // sits rendered on the laptop is not shown (owner's ruling, 01).
        const fresh = audio.filter(
          (a) => a.lang === lang && a.voiceId === voiceId && isCurrent(a) && a.sourceStorageId === body.get(a.lessonKey),
        );
        const first = lessons.map((l) => fresh.find((a) => a.lessonKey === l.key)).find((a) => a !== undefined);
        voices.push({
          voiceId,
          uploaded: new Set(fresh.map((a) => a.lessonKey)).size,
          sampleUrl: first ? await ctx.storage.getUrl(first.storageId) : null,
        });
      }

      const link = links.find((l) => l.lang === lang);
      editions.push({ lang, edited: body.size, voices, adUrl: link?.adUrl ?? null, posterUrl: link?.posterUrl ?? null });
    }
    return { lessonCount: lessons.length, editions };
  },
});

// Paste, replace or clear (empty string) an Edition's ad or poster link.
export const setLink = mutation({
  args: { topicSlug: v.string(), lang: v.string(), kind: v.union(v.literal("ad"), v.literal("poster")), url: v.string() },
  returns: v.null(),
  handler: async (ctx, { topicSlug, lang, kind, url }) => {
    const topic = await ownedTopic(ctx, topicSlug);
    if (!topic) throw new ConvexError("notOwner");
    if (!(await editionLangs(ctx, topic._id)).includes(lang)) throw new ConvexError("noEdition");
    const value = url.trim();
    // An http(s) link only: it is rendered as an href, so `javascript:` and the
    // like must never get in.
    if (value && !/^https?:\/\/\S+$/i.test(value)) throw new ConvexError("badLink");

    const field = kind === "ad" ? "adUrl" : "posterUrl";
    const row = await ctx.db
      .query("editionLinks")
      .withIndex("by_topic_lang", (q) => q.eq("topicId", topic._id).eq("lang", lang))
      .unique();
    const next = { adUrl: row?.adUrl, posterUrl: row?.posterUrl, [field]: value || undefined };
    if (!next.adUrl && !next.posterUrl) {
      if (row) await ctx.db.delete(row._id);
    } else if (row) {
      await ctx.db.patch(row._id, { [field]: value || undefined });
    } else {
      await ctx.db.insert("editionLinks", { topicId: topic._id, lang, ...next });
    }
    return null;
  },
});
