// A Guest's per-device progress, carried into the account they sign up with
// (guest-signup, 2026-12-01). The Guest reader keeps its ticks in localStorage
// (PublicReader `DONE_KEY`), which an account can't see. When a Guest presses a
// sign-up button, the reader writes this note; once they are signed in on the
// course's own URL, the authed reader writes each lesson to their Progress
// (`capture.setProgress`) and drops the note. One note per device, for the one
// course they were reading: a later press overwrites it.
//
// Nothing here is trusted for anything that matters: a Guest could forge the
// note, and could equally tap through every lesson signed in. It saves them
// re-doing what they already did on this device, and that is all it is for.

const KEY = "hindi:guest-carry";
// Long enough for a password reset or a Google round trip, short enough that a
// note left behind by an abandoned sign-up doesn't tick lessons weeks later.
const MAX_AGE_MS = 24 * 60 * 60 * 1000;

export type GuestCarry = {
  slug: string;
  lang: string;
  // The lesson they pressed the button on, where they land once signed in.
  at: string;
  // Lesson keys to mark completed in their new account.
  done: string[];
  ts: number;
};

export function parseCarry(raw: string | null, now: number): GuestCarry | null {
  if (!raw) return null;
  try {
    const c = JSON.parse(raw) as Partial<GuestCarry>;
    if (typeof c.slug !== "string" || typeof c.lang !== "string" || typeof c.at !== "string") return null;
    if (typeof c.ts !== "number" || now - c.ts > MAX_AGE_MS || c.ts > now) return null;
    const done = Array.isArray(c.done) ? c.done.filter((k): k is string => typeof k === "string") : [];
    return { slug: c.slug, lang: c.lang, at: c.at, done, ts: c.ts };
  } catch {
    return null;
  }
}

export function writeCarry(carry: Omit<GuestCarry, "ts">): void {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...carry, ts: Date.now() }));
  } catch {
    // Private mode or storage blocked: sign-up still works, progress just stays behind.
  }
}

export function readCarry(): GuestCarry | null {
  try {
    return parseCarry(localStorage.getItem(KEY), Date.now());
  } catch {
    return null;
  }
}

export function clearCarry(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Nothing to clear.
  }
}
