import { v } from "convex/values";
import { internalMutation, mutation, query } from "./_generated/server";
import type { Doc, Id } from "./_generated/dataModel";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { requireOwnedTopic, topicBySlug } from "./topicAccess";
import { scheduleInvite } from "./shares";
import { shareRole } from "./shareGrants";
import { grantsFor } from "./grants";
import { learnerCompletion } from "./learners";
import { preferEdition } from "./editionPreference";
import { SOURCE_LANG } from "./sourceLang";
import { narratedLessonKeys } from "./lessonAudio";
import { livePublishedLangs } from "./publishedEditions";

// The two Sharing-tab nudges (2026-09-21). Both are the same shape: the owner
// presses a button, we work out who is sitting on something they never used, and
// we re-send them the one email that unblocks them.
//
//   1. Learners who never started. Exactly the Dashboard's "Not started" bucket,
//      the people who have completed zero lessons.
//   2. Invited translators who never signed up. A pending invite carrying the
//      Editor role, so there is no account yet to hold the Share.
//
// **"Not started" means zero COMPLETED lessons, not "never opened".** That is the
// operator's definition (2026-09-21) and, more to the point, it is the one the
// Dashboard tab one click away already draws. Both now read it from the same
// `learners.learnerCompletion` walk, so the chart saying 23 and the button saying
// 4 is not a state this UI can get into. Someone who opened lesson one, read half
// of it and never ticked it is precisely who this email is for.
//
// **Both audiences are the whole course, every language, not the Edition the
// Sharing tab happens to be showing.** Scoping them per Edition is what the first
// cut did and it was wrong in the obvious way: the operator sits on the English
// source tab, where nobody is invited to translate and the learners are spread
// across af/bn/de/es, and both rows read zero while the Dashboard right next to
// them listed the people by name. The link carries the language instead: each
// recipient is mailed at their OWN Edition.
//
// Both ride the existing invite rail (convex/shares.ts scheduleInvite,
// convex/email.ts): same Resend sender, same tenant branding, same best-effort
// property, a bounced nudge never fails the mutation. The link is always
// `/courses/<slug>?lang=<their lang>`, which is a real URL for a signed-out
// translator too: AppGate renders sign-in in place at that URL, so creating the
// account lands them on the language they were asked to edit.
//
// Neither is scheduled or automatic. They fire only when the owner presses the
// button and confirms, so re-sending is the operator's judgement call and there
// is no unsubscribe rail to build for a cron that does not exist.

// One nudge: who to mail, and which Edition to land them in.
type Recipient = { email: string; lang: string };

// Which Edition to mail a learner at: the one they hold, preferring the source
// when they hold several. Through `grantsFor`, which is the one place the grant
// tables are read for a caller (ticket 28's boundary, and a boundary test keeps
// it that way) and which also resolves a free published Edition, the grant that
// is not a row. A learner can still hold nothing resolvable, and then the source
// Edition is the honest fallback.
async function editionFor(ctx: QueryCtx, topicId: Id<"topics">, userId: Id<"users">): Promise<string> {
  const grants = await grantsFor(ctx, topicId, userId);
  return preferEdition([...grants.keys()]) ?? SOURCE_LANG;
}

// The learners who have completed nothing, each with the Edition to mail them at.
// The population and the "completed" rule are `learnerCompletion`'s, so this is
// the Dashboard's "Not started" bucket and nothing else. An account with no email
// (deleted, or never had one) is dropped rather than guessed at.
async function notStartedLearners(ctx: QueryCtx, topic: Doc<"topics">): Promise<Recipient[]> {
  const { completed, truncated } = await learnerCompletion(ctx, topic);
  // Past the scan cap the walk refuses to guess, and so does this: mailing an
  // audience computed from a partial scan is worse than mailing nobody.
  if (truncated) return [];
  const out: Recipient[] = [];
  for (const [userId, marks] of completed) {
    if (marks > 0) continue;
    const user = await ctx.db.get(userId);
    if (!user?.email) continue;
    out.push({ email: user.email, lang: await editionFor(ctx, topic._id, userId) });
  }
  return out;
}

