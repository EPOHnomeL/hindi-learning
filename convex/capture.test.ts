/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { ConvexError } from "convex/values";
import { beforeAll, expect, test } from "vitest";
import { api, internal } from "./_generated/api";
import schema from "./schema";
import type { Id } from "./_generated/dataModel";

const modules = import.meta.glob("./**/*.ts");

beforeAll(() => {
  process.env.PUBLISH_SECRET = "test-secret";
});

function asUser(t: ReturnType<typeof convexTest>, userId: Id<"users">) {
  return t.withIdentity({ subject: `${userId}|session` });
}

async function seedUser(t: ReturnType<typeof convexTest>, email: string) {
  return await t.run((ctx) => ctx.db.insert("users", { email }));
}

async function seedTopic(t: ReturnType<typeof convexTest>, ownerId: Id<"users">, slug: string) {
  return await t.run((ctx) => ctx.db.insert("topics", { ownerId, slug, title: slug }));
}

test("progress is scoped by topic — same lessonKey doesn't collide across topics", async () => {
  const t = convexTest(schema, modules);
  const alice = await seedUser(t, "alice@example.com");
  await seedTopic(t, alice, "hindi");
  await seedTopic(t, alice, "spanish");
  const as = asUser(t, alice);

  // Complete "0001" in hindi; spanish also has a "0001" lesson but untouched.
  await as.mutation(api.capture.setProgress, { topicSlug: "hindi", lessonKey: "0001", status: "completed" });

  const hindi = await as.query(api.capture.myProgress, { topicSlug: "hindi" });
  const spanish = await as.query(api.capture.myProgress, { topicSlug: "spanish" });
  expect(hindi).toMatchObject([{ lessonKey: "0001", status: "completed" }]);
  expect(spanish).toEqual([]);
});

test("questions are scoped by topic", async () => {
  const t = convexTest(schema, modules);
  const alice = await seedUser(t, "alice@example.com");
  await seedTopic(t, alice, "hindi");
  await seedTopic(t, alice, "spanish");
  const as = asUser(t, alice);

  await as.mutation(api.capture.askQuestion, { topicSlug: "hindi", lessonKey: "0001", text: "why ne?" });

  const hindi = await as.query(api.capture.myQuestions, { topicSlug: "hindi" });
  const spanish = await as.query(api.capture.myQuestions, { topicSlug: "spanish" });
  expect(hindi).toMatchObject([{ lessonKey: "0001", text: "why ne?", status: "open" }]);
  expect(spanish).toEqual([]);
});

test("reviewState is scoped to one owner+topic; recordResponse is first-answer-wins", async () => {
  const t = convexTest(schema, modules);
  const alice = await seedUser(t, "alice@example.com");
  await seedTopic(t, alice, "hindi");
  await seedTopic(t, alice, "spanish");
  const as = asUser(t, alice);
  const secret = "test-secret";

  await as.mutation(api.capture.recordResponse, { topicSlug: "hindi", lessonKey: "0001", quizId: "q1", answer: "A", correct: true });
  await as.mutation(api.capture.recordResponse, { topicSlug: "hindi", lessonKey: "0001", quizId: "q1", answer: "B", correct: false }); // ignored
  await as.mutation(api.capture.setProgress, { topicSlug: "hindi", lessonKey: "0001", status: "opened" });
  await as.mutation(api.capture.askQuestion, { topicSlug: "hindi", lessonKey: "0001", text: "hi?" });
  // Activity in another topic must not leak into hindi's reviewState.
  await as.mutation(api.capture.recordResponse, { topicSlug: "spanish", lessonKey: "0001", quizId: "q1", answer: "Z", correct: false });
  await as.mutation(api.capture.askQuestion, { topicSlug: "spanish", lessonKey: "0001", text: "hola?" });

  const state = await t.query(api.capture.reviewState, { secret, ownerEmail: "alice@example.com", topicSlug: "hindi" });
  expect(state.responses).toEqual([{ lessonKey: "0001", quizId: "q1", answer: "A", correct: true }]); // first answer only
  expect(state.progress).toEqual([{ lessonKey: "0001", status: "opened" }]);
  expect(state.openQuestions).toMatchObject([{ lessonKey: "0001", text: "hi?" }]);
});

