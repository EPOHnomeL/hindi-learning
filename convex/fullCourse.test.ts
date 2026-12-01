/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { expect, test } from "vitest";
import { api } from "./_generated/api";
import schema from "./schema";
import type { Id } from "./_generated/dataModel";

// The Full course card and the Guest sign-up flags (guest-signup, 2026-12-01):
// a free intro names the paid course it introduces, and both readers offer it
// only while it is published, priced, and not already held by the caller.

const modules = import.meta.glob("./**/*.ts");
type T = ReturnType<typeof convexTest>;

function asUser(t: T, userId: Id<"users">) {
  return t.withIdentity({ subject: `${userId}|session` });
}
async function seedUser(t: T, email: string) {
  return await t.run((ctx) => ctx.db.insert("users", { email }));
}
async function seedCourse(t: T, ownerId: Id<"users">, slug: string, lessons: number, status: "active" | "completed" = "completed") {
  return await t.run(async (ctx) => {
    const topicId = await ctx.db.insert("topics", { ownerId, slug, title: slug, status });
    for (let i = 1; i <= lessons; i++) await ctx.db.insert("lessons", { topicId, key: `000${i}`, seq: i, title: `L${i}` });
    await ctx.db.insert("publishedEditions", { topicId, lang: "en", published: true });
    return topicId;
  });
}
async function price(t: T, topicId: Id<"topics">) {
  await t.run((ctx) => ctx.db.insert("listings", { topicId, lang: "en", amount: 45000, currency: "zar" }));
}
// The intro is free, published and public, like hearing-god-s-voice on prod.
async function seedPair(t: T) {
  const owner = await seedUser(t, "owner@example.com");
  const intro = await seedCourse(t, owner, "intro", 2);
  const full = await seedCourse(t, owner, "full", 3);
  await asUser(t, owner).mutation(api.shares.setTopicPublic, { topicSlug: "intro", isPublic: true });
  return { owner, intro, full };
}

test("a Guest on a free published intro is invited to sign up and offered the priced full course", async () => {
  const t = convexTest(schema, modules);
  const { owner, full } = await seedPair(t);
  await price(t, full);
  await asUser(t, owner).mutation(api.catalogue.setFullCourse, { topicSlug: "intro", fullCourseSlug: "full" });

  const course = await t.query(api.public.publicCourse, { slug: "intro" });
  expect(course).toMatchObject({
    joinable: true,
    certificate: true,
    fullCourse: { slug: "full", lang: "en", title: "full", lessonCount: 3, paywall: { amount: 45000, currency: "zar" } },
  });
});

test("an unpriced or unlinked full course offers nothing", async () => {
  const t = convexTest(schema, modules);
  const { owner } = await seedPair(t);
  expect((await t.query(api.public.publicCourse, { slug: "intro" }))?.fullCourse).toBeNull();
  await asUser(t, owner).mutation(api.catalogue.setFullCourse, { topicSlug: "intro", fullCourseSlug: "full" });
  expect((await t.query(api.public.publicCourse, { slug: "intro" }))?.fullCourse).toBeNull();
});

test("the offer survives sign-up for a member who doesn't hold the full course, and goes once they own it", async () => {
  const t = convexTest(schema, modules);
  const { owner, full } = await seedPair(t);
  await price(t, full);
  await asUser(t, owner).mutation(api.catalogue.setFullCourse, { topicSlug: "intro", fullCourseSlug: "full" });
  const member = await seedUser(t, "member@example.com");

  const header = await asUser(t, member).query(api.content.reader.courseHeader, { topicSlug: "intro" });
  expect(header?.fullCourse).toMatchObject({ slug: "full", lessonCount: 3 });

  await t.run((ctx) => ctx.db.insert("entitlements", { topicId: full, userId: member, lang: "en" }));
  expect((await asUser(t, member).query(api.content.reader.courseHeader, { topicSlug: "intro" }))?.fullCourse).toBeNull();
  // The owner holds it too: nothing to buy.
  expect((await asUser(t, owner).query(api.content.reader.courseHeader, { topicSlug: "intro" }))?.fullCourse).toBeNull();
});

test("only the owner links a full course, and only to another course of their own", async () => {
  const t = convexTest(schema, modules);
  const { owner } = await seedPair(t);
  const stranger = await seedUser(t, "stranger@example.com");
  await seedCourse(t, stranger, "theirs", 1);

  await expect(asUser(t, stranger).mutation(api.catalogue.setFullCourse, { topicSlug: "intro", fullCourseSlug: "full" })).rejects.toThrow();
  await expect(asUser(t, owner).mutation(api.catalogue.setFullCourse, { topicSlug: "intro", fullCourseSlug: "theirs" })).rejects.toThrow();
  await expect(asUser(t, owner).mutation(api.catalogue.setFullCourse, { topicSlug: "intro", fullCourseSlug: "intro" })).rejects.toThrow();

  await asUser(t, owner).mutation(api.catalogue.setFullCourse, { topicSlug: "intro", fullCourseSlug: "full" });
  expect(await asUser(t, owner).query(api.catalogue.fullCourseChoices, { topicSlug: "intro" })).toEqual({
    current: "full",
    choices: [{ slug: "full", title: "full" }],
  });
  await asUser(t, owner).mutation(api.catalogue.setFullCourse, { topicSlug: "intro", fullCourseSlug: null });
  expect((await asUser(t, owner).query(api.catalogue.fullCourseChoices, { topicSlug: "intro" })).current).toBeNull();
});

test("a paid Preview and an unlisted course are not joinable", async () => {
  const t = convexTest(schema, modules);
  const { intro } = await seedPair(t);
  await price(t, intro);
  expect((await t.query(api.public.publicCourse, { slug: "intro" }))?.joinable).toBe(false);

  const t2 = convexTest(schema, modules);
  const owner = await seedUser(t2, "o@example.com");
  await t2.run(async (ctx) => {
    const id = await ctx.db.insert("topics", { ownerId: owner, slug: "draft", title: "draft", status: "active" });
    await ctx.db.insert("lessons", { topicId: id, key: "0001", seq: 1, title: "L1" });
  });
  const token = await asUser(t2, owner).mutation(api.shares.setTopicPublic, { topicSlug: "draft", isPublic: true });
  expect(await t2.query(api.public.publicCourse, { token: token! })).toMatchObject({ joinable: false, certificate: false });
});
