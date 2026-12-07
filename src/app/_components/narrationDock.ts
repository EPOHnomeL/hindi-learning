// The docked narration player's arithmetic (course-narration ticket 01, variant
// B, 2026-09-18). Two pure functions, split out here for the same reason
// `drawerDrag.ts` is: the component owns the `<audio>` element and the pixels,
// and the sums it does on the way are worth testing without one.
//
// Both take numbers straight off an `HTMLAudioElement`, which is why they are
// this defensive. `duration` is NaN between `src` landing and `loadedmetadata`,
// and the dock renders in that window; `currentTime` can sit a frame past
// `duration` at the end. Neither may reach the DOM as "NaN:NaN" or "width:101%".

import { NARRATION_VOICE_REGION, NARRATION_VOICE_SEX } from "../../../convex/narrationVoices";

// Is this a real number of seconds, or one of the placeholders an audio element
// reports while it has nothing to say?
function usable(n: number): boolean {
  return Number.isFinite(n) && n >= 0;
}

// A position as a clock. Minutes and seconds for anything under an hour (every
// lesson in the pilot: the longest measured is around nine minutes), and hours
// above it so a stitched course-wide track never renders "73:04".
export function clock(seconds: number): string {
  const s = usable(seconds) ? Math.floor(seconds) : 0;
  const ss = String(s % 60).padStart(2, "0");
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}:${ss}`;
  return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}:${ss}`;
}

// How much of the track is behind you, 0 to 1, for the hairline along the top of
// the dock. Clamped at both ends, and zero whenever the duration is not yet a
// number, because `width: NaN%` is a declaration the browser drops entirely,
// leaving the previous frame's fill on screen.
export function progress(current: number, duration: number): number {
  if (!usable(duration) || duration === 0 || !usable(current)) return 0;
  return Math.min(1, current / duration);
}

// Where to pick up when the SAME lesson is switched to another narrator
// (2026-11-24). Two voices read the same words at different paces, so "4:10 in"
// is a different sentence in each recording; the same SHARE of the track is
// very nearly the same sentence. Seconds into the new track, or 0 (start over)
// when either duration is not yet a number, which is the honest fallback: a
// wrong guess mid-lesson is worse than the beginning.
export function carryOver(current: number, fromDuration: number, toDuration: number): number {
  if (!usable(toDuration) || toDuration === 0) return 0;
  return progress(current, fromDuration) * toDuration;
}

// What to hand `navigator.mediaSession.setPositionState` (2026-11-27), so the
// phone's lock-screen and notification player draws a real scrubber for the
// lesson. The API THROWS on a NaN or Infinity duration and on a position past
// the end, both of which an audio element reports in passing, so this answers
// `null` ("say nothing yet") rather than letting one of those through.
export function positionState(
  current: number,
  duration: number,
  rate: number,
): { duration: number; position: number; playbackRate: number } | null {
  if (!usable(duration) || duration === 0) return null;
  return {
    duration,
    position: usable(current) ? Math.min(current, duration) : 0,
    playbackRate: Number.isFinite(rate) && rate > 0 ? rate : 1,
  };
}

// **Playback speed** (2026-11-27, variant A of the narration-dock prototype).
// The owner's own list: 0.8× for a slower listen (not 0.75×), and 1.1× and
// 1.33× as the small steps up that a teaching narration mostly wants. The chip
// in the dock steps through these in order and wraps.
export const SPEEDS = [0.8, 1, 1.1, 1.25, 1.33, 1.5, 1.75, 2] as const;

// The speed after `rate`. A stored or foreign value that is not in the list
// (an older build's 0.75, a hand-edited localStorage) steps to the first speed
// above it, so the chip never sticks on an unlisted number.
export function nextSpeed(rate: number): number {
  const i = SPEEDS.indexOf(rate as (typeof SPEEDS)[number]);
  if (i >= 0) return SPEEDS[(i + 1) % SPEEDS.length]!;
  return SPEEDS.find((s) => s > rate) ?? SPEEDS[0];
}

// The chip's text: "1×", "1.25×", "0.8×".
export function speedLabel(rate: number): string {
  return `${rate}×`;
}