test("recordResponse tolerates a duplicate row — first-answer-wins does not throw on a dup", async () => {
  const t = convexTest(schema, modules);
  const alice = await seedUser(t, "alice@example.com");
  const hindi = await seedTopic(t, alice, "hindi");
  // Two rows for the same topic+user+lesson+quiz — the state `.unique()` threw on.
  await t.run(async (ctx) => {
    await ctx.db.insert("responses", { userId: alice, topicId: hindi, lessonKey: "0001", quizId: "q1", answer: "A", correct: true });
    await ctx.db.insert("responses", { userId: alice, topicId: hindi, lessonKey: "0001", quizId: "q1", answer: "B", correct: false });
  });
  // The learner answers again: recorded-once means it is ignored, and it must not
  // throw an internal error just because a duplicate already exists.
  await expect(
    asUser(t, alice).mutation(api.capture.recordResponse, { topicSlug: "hindi", lessonKey: "0001", quizId: "q1", answer: "C", correct: false }),
  ).resolves.toBeNull();
  const rows = await t.run((ctx) => ctx.db.query("responses").collect());
  expect(rows).toHaveLength(2); // nothing added, nothing thrown
});

test("recordResponse refuses deliberately — a ConvexError for a non-owner and for signed-out", async () => {
  const t = convexTest(schema, modules);
  const alice = await seedUser(t, "alice@example.com");
  const stranger = await seedUser(t, "stranger@example.com");
  await seedTopic(t, alice, "hindi");
  const args = { topicSlug: "hindi", lessonKey: "0001", quizId: "q1", answer: "A", correct: true } as const;

  // A raw `Error` is redacted to "Server Error" in production and reaches the
  // reader as an uncaught rejection; only a `ConvexError` is a refusal the reader
  // can catch and surface. Both the non-owner and the signed-out paths must send one.
  const strangerErr = await asUser(t, stranger).mutation(api.capture.recordResponse, args).then(() => null, (e) => e);
  expect(strangerErr).toBeInstanceOf(ConvexError);
  const anonErr = await t.mutation(api.capture.recordResponse, args).then(() => null, (e) => e);
  expect(anonErr).toBeInstanceOf(ConvexError);
});

test("setProgress stamps lastReadAt on insert, patch, and re-open of a completed lesson", async () => {
  const t = convexTest(schema, modules);
  const alice = await seedUser(t, "alice@example.com");
  const hindi = await seedTopic(t, alice, "hindi");
  const as = asUser(t, alice);

  await as.mutation(api.capture.setProgress, { topicSlug: "hindi", lessonKey: "0001", status: "opened" });
  const inserted = await t.run(async (ctx) =>
    ctx.db
      .query("progress")
      .withIndex("by_topic_user_lesson", (q) => q.eq("topicId", hindi).eq("userId", alice).eq("lessonKey", "0001"))
      .unique(),
  );
  expect(typeof inserted?.lastReadAt).toBe("number");

  // Re-opening a completed lesson must not downgrade it, but must still move
  // the resume point (a re-read is the latest read).
  await as.mutation(api.capture.setProgress, { topicSlug: "hindi", lessonKey: "0001", status: "completed" });
  await t.run((ctx) => ctx.db.patch(inserted!._id, { lastReadAt: 1 }));
  await as.mutation(api.capture.setProgress, { topicSlug: "hindi", lessonKey: "0001", status: "opened" });
  const reopened = await t.run((ctx) => ctx.db.get(inserted!._id));
  expect(reopened?.status).toBe("completed");
  expect(reopened?.lastReadAt).toBeGreaterThan(1);
});

