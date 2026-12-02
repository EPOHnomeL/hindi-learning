// One-off: count the reading time of lessons published before `lessons.minutes`
// existed (and re-count them all after a change to WORDS_PER_MINUTE). New lessons
// are counted when they are published, so this only ever has old rows to do.
//
//   dry run (reports, writes nothing):  npx convex run lessonMinutesBackfill:run
//   apply:                               npx convex run lessonMinutesBackfill:run '{"apply":true}'
//   re-count every lesson, not just the
//   ones with no number yet:             npx convex run lessonMinutesBackfill:run '{"apply":true,"all":true}'
//
// Reads each lesson's HTML blob, which a query cannot do, hence an action driving
// a paginated query and a patching mutation. Idempotent: a row whose number is
// already right is left alone.
import { v } from "convex/values";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { internalAction, internalMutation, internalQuery } from "./_generated/server";
import { readingMinutes } from "./readingMinutes";

const PAGE = 25;

export const page = internalQuery({
  args: { cursor: v.union(v.string(), v.null()) },
  handler: async (ctx, { cursor }) => {
    const res = await ctx.db.query("lessons").paginate({ numItems: PAGE, cursor });
    return {
      lessons: res.page.map((l) => ({ id: l._id, htmlStorageId: l.htmlStorageId ?? null, minutes: l.minutes ?? null })),
      next: res.isDone ? null : res.continueCursor,
    };
  },
});

export const setMinutes = internalMutation({
  args: { id: v.id("lessons"), minutes: v.number() },
  handler: async (ctx, { id, minutes }) => {
    await ctx.db.patch(id, { minutes });
  },
});

export const run = internalAction({
  args: { apply: v.optional(v.boolean()), all: v.optional(v.boolean()) },
  handler: async (ctx, { apply, all }): Promise<{ scanned: number; counted: number; changed: number; skipped: number; applied: boolean; min: number | null; max: number | null }> => {
    let cursor: string | null = null;
    let scanned = 0;
    let counted = 0;
    let changed = 0;
    let skipped = 0;
    let min: number | null = null;
    let max: number | null = null;
    do {
      const res: { lessons: { id: Id<"lessons">; htmlStorageId: Id<"_storage"> | null; minutes: number | null }[]; next: string | null } =
        await ctx.runQuery(internal.lessonMinutesBackfill.page, { cursor });
      for (const l of res.lessons) {
        scanned++;
        if (!all && l.minutes !== null) continue;
        const blob = l.htmlStorageId ? await ctx.storage.get(l.htmlStorageId) : null;
        const minutes = blob ? readingMinutes(await blob.text()) : null;
        if (minutes === null) {
          skipped++;
          continue;
        }
        counted++;
        min = min === null ? minutes : Math.min(min, minutes);
        max = max === null ? minutes : Math.max(max, minutes);
        if (minutes !== l.minutes) {
          changed++;
          if (apply) await ctx.runMutation(internal.lessonMinutesBackfill.setMinutes, { id: l.id, minutes });
        }
      }
      cursor = res.next;
    } while (cursor !== null);
    console.log(
      `lessonMinutesBackfill: scanned ${scanned}, counted ${counted} (${min}..${max} min), ${changed} ${apply ? "written" : "would change"}, ${skipped} with no body or no words`,
    );
    return { scanned, counted, changed, skipped, applied: !!apply, min, max };
  },
});
