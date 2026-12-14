import { v } from "convex/values";
import { internalAction } from "./_generated/server";
import { paletteFromTokens, renderInviteEmail } from "./inviteEmail";
import type { Brand } from "./inviteEmail";

// Best-effort transactional email for invites (see .scratch/invite-emails).
// Scheduled from `shareTopic` / `setShareRole` after the mutation commits, so a
// slow or failing send never blocks or breaks the invite. Sends via Resend's
// REST API with `fetch` — the default Convex runtime (no `"use node"`), no deps.
// `INVITE_FROM_EMAIL` must be an address on a domain verified in Resend.
// Upgrade path: swap this one fetch for the durable @convex-dev/resend component
// (queued retries + idempotency) — the renderer, triggers, and tests are unchanged.

const RESEND_URL = "https://api.resend.com/emails";

// The channel a YouTube video is on, from YouTube's public oEmbed (no key), for
// the videos email's one-click Subscribe. Best-effort: null on any failure, and
// the email then points Subscribe at the video.
async function youtubeChannel(videoUrl: string): Promise<string | null> {
  try {
    const res = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(videoUrl)}`);
    if (!res.ok) return null;
    const { author_url } = (await res.json()) as { author_url?: string };
    return author_url?.startsWith("https://www.youtube.com/") ? author_url : null;
  } catch {
    return null;
  }
}

export type ResendMessage = { to: string; subject: string; html: string; text: string };
export type ResendOutcome = { sent: true } | { sent: false; skipped: true } | { sent: false; status: number; body: string };

// The one Resend sender, shared with `passwordReset.ts`. It owns the transport
// (env vars, endpoint, request shape) and reports what happened; it decides no
// policy. When RESEND_API_KEY / INVITE_FROM_EMAIL are unset it logs the caller's
// `skipWarning` and skips. A non-OK response comes back as its status and body,
// and a thrown `fetch` propagates, so each caller chooses whether to swallow or
// throw (an invite swallows, a password reset throws).
export async function sendViaResend(msg: ResendMessage, skipWarning: string): Promise<ResendOutcome> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.INVITE_FROM_EMAIL;
  if (!apiKey || !from) {
    console.warn(skipWarning);
    return { sent: false, skipped: true };
  }
  const res = await fetch(RESEND_URL, {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    // Resend takes `from` as a plain "Name <email>" string and `to` as a list.
    body: JSON.stringify({ from, to: [msg.to], subject: msg.subject, html: msg.html, text: msg.text }),
  });
  if (!res.ok) return { sent: false, status: res.status, body: await res.text() };
  return { sent: true };
}

export const sendInvite = internalAction({
  args: {
    to: v.string(),
    kind: v.union(
      v.literal("granted"),
      v.literal("invited"),
      v.literal("role-changed"),
      // The confirmed-bank-transfer email (manual EFT rail, ticket 05). Same
      // sender, same no-op-when-unconfigured property: a bounced email must never
      // roll back a confirmed sale.
      v.literal("purchased"),
      // The two Sharing-tab nudges (2026-09-21): the owner re-mailing buyers who
      // never started and invited translators who never signed up.
      v.literal("reminder"),
      v.literal("translator"),
      // The one-off "this course can now be listened to" announcement
      // (2026-11-27, nudges.announceAudio): holders, and invitees with no account.
      v.literal("audio"),
      v.literal("audio-invited"),
      // The YouTube announcement (2026-12-14, nudges.announceVideos).
      v.literal("videos"),
    ),
    courseTitle: v.string(),
    langName: v.string(),
    inviterEmail: v.string(),
    role: v.union(v.literal("viewer"), v.literal("editor")),
    link: v.string(),
    // The reminder only (2026-12-14): the Edition's YouTube video and whether
    // its lessons are narrated. Absent on every other kind.
    videoUrl: v.optional(v.string()),
    audio: v.optional(v.boolean()),
    // The inviter's tenant brand, resolved by the calling mutation from the shared
    // course's tenant (whitelabel issue 14 / ADR 0021): the tenant `displayName`,
    // its raw **light** theme tokens (the action derives the email palette from
    // them), and the logo's absolute URL (null → wordmark). Absent → the default
    // site: house branding, byte-identical to the pre-whitelabel email.
    brand: v.optional(
      v.object({
        name: v.string(),
        light: v.record(v.string(), v.string()),
        logoUrl: v.union(v.string(), v.null()),
      }),
    ),
  },
  returns: v.null(),
  handler: async (_ctx, { to, kind, courseTitle, langName, inviterEmail, role, link, videoUrl, audio, brand: brandArg }) => {
    const brand: Brand | undefined = brandArg
      ? { name: brandArg.name, colors: paletteFromTokens(brandArg.light), logoUrl: brandArg.logoUrl }
      : undefined;

    const { subject, html, text } = renderInviteEmail(
      kind,
      {
        courseTitle,
        langName,
        inviterEmail,
        role,
        link,
        videoUrl,
        audio,
        channelUrl: kind === "videos" && videoUrl ? ((await youtubeChannel(videoUrl)) ?? undefined) : undefined,
      },
      brand,
    );
    // Ship before Resend is configured: log and no-op rather than throw.
    const skipWarning = `sendInvite: RESEND_API_KEY / INVITE_FROM_EMAIL unset ${String.fromCharCode(0x2014)} skipping email`;
    try {
      const outcome = await sendViaResend({ to, subject, html, text }, skipWarning);
      if (!outcome.sent && "status" in outcome) {
        console.error(`sendInvite: Resend ${outcome.status} sending "${kind}" to ${to}: ${outcome.body}`);
      }
    } catch (err) {
      // Best-effort: a send failure must not surface as an invite error.
      console.error(`sendInvite: failed sending "${kind}" to ${to}:`, err);
    }
    return null;
  },
});