test("myLastRead returns the most recently read lesson across topics, and only the caller's", async () => {
  const t = convexTest(schema, modules);
  const alice = await seedUser(t, "alice@example.com");
  const bob = await seedUser(t, "bob@example.com");
  const hindi = await seedTopic(t, alice, "hindi");
  const spanish = await seedTopic(t, alice, "spanish");

  // Explicit timestamps (not the mutation's Date.now()) so the ordering is
  // deterministic even when writes land in the same millisecond.
  await t.run(async (ctx) => {
    await ctx.db.insert("progress", { userId: alice, topicId: hindi, lessonKey: "0001", status: "completed", lastReadAt: 100 });
    await ctx.db.insert("progress", { userId: alice, topicId: spanish, lessonKey: "0002", status: "opened", lastReadAt: 200 });
    await ctx.db.insert("progress", { userId: bob, topicId: hindi, lessonKey: "0003", status: "opened", lastReadAt: 300 });
  });

  expect(await asUser(t, alice).query(api.capture.myLastRead)).toEqual({ topicSlug: "spanish", lessonKey: "0002" });
  // Bob's row points at a topic he can't view (not owner, no share): null, not a leak.
  expect(await asUser(t, bob).query(api.capture.myLastRead)).toBeNull();
});

test("myLastRead predates lastReadAt gracefully and is null signed out or with no reads", async () => {
  const t = convexTest(schema, modules);
  const alice = await seedUser(t, "alice@example.com");
  const hindi = await seedTopic(t, alice, "hindi");
  const as = asUser(t, alice);

  expect(await as.query(api.capture.myLastRead)).toBeNull();
  expect(await t.query(api.capture.myLastRead)).toBeNull();

  // A pre-migration row (no lastReadAt) still resolves rather than vanishing.
  await t.run(async (ctx) => {
    await ctx.db.insert("progress", { userId: alice, topicId: hindi, lessonKey: "0001", status: "opened" });
  });
  expect(await as.query(api.capture.myLastRead)).toEqual({ topicSlug: "hindi", lessonKey: "0001" });
});

test("the gate counts completion per topic — completing one topic doesn't open another's gate", async () => {
  const t = convexTest(schema, modules);
  const alice = await seedUser(t, "alice@example.com");
  const hindi = await seedTopic(t, alice, "hindi");
  const spanish = await seedTopic(t, alice, "spanish");
  // Both topics' frontier lesson is keyed "0001".
  await t.run(async (ctx) => {
    await ctx.db.insert("lessons", { topicId: hindi, key: "0001", seq: 1, title: "H1" });
    await ctx.db.insert("lessons", { topicId: spanish, key: "0001", seq: 1, title: "S1" });
  });
  // Complete hindi's 0001 only.
  await asUser(t, alice).mutation(api.capture.setProgress, { topicSlug: "hindi", lessonKey: "0001", status: "completed" });

  const hindiAcq = await t.mutation(internal.routine.tryAcquireGeneration, { topicSlug: "hindi" });
  expect(hindiAcq).toMatchObject({ acquired: true });
  // Spanish's 0001 is NOT completed — the gate must not be fooled by hindi's row.
  const spanishAcq = await t.mutation(internal.routine.tryAcquireGeneration, { topicSlug: "spanish" });
  expect(spanishAcq).toMatchObject({ acquired: false, reason: "frontier-not-completed" });
});

// ---- Teacher Q&A (teacher-qa ticket 01) ------------------------------------
// The per-Topic show/hide for the question channel. `topics.teacherQa` is an
// optional boolean whose ABSENCE MEANS ON, which is the whole migration story:
// a Topic that has never had the field written must read exactly as one with it
// explicitly on. `content.reader.courseHeader` is the course bundle that carries
// it to the reader, and `public.publicCourse` the one that carries it to a Guest.

test("teacherQa: absence means ON, so an untouched Topic reads as one explicitly on", async () => {
  const t = convexTest(schema, modules);
  const alice = await seedUser(t, "alice@example.com");
  await seedTopic(t, alice, "never-written");
  const explicit = await seedTopic(t, alice, "explicitly-on");
  await t.run((ctx) => ctx.db.patch(explicit, { teacherQa: true }));
  const as = asUser(t, alice);

  const untouched = await as.query(api.content.reader.courseHeader, { topicSlug: "never-written" });
  const on = await as.query(api.content.reader.courseHeader, { topicSlug: "explicitly-on" });
  expect(untouched?.teacherQa).toBe(true);
  expect(on?.teacherQa).toBe(true);
});