// The invited translators of this course with no account yet: every pending
// invite carrying the Editor role, in every language. An accepted Share is
// excluded by construction, it lives in `shares`, not `pendingShares`, so this
// email is only ever "you still need an account".
//
// One email per (address, language), not per address: someone invited to
// translate two Editions is waiting on two different things and each email links
// to its own. Legacy rows carry no `lang` and read as the source Edition.
async function pendingTranslators(ctx: QueryCtx, topicId: Id<"topics">): Promise<Recipient[]> {
  const pending = await ctx.db
    .query("pendingShares")
    .withIndex("by_topic", (q) => q.eq("topicId", topicId))
    .collect();
  const seen = new Set<string>();
  const out: Recipient[] = [];
  for (const p of pending) {
    if (shareRole(p) !== "editor") continue;
    const lang = p.lang ?? SOURCE_LANG;
    const key = `${p.email}|${lang}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ email: p.email, lang });
  }
  return out;
}

// Owner-only: resolve the Topic the nudge is about, or throw.
async function ownedTopic(ctx: QueryCtx, topicSlug: string): Promise<{ topic: Doc<"topics">; ownerEmail: string }> {
  const { userId, topic } = await requireOwnedTopic(ctx, topicSlug);
  const owner = await ctx.db.get(userId);
  return { topic, ownerEmail: owner?.email ?? "" };
}

// How many people each nudge would reach, for the button subtitles and the
// confirmations. Owner-only, and it counts rather than lists: the Sharing tab
// only ever needs the number, and a count keeps the audience out of a client
// payload. Course-wide, so it does not take a language. `truncated` mirrors the
// Dashboard's: too much progress data to count, so the row says so instead of
// showing a zero it cannot stand behind.
export const nudgeAudience = query({
  args: { topicSlug: v.string() },
  returns: v.object({ notStarted: v.number(), translators: v.number(), truncated: v.boolean() }),
  handler: async (ctx, { topicSlug }) => {
    const { topic } = await ownedTopic(ctx, topicSlug);
    const { truncated } = await learnerCompletion(ctx, topic);
    return {
      notStarted: (await notStartedLearners(ctx, topic)).length,
      translators: (await pendingTranslators(ctx, topic._id)).length,
      truncated,
    };
  },
});

// What a reminder in one Edition can point at beyond the course (2026-12-14): the
// Edition's YouTube video, which is its Ad link on the Translators tab
// (`editionLinks.adUrl`), and whether any of its lessons is narrated.
type ReminderExtras = { videoUrl?: string; audio: boolean };

async function reminderExtras(ctx: QueryCtx, topicId: Id<"topics">, lang: string): Promise<ReminderExtras> {
  const link = await ctx.db
    .query("editionLinks")
    .withIndex("by_topic_lang", (q) => q.eq("topicId", topicId).eq("lang", lang))
    .unique();
  return {
    videoUrl: link?.adUrl || undefined,
    audio: (await narratedLessonKeys(ctx, topicId, lang)).size > 0,
  };
}

// One lookup per Edition, not per recipient.
function extrasCache(ctx: QueryCtx, topicId: Id<"topics">) {
  const memo = new Map<string, Promise<ReminderExtras>>();
  return (lang: string) => {
    if (!memo.has(lang)) memo.set(lang, reminderExtras(ctx, topicId, lang));
    return memo.get(lang)!;
  };
}

// Sends a second apart, for the same reason as `AUDIO_SPACING_MS` below.
const REMINDER_SPACING_MS = 1000;

// Schedule one nudge email per recipient, after the mutation commits, each at its
// own Edition. Returns how many were scheduled, which is what the tab reports.
async function sendAll(
  ctx: MutationCtx,
  recipients: Recipient[],
  opts: { kind: "reminder" | "translator"; topic: Doc<"topics">; inviterEmail: string },
): Promise<number> {
  const extras = extrasCache(ctx, opts.topic._id);
  for (const [i, { email, lang }] of recipients.entries()) {
    await scheduleInvite(ctx, {
      ...(opts.kind === "reminder" ? await extras(lang) : {}),
      delayMs: i * REMINDER_SPACING_MS,
      to: email,
      kind: opts.kind,
      topic: opts.topic,
      editionLang: lang,
      inviterEmail: opts.inviterEmail,
      // A learner holds a read seat; a pending translator was invited to edit.
      role: opts.kind === "reminder" ? "viewer" : "editor",
    });
  }
  return recipients.length;
}

// Remind every learner on this course who has completed nothing. Owner-only.
export const remindNotStarted = mutation({
  args: { topicSlug: v.string() },
  returns: v.number(),
  handler: async (ctx, { topicSlug }) => {
    const { topic, ownerEmail } = await ownedTopic(ctx, topicSlug);
    return await sendAll(ctx, await notStartedLearners(ctx, topic), {
      kind: "reminder",
      topic,
      inviterEmail: ownerEmail,
    });
  },
});

// The same reminder, run by the operator from the CLI (2026-12-14) instead of the
// Sharing tab's button:
//
//   npx convex run nudges:remindNotStartedRun '{"topicSlug":"prophetic-school"}'                          # count
//   npx convex run nudges:remindNotStartedRun '{"topicSlug":"prophetic-school","testTo":"me@x.com"}'      # one sample
//   npx convex run nudges:remindNotStartedRun '{"topicSlug":"prophetic-school","apply":true}'             # send
//
// Without `apply` or `testTo` it sends nothing and reports, per Edition, how many
// learners it would reach and whether their email carries a video and an audio
// line. `testTo` mails one sample, at `testLang` (default the source Edition), to
// that address and to nobody else, so the copy can be approved first.
export const remindNotStartedRun = internalMutation({
  args: {
    topicSlug: v.string(),
    apply: v.optional(v.boolean()),
    testTo: v.optional(v.string()),
    testLang: v.optional(v.string()),
  },
  returns: v.object({
    editions: v.array(v.object({ lang: v.string(), learners: v.number(), video: v.boolean(), audio: v.boolean() })),
    sent: v.number(),
  }),
  handler: async (ctx, { topicSlug, apply, testTo, testLang }) => {
    const topic = await topicBySlug(ctx, topicSlug);
    if (!topic) throw new Error("topic not found");
    const { truncated } = await learnerCompletion(ctx, topic);
    if (truncated) throw new Error("too much progress data to resolve the audience");
    const owner = topic.ownerId ? await ctx.db.get(topic.ownerId) : null;
    const recipients = await notStartedLearners(ctx, topic);
    const extras = extrasCache(ctx, topic._id);

    const byLang = new Map<string, number>();
    for (const r of recipients) byLang.set(r.lang, (byLang.get(r.lang) ?? 0) + 1);
    const editions = [];
    for (const [lang, learners] of [...byLang].sort()) {
      const e = await extras(lang);
      editions.push({ lang, learners, video: !!e.videoUrl, audio: e.audio });
    }

    let sent = 0;
    if (testTo) {
      sent = await sendAll(ctx, [{ email: testTo, lang: testLang ?? SOURCE_LANG }], {
        kind: "reminder",
        topic,
        inviterEmail: owner?.email ?? "",
      });
    } else if (apply) {
      sent = await sendAll(ctx, recipients, { kind: "reminder", topic, inviterEmail: owner?.email ?? "" });
    }
    return { editions, sent };
  },
});

// Nudge every invited translator of this course who has not created an account.
// Owner-only.
export const remindPendingTranslators = mutation({
  args: { topicSlug: v.string() },
  returns: v.number(),
  handler: async (ctx, { topicSlug }) => {
    const { topic, ownerEmail } = await ownedTopic(ctx, topicSlug);
    return await sendAll(ctx, await pendingTranslators(ctx, topic._id), {
      kind: "translator",
      topic,
      inviterEmail: ownerEmail,
    });
  },
});

// ---- the audio announcement (2026-11-27) -------------------------------------
//
// A one-off the operator runs from the CLI once a course has been recorded:
//
//   npx convex run nudges:announceAudio '{"topicSlug":"prophetic-school"}'               # count
//   npx convex run nudges:announceAudio '{"topicSlug":"prophetic-school","apply":true}'  # send
//
// Internal, with no button: unlike the two nudges above it is not something to
// re-send, and a second run mails everybody a second time. Without `apply` it
// counts and sends nothing.
//
// **The audience is who can actually hear it.** Narration is the English Edition
// only (`lessonAudio.narrationFor`), so a learner holding only a translation
// would open the course and find no play control. So: every account that HOLDS
// the English Edition, and every address INVITED to it that has no account yet.
// A translated Edition's holders and invited translators are left out.
//
// Sends are a second apart. Resend's default limit is a couple of requests a
// second and `email.sendInvite` only logs a refusal, so a batch scheduled all
// at once would lose its tail without anybody noticing.
const AUDIO_SPACING_MS = 1000;

export const announceAudio = internalMutation({
  args: { topicSlug: v.string(), apply: v.optional(v.boolean()) },
  returns: v.object({ holders: v.number(), invited: v.number(), sent: v.boolean() }),
  handler: async (ctx, { topicSlug, apply }) => {
    const topic = await topicBySlug(ctx, topicSlug);
    if (!topic) throw new Error("topic not found");
    const { completed, truncated } = await learnerCompletion(ctx, topic);
    // Same refusal as the reminder: an audience from a partial scan is a guess.
    if (truncated) throw new Error("too much progress data to resolve the audience");

    const holders = new Set<string>();
    for (const userId of completed.keys()) {
      if (!(await grantsFor(ctx, topic._id, userId)).has(SOURCE_LANG)) continue;
      const user = await ctx.db.get(userId);
      if (user?.email) holders.add(user.email);
    }
    const pending = await ctx.db
      .query("pendingShares")
      .withIndex("by_topic", (q) => q.eq("topicId", topic._id))
      .collect();
    const invited = new Set<string>();
    for (const p of pending) {
      if ((p.lang ?? SOURCE_LANG) === SOURCE_LANG && !holders.has(p.email)) invited.add(p.email);
    }

    if (apply) {
      const owner = topic.ownerId ? await ctx.db.get(topic.ownerId) : null;
      const mail = [
        ...[...holders].map((to) => ({ to, kind: "audio" as const })),
        ...[...invited].map((to) => ({ to, kind: "audio-invited" as const })),
      ];
      for (const [i, m] of mail.entries()) {
        await scheduleInvite(ctx, {
          ...m,
          topic,
          editionLang: SOURCE_LANG,
          inviterEmail: owner?.email ?? "",
          role: "viewer",
          delayMs: i * AUDIO_SPACING_MS,
        });
      }
    }
    return { holders: holders.size, invited: invited.size, sent: !!apply };
  },
});

// ---- the YouTube announcement (2026-12-14) -----------------------------------
//
// A one-off, like `announceAudio`: every learner of the course, started or not,
// mailed their own Edition's YouTube video and asked to watch it and pass it on.
//
//   npx convex run nudges:announceVideos '{"topicSlug":"prophetic-school"}'                      # count
//   npx convex run nudges:announceVideos '{"topicSlug":"prophetic-school","testTo":"me@x.com"}'  # one sample
//   npx convex run nudges:announceVideos '{"topicSlug":"prophetic-school","apply":true}'         # send
//
// **Only a published Edition with a video.** The email asks people to share the
// link, and the ad guide (docs/guides/course-ad/prophetic-school-ad.md) keeps an
// unpublished Edition's ad Unlisted and unposted. A learner whose Edition is
// unpublished or has no Ad link is counted under `skipped` and not mailed.
export const announceVideos = internalMutation({
  args: {
    topicSlug: v.string(),
    apply: v.optional(v.boolean()),
    testTo: v.optional(v.string()),
    testLang: v.optional(v.string()),
  },
  returns: v.object({
    editions: v.array(
      v.object({ lang: v.string(), learners: v.number(), mailed: v.boolean(), published: v.boolean(), video: v.boolean(), audio: v.boolean() }),
    ),
    sent: v.number(),
  }),
  handler: async (ctx, { topicSlug, apply, testTo, testLang }) => {
    const topic = await topicBySlug(ctx, topicSlug);
    if (!topic) throw new Error("topic not found");
    const { completed, truncated } = await learnerCompletion(ctx, topic);
    if (truncated) throw new Error("too much progress data to resolve the audience");
    const published = await livePublishedLangs(ctx, topic._id);
    const extras = extrasCache(ctx, topic._id);
    const eligible = async (lang: string) => published.has(lang) && !!(await extras(lang)).videoUrl;

    const byLang = new Map<string, string[]>();
    const seen = new Set<string>();
    for (const userId of completed.keys()) {
      const user = await ctx.db.get(userId);
      if (!user?.email || seen.has(user.email)) continue;
      seen.add(user.email);
      const lang = await editionFor(ctx, topic._id, userId);
      byLang.set(lang, [...(byLang.get(lang) ?? []), user.email]);
    }
    const editions = [];
    const mail: Recipient[] = [];
    for (const [lang, emails] of [...byLang].sort()) {
      const e = await extras(lang);
      const ok = await eligible(lang);
      if (ok) mail.push(...emails.map((email) => ({ email, lang })));
      editions.push({ lang, learners: emails.length, mailed: ok, published: published.has(lang), video: !!e.videoUrl, audio: e.audio });
    }

    const owner = topic.ownerId ? await ctx.db.get(topic.ownerId) : null;
    const send = async (to: Recipient[]) => {
      for (const [i, { email, lang }] of to.entries()) {
        await scheduleInvite(ctx, {
          ...(await extras(lang)),
          to: email,
          kind: "videos",
          topic,
          editionLang: lang,
          inviterEmail: owner?.email ?? "",
          role: "viewer",
          delayMs: i * REMINDER_SPACING_MS,
        });
      }
      return to.length;
    };
    let sent = 0;
    if (testTo) {
      const lang = testLang ?? SOURCE_LANG;
      if (!(await eligible(lang))) throw new Error(`"${lang}" is unpublished or has no video`);
      sent = await send([{ email: testTo, lang }]);
    } else if (apply) {
      sent = await send(mail);
    }
    return { editions, sent };
  },
});
