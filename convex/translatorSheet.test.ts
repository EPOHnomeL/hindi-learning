/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { expect, test } from "vitest";
import { api } from "./_generated/api";
import schema from "./schema";
import type { Id } from "./_generated/dataModel";
import { NARRATION_VOICES, narrationModel } from "./narrationVoices";

const [ANDREW, AVA] = NARRATION_VOICES;

// The Manage route's Translators tab (translator-sheet 02): one owner-gated
// course-wide query for the per-Edition sheet, and the mutation that stores an
// Edition's ad and poster links.

const modules = import.meta.glob("./**/*.ts");
type T = ReturnType<typeof convexTest>;

const asUser = (t: T, userId: Id<"users">) => t.withIdentity({ subject: `${userId}|session` });
const seedUser = (t: T, email: string) => t.run((ctx) => ctx.db.insert("users", { email }));
const blob = (t: T, body: string) => t.run((ctx) => ctx.storage.store(new Blob([body], { type: "text/html" })));

// A course with three live lessons and one superseded one, translated into
// Hindi (a job row is what makes an Edition exist).
async function seedCourse(t: T, ownerId: Id<"users">) {
  const topicId = await t.run((ctx) => ctx.db.insert("topics", { ownerId, slug: "hindi", title: "Hindi", status: "active" }));
  const bodies: Id<"_storage">[] = [];
  for (let i = 1; i <= 3; i++) {
    const body = await blob(t, `<p>${i}</p>`);
    bodies.push(body);
    await t.run((ctx) => ctx.db.insert("lessons", { topicId, key: `000${i}`, seq: i, title: `L${i}`, htmlStorageId: body }));
  }
  await t.run((ctx) => ctx.db.insert("lessons", { topicId, key: "0009", seq: 9, title: "Old", supersededBy: "0003" }));
  await t.run((ctx) =>
    ctx.db.insert("translationJobs", { topicId, lang: "hi", status: "ready", total: 3, done: 3, failed: 0 }),
  );
  return { topicId, bodies };
}

const recording = (t: T, topicId: Id<"topics">, lessonKey: string, lang: string, voiceId: string, source: Id<"_storage"> | undefined) =>
  t.run(async (ctx) => {
    const storageId = await ctx.storage.store(new Blob(["mp3"], { type: "audio/mpeg" }));
    await ctx.db.insert("lessonAudio", {
      topicId, lessonKey, lang, voiceId, modelId: narrationModel(voiceId), sourceStorageId: source, storageId, sampleChars: 0, chars: 10,
    });
  });

test("sheet and setLink are owner-only", async () => {
  const t = convexTest(schema, modules);
  const owner = await seedUser(t, "owner@example.com");
  const stranger = await seedUser(t, "stranger@example.com");
  await seedCourse(t, owner);

  expect(await t.query(api.translatorSheet.sheet, { topicSlug: "hindi" })).toBeNull();
  expect(await asUser(t, stranger).query(api.translatorSheet.sheet, { topicSlug: "hindi" })).toBeNull();
  await expect(
    asUser(t, stranger).mutation(api.translatorSheet.setLink, { topicSlug: "hindi", lang: "hi", kind: "ad", url: "https://x.test/a" }),
  ).rejects.toThrow();
});

test("counts live lessons, person-edited lessons, and fresh uploaded recordings per voice", async () => {
  const t = convexTest(schema, modules);
  const owner = await seedUser(t, "owner@example.com");
  const { topicId, bodies } = await seedCourse(t, owner);

  // Hindi: lesson 1 edited by a person (a blob), lesson 2 still the machine's
  // inline html, lesson 3 untranslated.
  const edited = await blob(t, "<p>hi 1</p>");
  await t.run(async (ctx) => {
    await ctx.db.insert("translations", { topicId, lang: "hi", kind: "lesson", key: "0001", htmlStorageId: edited, sourceHash: "h" });
    await ctx.db.insert("translations", { topicId, lang: "hi", kind: "lesson", key: "0002", html: "<p>machine</p>", sourceHash: "h" });
    // A reference blob is not a lesson.
    await ctx.db.insert("translations", { topicId, lang: "hi", kind: "reference", key: "glossary", htmlStorageId: edited, sourceHash: "h" });
  });

  // English: two fresh recordings in the first English voice, one STALE (made from a body the
  // lesson has moved on from), and one in a retired voice.
  await recording(t, topicId, "0001", "en", ANDREW, bodies[0]);
  await recording(t, topicId, "0002", "en", ANDREW, bodies[1]);
  await recording(t, topicId, "0003", "en", ANDREW, bodies[0]);
  await recording(t, topicId, "0001", "en", "some_pilot_voice", bodies[0]);
  // Hindi: one fresh recording of the edited lesson.
  await recording(t, topicId, "0001", "hi", "hm_omega", edited);

  const sheet = await asUser(t, owner).query(api.translatorSheet.sheet, { topicSlug: "hindi" });
  expect(sheet?.lessonCount).toBe(3);
  const en = sheet!.editions.find((e) => e.lang === "en")!;
  const hi = sheet!.editions.find((e) => e.lang === "hi")!;
  expect(en.edited).toBe(3);
  expect(hi.edited).toBe(1);
  expect(en.voices.map((v) => [v.voiceId, v.uploaded])).toEqual([[ANDREW, 2], [AVA, 0]]);
  expect(en.voices[0]!.sampleUrl).toEqual(expect.any(String));
  expect(en.voices[1]!.sampleUrl).toBeNull();
  expect(hi.voices.map((v) => [v.voiceId, v.uploaded])).toEqual([["hm_omega", 1], ["hf_alpha", 0]]);
  expect(hi.adUrl).toBeNull();
});

test("setLink saves, clears and refuses a link that is not http(s)", async () => {
  const t = convexTest(schema, modules);
  const owner = await seedUser(t, "owner@example.com");
  await seedCourse(t, owner);
  const as = asUser(t, owner);
  const hi = async () => (await as.query(api.translatorSheet.sheet, { topicSlug: "hindi" }))!.editions.find((e) => e.lang === "hi")!;

  await as.mutation(api.translatorSheet.setLink, { topicSlug: "hindi", lang: "hi", kind: "ad", url: "  https://youtu.be/abc  " });
  await as.mutation(api.translatorSheet.setLink, { topicSlug: "hindi", lang: "hi", kind: "poster", url: "https://drive.test/p.jpg" });
  expect(await hi()).toMatchObject({ adUrl: "https://youtu.be/abc", posterUrl: "https://drive.test/p.jpg" });

  await as.mutation(api.translatorSheet.setLink, { topicSlug: "hindi", lang: "hi", kind: "ad", url: "" });
  expect(await hi()).toMatchObject({ adUrl: null, posterUrl: "https://drive.test/p.jpg" });

  await expect(
    as.mutation(api.translatorSheet.setLink, { topicSlug: "hindi", lang: "hi", kind: "ad", url: "javascript:alert(1)" }),
  ).rejects.toThrow();
  // An Edition the course does not have.
  await expect(
    as.mutation(api.translatorSheet.setLink, { topicSlug: "hindi", lang: "fi", kind: "ad", url: "https://x.test" }),
  ).rejects.toThrow();
});