test("teacherQa: the owner flips it off and on, and it persists on the course bundle", async () => {
  const t = convexTest(schema, modules);
  const alice = await seedUser(t, "alice@example.com");
  await seedTopic(t, alice, "hindi");
  const as = asUser(t, alice);

  await as.mutation(api.capture.setTeacherQa, { topicSlug: "hindi", enabled: false });
  expect((await as.query(api.content.reader.courseHeader, { topicSlug: "hindi" }))?.teacherQa).toBe(false);

  await as.mutation(api.capture.setTeacherQa, { topicSlug: "hindi", enabled: true });
  expect((await as.query(api.content.reader.courseHeader, { topicSlug: "hindi" }))?.teacherQa).toBe(true);
});

test("teacherQa: it is per Topic, so one course going off leaves the owner's other course on", async () => {
  const t = convexTest(schema, modules);
  const alice = await seedUser(t, "alice@example.com");
  await seedTopic(t, alice, "hindi");
  await seedTopic(t, alice, "spanish");
  const as = asUser(t, alice);

  await as.mutation(api.capture.setTeacherQa, { topicSlug: "hindi", enabled: false });
  expect((await as.query(api.content.reader.courseHeader, { topicSlug: "hindi" }))?.teacherQa).toBe(false);
  expect((await as.query(api.content.reader.courseHeader, { topicSlug: "spanish" }))?.teacherQa).toBe(true);
});

test("teacherQa: owner-only, so a Viewer, an Editor, a tenant Admin and a stranger are refused", async () => {
  const t = convexTest(schema, modules);
  const alice = await seedUser(t, "alice@example.com");
  const viewer = await seedUser(t, "viewer@example.com");
  const editor = await seedUser(t, "editor@example.com");
  const admin = await seedUser(t, "admin@example.com");
  const stranger = await seedUser(t, "stranger@example.com");
  const topicId = await t.run((ctx) =>
    ctx.db.insert("topics", { ownerId: alice, slug: "hindi", title: "Hindi", tenantSlug: "ywampotch" }),
  );
  await t.run(async (ctx) => {
    await ctx.db.insert("shares", { topicId, viewerId: viewer, lang: "en" });
    await ctx.db.insert("shares", { topicId, viewerId: editor, lang: "en", role: "editor" });
    // A tenant Admin of the course's own tenant: an Admin row on the Allowlist.
    await ctx.db.insert("whitelist", { email: "admin@example.com", isAdmin: true, tenantSlug: "ywampotch" });
  });

  // The Translator role of CONTEXT.md is decided but NOT built (there is no
  // `translator` share role), so the built roles are covered here; a Translator
  // would be a Share holder and fails on the same owner-only gate.
  for (const who of [viewer, editor, admin, stranger]) {
    await expect(
      asUser(t, who).mutation(api.capture.setTeacherQa, { topicSlug: "hindi", enabled: false }),
    ).rejects.toThrow();
  }
  // Signed out too.
  await expect(t.mutation(api.capture.setTeacherQa, { topicSlug: "hindi", enabled: false })).rejects.toThrow();
  // Nothing was written by any of them.
  expect((await asUser(t, alice).query(api.content.reader.courseHeader, { topicSlug: "hindi" }))?.teacherQa).toBe(true);
});

test("teacherQa: a Viewer reads the setting on the same bundle the owner does", async () => {
  const t = convexTest(schema, modules);
  const alice = await seedUser(t, "alice@example.com");
  const viewer = await seedUser(t, "viewer@example.com");
  const topicId = await seedTopic(t, alice, "hindi");
  await t.run((ctx) => ctx.db.insert("shares", { topicId, viewerId: viewer, lang: "en" }));

  await asUser(t, alice).mutation(api.capture.setTeacherQa, { topicSlug: "hindi", enabled: false });
  expect((await asUser(t, viewer).query(api.content.reader.courseHeader, { topicSlug: "hindi" }))?.teacherQa).toBe(false);
});

