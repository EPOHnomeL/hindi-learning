// The invite-email renderer (see .scratch/invite-emails). A pure, dependency-free
// module — no Convex server imports — so it's unit-testable without a runtime and
// reused by the `email.sendInvite` action to build the Resend payload.

// `purchased` (manual EFT rail, ywampotch-launch ticket 05) is not an invite: it
// is the one email a buyer gets when the operator confirms their bank transfer
// cleared. It rides this renderer because the markup, brand and palette are
// identical and a second email module would be a second thing to keep in step.
//
// `reminder` and `translator` (the two Sharing-tab nudges, 2026-09-21) are not
// invites either: they are the owner's deliberate re-send to people who already
// hold something and never acted on it — a buyer who never opened the course,
// and an invited translator who never made an account. Same reason as
// `purchased`: identical markup, brand and palette, so a second module would be
// a second thing to keep in step.
//
// `audio` and `audio-invited` (2026-11-27) announce that a course can now be
// listened to: the first to everyone who holds its English Edition, the second
// to people invited to it who have no account yet. Same reason again: identical
// markup, brand and palette.
export type InviteKind =
  | "granted"
  | "invited"
  | "role-changed"
  | "purchased"
  | "reminder"
  | "translator"
  | "audio"
  | "audio-invited"
  | "videos";

export type InviteData = {
  courseTitle: string;
  langName: string;
  inviterEmail: string;
  role: "viewer" | "editor";
  // The URL the button/link points at: the Edition deep link (granted /
  // role-changed) or the sign-up page (invited).
  link: string;
  // The reminder and the videos email only (2026-12-14): the Edition's YouTube
  // video (its `editionLinks.adUrl`), and whether its lessons are narrated.
  // Every other kind ignores both.
  videoUrl?: string;
  audio?: boolean;
};

export type RenderedEmail = { subject: string; html: string; text: string };

// The flat, inline-hex palette the email markup interpolates. Kept separate from
// the 14-token tenant palette: email is light-only (dark mode is client-controlled,
// not worth chasing) and needs just these eight slots.
export type Palette = {
  page: string;
  card: string;
  border: string;
  heading: string;
  body: string;
  muted: string;
  faint: string;
  accent: string;
};

// Tenant branding for an invite (whitelabel issue 14). When present, the email
// carries the inviter's tenant brand instead of the default site's: `name` is the
// tenant `displayName`, `colors` its derived palette, `logoUrl` an absolute
// storage URL for the header logo (null → text wordmark fallback).
export type Brand = {
  name: string;
  colors: Palette;
  logoUrl: string | null;
};

// The product name shown to recipients. Matches the my-course.app domain they
// see in the From address and the link.
export const BRAND = "My Course";

// Where a recipient can write back. The same address the legal pages give.
export const SUPPORT_EMAIL = "support@my-course.app";

// Warm palette, aligned with the app (maroon accent, cream/brown).
export const C: Palette = {
  page: "#f5efe6",
  card: "#ffffff",
  border: "#e7ddd4",
  heading: "#2b2320",
  body: "#4a413b",
  muted: "#8a7d70",
  faint: "#a89b8d",
  accent: "#8a3324",
};

// The default-site brand: the house name, palette, and no logo (text wordmark).
// Passing this — or nothing — renders exactly as the pre-whitelabel email did.
const DEFAULT_BRAND: Brand = { name: BRAND, colors: C, logoUrl: null };

// Derive the email palette from a tenant's **light** theme tokens (whitelabel
// issue 14 / ticket 03 decision 7). Light-only by design. The ticket's mapping:
// page←paper, card←card, border←line, heading←ink, body/muted←soft, accent←accent;
// `faint` (the faintest footer text) has no dedicated token, so it also takes
// `soft`. A missing token falls back to the default so a partial palette can't
// blank out a slot.
export function paletteFromTokens(light: Record<string, string>): Palette {
  const t = (token: string, fallback: string) => light[token] ?? fallback;
  return {
    page: t("paper", C.page),
    card: t("card", C.card),
    border: t("line", C.border),
    heading: t("ink", C.heading),
    body: t("soft", C.body),
    muted: t("soft", C.muted),
    faint: t("soft", C.faint),
    accent: t("accent", C.accent),
  };
}
export const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

// Minimal HTML entity escape — enough to keep a stray angle bracket or quote in
// user-supplied text (course title, inviter email) from breaking the markup.
function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// Turn the support address, and the video URL when there is one, into links in
// an already-escaped note. Each appears at most once in a note.
function linkify(escaped: string, accent: string, urls: (string | undefined)[]): string {
  let out = escaped.replace(SUPPORT_EMAIL, `<a href="mailto:${SUPPORT_EMAIL}" style="color:${accent};">${SUPPORT_EMAIL}</a>`);
  for (const url of urls) {
    if (!url) continue;
    const u = esc(url);
    out = out.replace(u, `<a href="${u}" style="color:${accent};word-break:break-all;">${u}</a>`);
  }
  return out;
}