// A stored speed, if it is one of ours; anything else is "normal speed".
export function parseSpeed(raw: string | null | undefined): number {
  const n = Number(raw);
  return (SPEEDS as readonly number[]).includes(n) ? n : 1;
}

// ---- Device preferences (2026-11-24 voice, 2026-11-27 speed) -----------------
//
// **Which narrator, at what speed, this device prefers.** Per device, in
// localStorage and not on the server: it is a taste, like the theme was before
// accounts, and a server-side preference would be a schema change for something
// nobody has asked to follow them between devices. Absent voice means "whichever
// the course lists first", which the server decides. The keys are `hindi:*` on
// purpose: the sign-out sweep (accountLocalState.ts) matches that prefix.
const PREF_KEYS = { voice: "hindi:narrationVoice", speed: "hindi:narrationSpeed" } as const;

// `storage` is undefined on a server render or when the browser refuses access;
// a storage that throws on read (switched off) counts the same. Each preference
// falls back on its own: normal speed, and no voice (the course's default).
export function readNarrationPrefs(storage: Storage | undefined): { speed: number; voice: string | undefined } {
  let speed = 1;
  let voice: string | undefined;
  try {
    if (storage) speed = parseSpeed(storage.getItem(PREF_KEYS.speed));
  } catch {
    // Storage switched off: normal speed.
  }
  try {
    if (storage) voice = storage.getItem(PREF_KEYS.voice) ?? undefined;
  } catch {
    // Storage switched off: no preference, the default voice.
  }
  return { speed, voice };
}

// Remember a choice. Without storage it lasts for this visit only, silently.
export function saveNarrationPref(storage: Storage | undefined, kind: "speed" | "voice", value: number | string): void {
  try {
    storage?.setItem(PREF_KEYS[kind], String(value));
  } catch {
    // Storage switched off: the choice lasts for this visit only.
  }
}

// What a learner is shown for each voice. The owner asked for "male or female",
// not Kokoro's names for them (2026-11-25). Kokoro's id says which: its second
// letter is `m` or `f` (am_michael, hf_alpha), so every Edition's cast labels
// itself. Anything else shows its id, which is ugly but not wrong. A cast that
// differs by accent instead (Spanish, 2026-12-01: two male voices) is labelled by
// region, from `NARRATION_VOICE_REGION`.
export function voiceLabel(
  voice: string,
  t: (key: "narrationVoiceMale" | "narrationVoiceFemale" | "narrationVoiceLatinAmerica" | "narrationVoiceSpain") => string,
): string {
  const region = NARRATION_VOICE_REGION[voice];
  if (region) return t(region);
  // A Kokoro id ("am_michael") carries the sex letter; an Edge id is looked up.
  const sex = NARRATION_VOICE_SEX[voice] ?? /^[a-z]([mf])_/.exec(voice)?.[1];
  if (sex === "m") return t("narrationVoiceMale");
  if (sex === "f") return t("narrationVoiceFemale");
  return voice;
}

// Why `play()` rejected, as the message key to show. Only `NotAllowedError` is
// the browser withholding autoplay ("Ready. Press play"). An `AbortError` is a
// newer `play()` or a change of file superseding this one, and anything else is
// the file failing to load, which the element's `error` event has usually
// already reported: answering every rejection with "Ready" overwrote that
// failure line with an invitation to press a button that cannot work.
export function playRefusal(e: unknown): "narrationReady" | "narrationFailed" {
  return e instanceof DOMException && (e.name === "NotAllowedError" || e.name === "AbortError")
    ? "narrationReady"
    : "narrationFailed";
}

// Bank a position in the resume map, ignoring the two that mean "nothing to come
// back to": the very start, and a track played to its end.
export function bankPosition(
  bank: Map<string, number>,
  key: string,
  a: { ended: boolean; currentTime: number },
): void {
  if (a.ended) bank.delete(key);
  // Zero is "never started THIS time", not "start over": a lesson revisited and
  // left again without pressing play keeps the place it was banked at.
  else if (a.currentTime > 0) bank.set(key, a.currentTime);
}