test("teacherQa: a Guest's course bundle carries it too, absent field included", async () => {
  const t = convexTest(schema, modules);
  const alice = await seedUser(t, "alice@example.com");
  const topicId = await seedTopic(t, alice, "hindi");
  await t.run((ctx) => ctx.db.insert("lessons", { topicId, key: "0001-a", seq: 1, title: "A" }));
  const token = await asUser(t, alice).mutation(api.shares.setTopicPublic, { topicSlug: "hindi", isPublic: true });

  expect((await t.query(api.public.publicCourse, { token: token! }))?.teacherQa).toBe(true);
  await asUser(t, alice).mutation(api.capture.setTeacherQa, { topicSlug: "hindi", enabled: false });
  expect((await t.query(api.public.publicCourse, { token: token! }))?.teacherQa).toBe(false);
});

test("teacherQa: turning it off destroys nothing, so stored Questions survive", async () => {
  const t = convexTest(schema, modules);
  const alice = await seedUser(t, "alice@example.com");
  await seedTopic(t, alice, "hindi");
  const as = asUser(t, alice);
  await as.mutation(api.capture.askQuestion, { topicSlug: "hindi", lessonKey: "0001", text: "why ne?" });

  await as.mutation(api.capture.setTeacherQa, { topicSlug: "hindi", enabled: false });
  // The setting hides, it never destroys: the read gate (ticket 03) empties the
  // query while the Question rows stay exactly where they were.
  const rows = await t.run((ctx) => ctx.db.query("questions").collect());
  expect(rows).toMatchObject([{ lessonKey: "0001", text: "why ne?" }]);
});

// ---- Teacher Q&A: the read gate (teacher-qa ticket 03) ---------------------
// With the setting off nobody sees the question channel, and the withholding
// happens on the SERVER: `myQuestions` returns an empty list, so the desktop
// panel, the mobile block and the (currently unwired) sidebar reply dot all go
// quiet off one query. The reader still branches on the `teacherQa` boolean from
// the course bundle, never on the list being empty: an owner who has simply
// never asked anything has an empty list too and must keep their ask form.

test("teacherQa off: the owner's own questions query goes empty, and comes back when it is on", async () => {
  const t = convexTest(schema, modules);
  const alice = await seedUser(t, "alice@example.com");
  await seedTopic(t, alice, "hindi");
  const as = asUser(t, alice);
  await as.mutation(api.capture.askQuestion, { topicSlug: "hindi", lessonKey: "0001", text: "why ne?" });

  expect(await as.query(api.capture.myQuestions, { topicSlug: "hindi" })).toMatchObject([{ text: "why ne?" }]);

  await as.mutation(api.capture.setTeacherQa, { topicSlug: "hindi", enabled: false });
  expect(await as.query(api.capture.myQuestions, { topicSlug: "hindi" })).toEqual([]);

  // Hidden, never destroyed: flipping back on restores the conversation intact.
  await as.mutation(api.capture.setTeacherQa, { topicSlug: "hindi", enabled: true });
  expect(await as.query(api.capture.myQuestions, { topicSlug: "hindi" })).toMatchObject([
    { lessonKey: "0001", text: "why ne?", status: "open" },
  ]);
});

test("teacherQa off: a Viewer of a shared Edition reads no Q&A either", async () => {
  const t = convexTest(schema, modules);
  const alice = await seedUser(t, "alice@example.com");
  const viewer = await seedUser(t, "viewer@example.com");
  const topicId = await seedTopic(t, alice, "hindi");
  await t.run((ctx) => ctx.db.insert("shares", { topicId, viewerId: viewer, lang: "en" }));
  const as = asUser(t, alice);
  await as.mutation(api.capture.askQuestion, { topicSlug: "hindi", lessonKey: "0001", text: "why ne?" });

  expect(await asUser(t, viewer).query(api.capture.myQuestions, { topicSlug: "hindi" })).toMatchObject([{ text: "why ne?" }]);

  await as.mutation(api.capture.setTeacherQa, { topicSlug: "hindi", enabled: false });
  expect(await asUser(t, viewer).query(api.capture.myQuestions, { topicSlug: "hindi" })).toEqual([]);
});