// "view" / "edit" — the access verb; and "Viewer" / "Editor" — the role noun.
const access = (role: InviteData["role"]) => (role === "editor" ? "edit" : "view");
const roleNoun = (role: InviteData["role"]) => (role === "editor" ? "Editor" : "Viewer");

// Render one invite email to { subject, html, text }. The three kinds:
// - "granted"      — recipient already has an account; deep-link into the Edition.
// - "invited"      — no account yet; link to sign-up.
// - "role-changed" — an accepted Viewer↔Editor change; deep-link into the Edition.
// - "reminder"     — a learner who has completed nothing; deep-link into the
//                    Edition they hold.
// - "translator"   — an invited translator with no account; deep-link into
//                    their Edition, whose URL renders sign-in in place (AppGate).
export function renderInviteEmail(kind: InviteKind, data: InviteData, brand: Brand = DEFAULT_BRAND): RenderedEmail {
  const { courseTitle, langName, inviterEmail, role, link, videoUrl, audio } = data;
  const { name: BRAND, colors: C, logoUrl } = brand;
  const edition = `the ${langName} edition of “${courseTitle}”`;

  let subject: string;
  let heading: string;
  let lead: string;
  let cta: string;
  // A second, quieter paragraph under the lead. Only the audio announcement and
  // a reminder with a video or narration have one; every other kind renders
  // exactly as it did before it existed.
  const reminderNote =
    kind === "reminder"
      ? [
          audio ? `You can listen to the lessons as well as read them: open a lesson and press play under its heading.` : "",
          videoUrl ? `Not sure where to begin? Watch the short video about the course on YouTube: ${videoUrl}` : "",
        ]
          .filter(Boolean)
          .join(" ")
      : kind === "videos"
        ? [
            audio ? `You can listen to the lessons as well as read them: open a lesson and press play under its heading.` : "",
            `Open the course any time: ${link}`,
          ]
            .filter(Boolean)
            .join(" ")
        : "";
  const note =
    kind === "audio" || kind === "audio-invited"
      ? `The audio is in English for now, and we are working on bringing it to the other languages. Questions, or trouble playing a lesson? Email ${SUPPORT_EMAIL}.`
      : reminderNote;
  // Where the button goes: the video for the videos email, else the course.
  const ctaLink = kind === "videos" && videoUrl ? videoUrl : link;
  if (kind === "videos") {
    // Everyone who holds the course, started or not. Two asks: watch it, and
    // pass it on. The course link sits in the note under it.
    subject = `Watch “${courseTitle}” on YouTube, and pass it on`;
    heading = "Watch it, then pass it on";
    lead = `“${courseTitle}” now has a short video on YouTube in ${langName}. Watch it, and if the course has helped you, share the link with a friend, your small group or your church.`;
    cta = "Watch on YouTube";
  } else if (kind === "audio") {
    // A learner who already holds the course. Say what is new, where the button
    // is and that there is a choice of voice; nothing about how it was made.
    subject = `You can now listen to “${courseTitle}”`;
    heading = "Now you can listen";
    lead = `Every lesson of “${courseTitle}” on ${BRAND} now has audio. Open a lesson, press play under its heading, and pick a male or female voice from the cog on the player. Listen on a walk, in the car, or while you follow along on the page.`;
    cta = "Listen now";
  } else if (kind === "audio-invited") {
    // Invited, no account yet. The link is the course URL, which renders sign-in
    // in place (AppGate), so creating the account lands them on the course.
    subject = `“${courseTitle}” now has audio`;
    heading = "Your course now has audio";
    // The site's name, not the owner's address (the owner's call, 2026-11-27):
    // this goes to a whole list at once and reads as the organisation speaking.
    lead = `${BRAND} invited you to “${courseTitle}”, and every lesson can now be listened to as well as read. Create your account with this email address, open a lesson and press play. You can pick a male or female voice.`;
    cta = "Create your account";
  } else if (kind === "reminder") {
    // Nobody in this audience has ticked off a single lesson. They may well have
    // opened the course, so the copy cannot say they never did. It also cannot
    // say they bought it: the audience is every learner, which includes a seat
    // shared with them and a free published Edition they simply read. No guilt,
    // no scolding, just the door with their language on it.
    subject = `Your ${langName} edition of “${courseTitle}” is waiting`;
    heading = "Your course is waiting";
    lead = `You have full access to ${edition} on ${BRAND}, and not one lesson is ticked off yet. Open it and mark your first lesson complete whenever you’re ready.`;
    cta = "Start the course";
  } else if (kind === "translator") {
    // An invited translator with no account yet. The link deep-links at their own
    // Edition, so signing up lands them on the thing they were asked to edit.
    subject = `Create your account to translate “${courseTitle}”`;
    heading = "Your translation is waiting";
    lead = `${inviterEmail} invited you to edit ${edition} on ${BRAND}. Create your account with this email address and you’ll land straight on the ${langName} edition, ready to edit.`;
    cta = "Create your account";
  } else if (kind === "purchased") {
    // The buyer paid by bank transfer and has been waiting — hours, maybe days.
    // The only job of this email is "the money landed, your access is live, here
    // is the door". `inviterEmail` is carried in the payload but says nothing to a
    // buyer, so the copy ignores it.
    subject = `Your access to “${courseTitle}” is live`;
    heading = "Payment confirmed";
    lead = `We've matched your bank transfer and unlocked ${edition} on ${BRAND}. It's yours for good — open it whenever you like.`;
    cta = "Start the course";
  } else if (kind === "invited") {
    subject = `You’ve been invited to “${courseTitle}”`;
    heading = "You’ve been invited";
    lead = `${inviterEmail} invited you to ${edition} on ${BRAND}. Create your account to get ${access(role)} access.`;
    cta = "Create your account";
  } else if (kind === "role-changed") {
    subject = `Your access to “${courseTitle}” changed`;
    heading = "Your access changed";
    lead = `${inviterEmail} changed your access to ${edition} on ${BRAND}. You are now ${roleNoun(role)} — you have ${access(role)} access.`;
    cta = "Open the course";
  } else {
    subject = `You’ve been given access to “${courseTitle}”`;
    heading = "You’ve been given access";
    lead = `${inviterEmail} gave you ${access(role)} access to ${edition} on ${BRAND}.`;
    cta = "Open the course";
  }

  // Why-you-got-this line. A buyer who paid was not "shared a course with", and a
  // wrong reason on a payment email is exactly the kind of thing that reads as a
  // scam to someone who has just transferred money to a stranger's account.
  const because =
    kind === "purchased"
      ? `You received this because you bought a course on ${BRAND}.`
      : kind === "reminder" || kind === "audio" || kind === "videos"
      ? `You received this because you have access to a course on ${BRAND}.`
      : `You received this because someone shared a course with you on ${BRAND}.`;

  const text = `${heading}\n\n${lead}\n\n${note ? `${note}\n\n` : ""}${cta}: ${ctaLink}\n\n${because}\n`;

  // Header: the tenant logo (absolute storage URL) when set, else the text
  // wordmark (the brand name in the accent colour) — the pre-whitelabel default.
  const wordmark = logoUrl
    ? `<img src="${esc(logoUrl)}" alt="${esc(BRAND)}" height="32" style="display:block;height:32px;width:auto;border:0;outline:none;text-decoration:none;">`
    : BRAND;

  // Empty for every kind without a note, so those emails are byte-identical.
  const noteHtml = note
    ? `
              <p style="margin:0 0 26px;font-size:14px;line-height:1.6;color:${C.muted};">${linkify(esc(note), C.accent, [videoUrl, kind === "videos" ? link : undefined])}</p>`
    : "";

  const html = `<!-- invite email -->
<div style="margin:0;padding:0;background:${C.page};">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${esc(lead)}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.page};border-collapse:collapse;">
    <tr>
      <td align="center" style="padding:32px 16px;">
        <table role="presentation" width="480" cellpadding="0" cellspacing="0" style="width:480px;max-width:100%;border-collapse:collapse;">
          <tr>
            <td style="padding:0 4px 20px;font-family:${FONT};font-size:19px;font-weight:700;letter-spacing:0.3px;color:${C.accent};">${wordmark}</td>
          </tr>
          <tr>
            <td style="background:${C.card};border:1px solid ${C.border};border-radius:14px;padding:32px;font-family:${FONT};">
              <h1 style="margin:0 0 14px;font-size:20px;line-height:1.3;font-weight:700;color:${C.heading};">${esc(heading)}</h1>
              <p style="margin:0 0 ${note ? 14 : 26}px;font-size:16px;line-height:1.6;color:${C.body};">${esc(lead)}</p>${noteHtml}
              <table role="presentation" cellpadding="0" cellspacing="0" style="border-collapse:collapse;">
                <tr>
                  <td style="border-radius:8px;background:${C.accent};">
                    <a href="${esc(ctaLink)}" style="display:inline-block;padding:13px 26px;font-family:${FONT};font-size:15px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:8px;">${cta}</a>
                  </td>
                </tr>
              </table>
              <p style="margin:26px 0 0;font-size:13px;line-height:1.5;color:${C.muted};">Or paste this link into your browser:<br><a href="${esc(ctaLink)}" style="color:${C.accent};word-break:break-all;">${esc(ctaLink)}</a></p>
            </td>
          </tr>
          <tr>
            <td style="padding:20px 4px 0;font-family:${FONT};font-size:12px;line-height:1.5;color:${C.faint};">${because}</td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</div>`;

  return { subject, html, text };
}
