import { convexTest } from "convex-test";
import { expect, test } from "vitest";
import { heldCourseCards } from "./heldCourses";
import schema from "./schema";

const modules = import.meta.glob("./**/*.*s");

test("one card per course, titled in an Edition the holder has, counting their own Progress", async () => {
  await convexTest(schema, modules).run(async (ctx) => {
    const owner = await ctx.db.insert("users", { email: "o@example.com" });
    const holder = await ctx.db.insert("users", { email: "h@example.com" });
    const topicId = await ctx.db.insert("topics", { slug: "a", title: "Bread &amp; Wine", ownerId: owner });
    const gone = await ctx.db.insert("topics", { slug: "b", title: "Gone", ownerId: owner });
    await ctx.db.delete(gone);

    const cards = await heldCourseCards(ctx, holder, [
      { topicId, lang: "es" },
      { topicId: gone, lang: "en" },
      { topicId, lang: "en" },
      { topicId, lang: "es" },
    ]);

    expect(cards).toHaveLength(1);
    expect(cards[0]!.topic._id).toBe(topicId);
    expect(cards[0]!.card).toMatchObject({
      slug: "a",
      // Decoded: a purchase used to show the stored entity as it was.
      title: "Bread & Wine",
      mission: null,
      lessonCount: 0,
      completedCount: 0,
    });
    expect(cards[0]!.card.langs.map((l) => l.lang)).toEqual(["en", "es"]);
  });
});