test("teacherQa on with nothing asked: an empty list, but the bundle still says ON so the ask form stays", async () => {
  const t = convexTest(schema, modules);
  const alice = await seedUser(t, "alice@example.com");
  await seedTopic(t, alice, "hindi");
  const as = asUser(t, alice);

  // The pair that proves the reader must branch on the boolean and not on
  // emptiness: this owner and an owner with the setting off both see [].
  expect(await as.query(api.capture.myQuestions, { topicSlug: "hindi" })).toEqual([]);
  expect((await as.query(api.content.reader.courseHeader, { topicSlug: "hindi" }))?.teacherQa).toBe(true);
});

test("teacherQa off: the gate is per Topic, so the owner's other course keeps its Q&A", async () => {
  const t = convexTest(schema, modules);
  const alice = await seedUser(t, "alice@example.com");
  await seedTopic(t, alice, "hindi");
  await seedTopic(t, alice, "spanish");
  const as = asUser(t, alice);
  await as.mutation(api.capture.askQuestion, { topicSlug: "hindi", lessonKey: "0001", text: "why ne?" });
  await as.mutation(api.capture.askQuestion, { topicSlug: "spanish", lessonKey: "0001", text: "por que?" });

  await as.mutation(api.capture.setTeacherQa, { topicSlug: "hindi", enabled: false });
  expect(await as.query(api.capture.myQuestions, { topicSlug: "hindi" })).toEqual([]);
  expect(await as.query(api.capture.myQuestions, { topicSlug: "spanish" })).toMatchObject([{ text: "por que?" }]);
});

test("the caller guards refuse signed-out callers and non-owners with the same two messages", async () => {
  const t = convexTest(schema, modules);
  const alice = await seedUser(t, "alice@example.com");
  const bob = await seedUser(t, "bob@example.com");
  await seedTopic(t, alice, "hindi");

  // Signed out: "unauthenticated", before any Topic lookup.
  await expect(t.mutation(api.capture.setTeacherQa, { topicSlug: "hindi", enabled: false })).rejects.toThrow(/unauthenticated/);
  await expect(
    t.mutation(api.capture.setProgress, { topicSlug: "hindi", lessonKey: "0001", status: "opened" }),
  ).rejects.toThrow(/unauthenticated/);
  await expect(t.mutation(api.content.authoring.renameTopic, { topicSlug: "hindi", title: "x" })).rejects.toThrow(/unauthenticated/);

  // Signed in but neither owner nor holder: "topic not found".
  const asBob = asUser(t, bob);
  await expect(asBob.mutation(api.capture.setTeacherQa, { topicSlug: "hindi", enabled: false })).rejects.toThrow(/topic not found/);
  await expect(
    asBob.mutation(api.capture.setProgress, { topicSlug: "hindi", lessonKey: "0001", status: "opened" }),
  ).rejects.toThrow(/topic not found/);
  await expect(asBob.mutation(api.content.authoring.generateEditUploadUrl, { topicSlug: "hindi" })).rejects.toThrow(/topic not found/);
});

test("the operator's email lookups match a registered user however the address is typed", async () => {
  // Every account email is stored trimmed and lowercased (auth.ts), so an
  // operator-typed OWNER_EMAIL with capitals or spaces is the same person.
  const t = convexTest(schema, modules);
  const alice = await seedUser(t, "alice@example.com");
  await seedTopic(t, alice, "hindi");
  const typed = "  Alice@Example.COM ";

  await t.mutation(api.capture.setProgressFor, {
    secret: "test-secret",
    email: typed,
    topicSlug: "hindi",
    entries: [{ lessonKey: "0001", status: "completed" }],
  });
  expect(await t.query(api.capture.readProgressFor, { secret: "test-secret", email: typed, topicSlug: "hindi" })).toMatchObject([
    { lessonKey: "0001", status: "completed" },
  ]);
});
