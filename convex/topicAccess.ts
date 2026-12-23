import { getAuthUserId } from "@convex-dev/auth/server";
import type { QueryCtx } from "./_generated/server";
import type { Doc, Id } from "./_generated/dataModel";
import { SOURCE_LANG } from "./sourceLang";
import { shareLang, shareRole, userByEmail } from "./shareGrants";
import { grantsFor } from "./grants";
import { resolveEdition, type EditionAccess } from "./edition";

// The four Topic resolvers: by slug, and the three that hand back a Topic only if
// the caller may own, read or edit it. (Plain module, no Convex functions
// registered here.) Split out of `edition.ts` (then `lib.ts`) by technical-foundation/16. Their
// subject is the Topic row, not the Edition: each returns `Doc<"topics"> | null`,
// and the two that consult the grant walk are consumers of the Edition core
// rather than part of it, so the dependency points one way, into `edition.ts`.
// `resolveReaderEdition` lives here for the same reason: it starts from a slug
// and asks `edition.ts` which Edition the caller is served.

export async function topicBySlug(ctx: QueryCtx, slug: string): Promise<Doc<"topics"> | null> {
  return await ctx.db
    .query("topics")
    .withIndex("by_slug", (q) => q.eq("slug", slug))
    .unique();
}

// The Topic with this slug, or a refusal. For an operator or Admin path that has
// already authorised itself some other way and only needs the row to exist; a
// signed-in caller's own guards are further down.
export async function requireTopic(ctx: QueryCtx, slug: string): Promise<Doc<"topics">> {
  const topic = await topicBySlug(ctx, slug);
  if (!topic) throw new Error("topic not found");
  return topic;
}

// A Topic owned by `userId` with this slug, or null. The owner-scoped resolver
// shared by the reader's content and capture queries.
export async function getOwnedTopic(ctx: QueryCtx, userId: Id<"users">, slug: string): Promise<Doc<"topics"> | null> {
  return await ctx.db
    .query("topics")
    .withIndex("by_owner_slug", (q) => q.eq("ownerId", userId).eq("slug", slug))
    .unique();
}

// A Topic this user may *read*: one they own, or one shared with them as a
// Viewer. The read-side sibling of getOwnedTopic — write paths stay owner-only.
// Slug is globally unique today, so we resolve by slug then check access.
export async function getViewableTopic(ctx: QueryCtx, userId: Id<"users">, slug: string): Promise<Doc<"topics"> | null> {
  const topic = await topicBySlug(ctx, slug);
  if (!topic) return null;
  if (topic.ownerId === userId) return topic;
  // Holding ANY Edition grants topic-level visibility — a Share, an Entitlement,
  // an enrollment, or a free published Edition all read ≡ a Viewer, and each
  // carries the same knock-on rights (own Progress, Resources, Certificate
  // eligibility). WHICH Edition is resolved separately by `readableLang`, so this
  // is exactly "is the caller's grant walk non-empty?". A caller holding nothing
  // (e.g. a Preview-only visitor to a paid course) gets null here and reaches
  // content only through the reader's resolver, never the owner/Viewer write &
  // capture seams.
  const grants = await grantsFor(ctx, topic._id, userId);
  return grants.size > 0 ? topic : null;
}

// A Topic this user may *edit* on one Edition (ADR 0020): one they own, or one
// they hold an editor-Share for on `lang` (default English). The write-side
// sibling of getViewableTopic — the guard for the owner's in-place prose edits.
// Lang is matched in-memory over `by_topic_viewer` (legacy rows carry no `lang`,
// consistent with `viewerLangs`), so an editor-Share for lang X never authorises
// an edit to lang Y.
export async function getEditableTopic(
  ctx: QueryCtx,
  userId: Id<"users">,
  slug: string,
  lang?: string,
): Promise<Doc<"topics"> | null> {
  const topic = await topicBySlug(ctx, slug);
  if (!topic) return null;
  if (topic.ownerId === userId) return topic;
  const editionLang = lang ?? SOURCE_LANG;
  const shares = await ctx.db
    .query("shares")
    .withIndex("by_topic_viewer", (q) => q.eq("topicId", topic._id).eq("viewerId", userId))
    .collect();
  const canEdit = shares.some((s) => shareLang(s) === editionLang && shareRole(s) === "editor");
  return canEdit ? topic : null;
}

// The Topic an operator script names by its owner's email and its slug, for the
// PUBLISH_SECRET paths, which carry no session to read a caller from. The
// counterpart of `requireOwnedTopic` below, with the owner taken from an argument.
export async function requireOperatorTopic(
  ctx: QueryCtx,
  ownerEmail: string,
  slug: string,
): Promise<{ owner: Doc<"users">; topic: Doc<"topics"> }> {
  const owner = await userByEmail(ctx, ownerEmail);
  if (!owner) throw new Error("owner not found");
  const topic = await getOwnedTopic(ctx, owner._id, slug);
  if (!topic) throw new Error("topic not found");
  return { owner, topic };
}

// ---- Caller-scoped guards ------------------------------------------------------
//
// The signed-in caller and the Topic they may own, edit or read, for a write or a
// query that refuses rather than returning empty. Each throws "unauthenticated"
// when signed out and "topic not found" when the resolver says no, the two
// messages every guarded mutation already used, in that order.

type CallerTopic = { userId: Id<"users">; topic: Doc<"topics"> };

export async function requireOwnedTopic(ctx: QueryCtx, slug: string): Promise<CallerTopic> {
  const userId = await getAuthUserId(ctx);
  if (!userId) throw new Error("unauthenticated");
  const topic = await getOwnedTopic(ctx, userId, slug);
  if (!topic) throw new Error("topic not found");
  return { userId, topic };
}

export async function requireEditableTopic(ctx: QueryCtx, slug: string, lang?: string): Promise<CallerTopic> {
  const userId = await getAuthUserId(ctx);
  if (!userId) throw new Error("unauthenticated");
  const topic = await getEditableTopic(ctx, userId, slug, lang);
  if (!topic) throw new Error("topic not found");
  return { userId, topic };
}

export async function requireViewableTopic(ctx: QueryCtx, slug: string): Promise<CallerTopic> {
  const userId = await getAuthUserId(ctx);
  if (!userId) throw new Error("unauthenticated");
  const topic = await getViewableTopic(ctx, userId, slug);
  if (!topic) throw new Error("topic not found");
  return { userId, topic };
}

// The signed-in reader's Edition of a course, by slug: the caller, the Topic,
// and the Edition `resolveEdition` serves them with its access level. Null when
// signed out, when no course has the slug, or when the served level is "none"
// (not-found to this caller). Every authed reader query starts here and maps
// null to its own empty answer (null, [] or the narration NOTHING).
export async function resolveReaderEdition(
  ctx: QueryCtx,
  topicSlug: string,
  requested?: string | null,
): Promise<{ userId: Id<"users">; topic: Doc<"topics">; lang: string; level: Exclude<EditionAccess, "none"> } | null> {
  const userId = await getAuthUserId(ctx);
  if (!userId) return null;
  const topic = await topicBySlug(ctx, topicSlug);
  if (!topic) return null;
  const { lang, level } = await resolveEdition(ctx, topic, userId, requested ?? null);
  if (level === "none") return null;
  return { userId, topic, lang, level };
}
