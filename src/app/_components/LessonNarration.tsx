"use client";

import { useQuery } from "convex-helpers/react/cache";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../../../convex/_generated/api";
import { useEditionLang } from "./editionUrl";
import { Icon } from "./icons";
import type { NarrateState } from "./lessonSrcDoc";
import {
  bankPosition,
  carryOver,
  clock,
  nextSpeed,
  playRefusal,
  positionState,
  progress,
  readNarrationPrefs,
  saveNarrationPref,
  speedLabel,
  voiceLabel,
} from "./narrationDock";
import { useTenant } from "./TenantContext";
import { useHideOnScroll } from "./useHideOnScroll";

// Hearing a lesson, for both readers: `useLessonNarration` owns the sound and
// `NarrationDock` is the bar that controls it. Everything between them (one audio
// element for the life of the pane, resume, a change of narrator mid-sentence, the
// phone's lock-screen player) is private here. The arithmetic and the device's
// preferences are in `narrationDock.ts`, where they are tested.

// **The docked narration player** (course-narration ticket 01, variant B of the
// 2026-09-18 prototype). The circular control inside the lesson starts playback
// and then scrolls away with the heading, which left a nine-minute narration
// with no way to pause and no way to tell where you were. This is the surface
// that persists: play/pause, which lesson is speaking, elapsed over total, and
// a hairline along its top edge for the position.
//
// **It appears only once playback has been asked for**, which is the one change
// from the prototype's variant B. Drawn as always-present it cost 58px on top of
// `AppTabs`'s 76px, about 18% of a phone screen spent on chrome while somebody
// is reading; tying it to playback keeps the reader untouched for every learner
// who never presses play. To make it permanent, drop the `started` guard below.
//
// **Mobile: `fixed`, riding with the nav.** `AppTabs` tucks away on scroll in
// the reader (`useHideOnScroll`), so a bar pinned above it would strand a gap.
// This takes the same signal and slides down into the space the nav vacates,
// the mirror of what the lesson title bar does. Both move by transform now
// (fluid-interface 06): the dock is pinned `bottom-0` and rides up 4.75rem
// while the nav is showing, rather than animating `bottom` itself. `z-20`, under the lesson drawer (z-40) and its
// scrim (z-30): opening the lesson list dims the dock with the rest of the page.
//
// **Desktop: `sticky` inside the lesson column**, because the column is its own
// scroller there. A fixed full-width bar would run under the sidebar and the
// Teacher Q&A aside, and stop reading as part of the lesson.
//
// Scrubber and speed arrived 2026-11-27, when the owner asked for them and
// picked variant A of a prototype (same one-row bar: the hairline becomes
// draggable, a speed chip sits by the cog). ponytail: still no skip buttons in
// the bar; the phone's own media player has them (`useMediaSession`).
export function NarrationDock({
  audio,
  state,
  message,
  title,
  onToggle,
  voice,
  voices,
  onVoice,
  course,
  tabBar = true,
}: {
  // Whether a bottom tab bar shares the foot of the screen on a phone. The Guest
  // reader has none, so there the bar sits on the bottom edge instead of riding
  // 4.75rem above it over nothing.
  tabBar?: boolean;
  audio: HTMLAudioElement | null;
  state: NarrateState;
  // The refusal or fallback line from `useLessonNarration`. It is also posted
  // into the iframe beside the inline play button, but that button may be
  // scrolled far away by the time the answer arrives (fluid-interface 08), so
  // the dock, which is always on screen, says it too.
  message: string;
  title: string;
  onToggle: () => void;
  // The voice picker (course-narration ticket 03, variant A of the 2026-11-25
  // mock, the owner's own idea: a cog that opens a Male / Female popup).
  // `voices` is what THIS lesson is recorded in; with one there is no choice
  // and no cog.
  voice: string | null;
  voices: string[];
  onVoice: (voice: string) => void;
  // The course's title, for the phone's lock-screen player (below). Undefined
  // while `courseHeader` is still loading.
  course: string | undefined;
}) {
  const t = useTranslations("Artifact");
  const navHidden = useHideOnScroll();
  const tenant = useTenant();
  useMediaSession(audio, title, course, tenant?.displayName ?? "My Course");
  const [at, setAt] = useState(0);
  const [total, setTotal] = useState(0);
  const [picking, setPicking] = useState(false);
  const pickerRef = useRef<HTMLDivElement>(null);
  const cogRef = useRef<HTMLButtonElement>(null);
  // A voice was chosen from this bar. Swapping the file empties the element and
  // puts its clock back on 0:00, and on a PAUSED track that made `started`
  // below false: the bar, cog and all, vanished under the finger that had just
  // used it (review, 2026-11-25). Once a voice has been chosen here the bar
  // stays until the lesson changes.
  const [chose, setChose] = useState(false);
  useEffect(() => {
    setChose(false);
    setPicking(false);
  }, [title]);

  // **Playback speed**, per device like the voice (2026-11-27). Set on BOTH
  // rates: `playbackRate` alone is reset to `defaultPlaybackRate` every time the
  // element loads a new file (next lesson, change of narrator), which would drop
  // the listener back to 1× mid-course.
  const [rate, setRateState] = useState(() => readNarrationPrefs(deviceStorage()).speed);
  const setRate = useCallback((next: number) => {
    setRateState(next);
    saveNarrationPref(deviceStorage(), "speed", next);
  }, []);
  useEffect(() => {
    if (!audio) return;
    audio.defaultPlaybackRate = rate;
    audio.playbackRate = rate;
  }, [audio, rate]);

  // Open only: a press anywhere else, or Escape, closes the popup. The lesson
  // itself is an iframe, whose presses and keys never reach this document, so
  // the window losing focus to it (`blur`) closes the popup as well.
  useEffect(() => {
    if (!picking) return;
    const close = () => setPicking(false);
    const away = (e: PointerEvent) => {
      if (!pickerRef.current?.contains(e.target as Node)) close();
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      close();
      cogRef.current?.focus();
    };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    window.addEventListener("blur", close);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", esc);
      window.removeEventListener("blur", close);
    };
  }, [picking]);

  // The clock lives HERE rather than in `useLessonNarration`, so `timeupdate`
  // (roughly four times a second) re-renders this bar alone instead of the whole
  // lesson pane around it.
  useEffect(() => {
    if (!audio) return;
    const sync = () => {
      setAt(audio.currentTime);
      setTotal(audio.duration);
    };
    sync();
    const events = ["timeupdate", "loadedmetadata", "durationchange", "seeked", "emptied"] as const;
    for (const e of events) audio.addEventListener(e, sync);
    return () => {
      for (const e of events) audio.removeEventListener(e, sync);
    };
  }, [audio]);

  // Rendering, playing, or paused partway through: all three are "in progress"
  // and want the bar. A lesson nobody has pressed play on does not.
  const started = state !== "idle" || at > 0 || chose;
  if (!started) return null;

  const playing = state === "playing";
  return (
    <>
      {/* Keeps the last line of the lesson (and the inline Q&A below it) clear of
          the fixed bar, the same spacer trick `AppTabs` uses. Mobile only: on
          desktop the bar is in the flow of the column it sticks to. */}
      <div aria-hidden className="h-14 md:hidden" />
      <div
        // `motion-reduce:transition-none` (fluid-interface 05): the dock never
        // hides, it only rides above or below the tab bar's 4.75rem, so reduced
        // motion gets a jump rather than a cross-fade that would blink it away.
        className={`chrome chrome--card chrome--solid fixed inset-x-0 bottom-0 z-20 shadow-lg transition-transform duration-300 motion-reduce:transition-none md:sticky md:z-auto md:mt-2 md:translate-y-0 md:rounded-t-xl md:border-x md:border-line ${
          navHidden || !tabBar ? "translate-y-0" : "-translate-y-[4.75rem]"
        }`}
      >
        {/* The played hairline fills by `scaleX`, not `width` (fluid-interface 05):
            a compositor-only property, and `motion-reduce:transition-none` makes it
            step instead of glide. `progress()` is already 0 to 1.

            **It is also the scrubber** (2026-11-27, variant A of the dock
            prototype, the owner's pick). A transparent range input lies over the
            hairline with a 24px-tall hit area, so a thumb can grab a 3px line; the
            dot under the finger shows only while it is touched, hovered or
            focused, so at rest the bar looks exactly as it did. */}
        <div className="group relative h-[3px] w-full bg-line">
          <div
            className="h-full w-full origin-left bg-accent transition-transform duration-300 motion-reduce:transition-none rtl:origin-right"
            style={{ transform: `scaleX(${progress(at, total)})` }}
          />
          <div
            aria-hidden
            className="pointer-events-none absolute top-1/2 h-3.5 w-3.5 -translate-y-1/2 rounded-full border-2 border-card bg-accent opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 group-active:opacity-100 ltr:-translate-x-1/2 rtl:translate-x-1/2"
            style={{ insetInlineStart: `${progress(at, total) * 100}%` }}
          />
          <input
            type="range"
            min={0}
            max={Number.isFinite(total) && total > 0 ? total : 0}
            step="any"
            value={Number.isFinite(at) ? at : 0}
            disabled={!(Number.isFinite(total) && total > 0)}
            aria-label={t("narrationSeek")}
            aria-valuetext={`${clock(at)} / ${clock(total)}`}
            onChange={(e) => {
              if (!audio) return;
              const to = Number(e.target.value);
              audio.currentTime = to;
              setAt(to);
            }}
            className="absolute inset-x-0 -top-2.5 h-6 w-full cursor-pointer opacity-0 disabled:cursor-default"
          />
        </div>
        <div className="flex items-center gap-3 px-3 py-2">
          <button
            type="button"
            onClick={onToggle}
            disabled={state === "loading"}
            aria-label={playing ? t("narrationPause") : t("narrationResume")}
            // `no-press`: this scales itself (fluid-interface 02), so the base press
            // rule in globals.css must not compound a second transform onto it.
            className="no-press flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-gold bg-paper text-accent transition duration-100 hover:bg-hi active:bg-hi motion-safe:hover:scale-105 motion-safe:active:scale-95 disabled:cursor-default disabled:opacity-60"
          >
            <Icon name={playing ? "pause" : "play"} className="h-4 w-4" />
          </button>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">{title}</p>
            <p className="text-xs tabular-nums text-soft">
              {state === "loading"
                ? t("narrationRendering")
                : `${clock(at)} / ${clock(total)}${rate === 1 ? "" : `  ·  ${speedLabel(rate)}`}`}
            </p>
            {message && !playing && <p className="text-xs text-danger">{message}</p>}
          </div>
          {/* Playback speed (variant A): one chip, each press steps to the next
              speed in `SPEEDS` and wraps. Remembered on this device. */}
          <button
            type="button"
            onClick={() => setRate(nextSpeed(rate))}
            aria-label={`${t("narrationSpeed")}: ${speedLabel(rate)}`}
            className="h-8 min-w-[3.25rem] shrink-0 rounded-full border border-line bg-paper px-2.5 text-[13px] font-semibold tabular-nums text-accent transition-colors hover:bg-hi"
          >
            {speedLabel(rate)}
          </button>
          {voices.length > 1 && (
            <div
              ref={pickerRef}
              className="relative shrink-0"
              // Tabbing out of the popup closes it rather than leaving it open
              // behind the focus. Only when focus LANDS somewhere else: Safari
              // blurs to nothing on a press of a button, and closing on that
              // would unmount the option before its click arrived.
              onBlur={(e) => {
                if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setPicking(false);
              }}
            >
              <button
                ref={cogRef}
                type="button"
                onClick={() => setPicking((open) => !open)}
                aria-label={t("narrationVoice")}
                aria-expanded={picking}
                className={`flex h-10 w-10 items-center justify-center rounded-full transition-colors hover:bg-hi hover:text-accent ${
                  picking ? "bg-hi text-accent" : "text-soft"
                }`}
              >
                <Icon name="voices" className="h-5 w-5" />
              </button>
              {picking && (
                // Opens upward: the dock sits at the foot of the screen. `end-0`
                // so it hangs off the cog's own edge in a right-to-left Edition.
                // A labelled group of two toggle buttons, not a `menu`: that
                // role promises arrow-key navigation this does not have.
                <div
                  role="group"
                  aria-label={t("narrationVoice")}
                  className="absolute bottom-full end-0 mb-2 w-48 rounded-xl border border-line bg-card p-2 shadow-lg"
                >
                  <p aria-hidden className="px-2 pb-1 pt-1 text-[11px] font-semibold uppercase tracking-wider text-soft">
                    {t("narrationVoice")}
                  </p>
                  {voices.map((v) => (
                    <button
                      key={v}
                      type="button"
                      aria-pressed={v === voice}
                      onClick={() => {
                        setPicking(false);
                        // The button under the focus is about to unmount.
                        cogRef.current?.focus();
                        if (v === voice) return;
                        setChose(true);
                        onVoice(v);
                      }}
                      className={`flex min-h-11 w-full items-center gap-2 rounded-lg px-2 text-start text-sm hover:bg-paper ${
                        v === voice ? "font-semibold" : ""
                      }`}
                    >
                      <span className="flex-1">{voiceLabel(v, t)}</span>
                      {v === voice && <Icon name="check" className="h-4 w-4 text-accent" />}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </>
  );
}

// **The phone's own media player** (2026-11-27). With no Media Session set, an
// installed PWA's narration showed up on the Android lock screen and in the
// notification shade as just the site's name and favicon, with a bare play
// button. This tells the OS what is playing (lesson, course, school, the App
// Icon as artwork) and wires its buttons to the same `<audio>` element the dock
// drives: play, pause, skip back and forward, and drag-to-seek on the scrubber.
//
// Lives in the dock, beside the clock it mirrors. The OS only shows the player
// once the element actually plays, so a reader nobody pressed play on sees
// nothing. Unmounting (reader left, narration gone) hands the session back, so
// the notification does not linger on a dead track.
const SKIP_SECONDS = 10;

function useMediaSession(audio: HTMLAudioElement | null, title: string, course: string | undefined, brand: string) {
  useEffect(() => {
    if (!audio || typeof navigator === "undefined" || !("mediaSession" in navigator)) return;
    const ms = navigator.mediaSession;
    ms.metadata = new MediaMetadata({
      title,
      artist: course ?? brand,
      album: brand,
      artwork: [
        { src: "/app-icon?size=192", sizes: "192x192", type: "image/png" },
        { src: "/app-icon?size=512", sizes: "512x512", type: "image/png" },
      ],
    });
  }, [audio, title, course, brand]);

  useEffect(() => {
    if (!audio || typeof navigator === "undefined" || !("mediaSession" in navigator)) return;
    const ms = navigator.mediaSession;
    const seek = (to: number) => {
      const end = Number.isFinite(audio.duration) ? audio.duration : to;
      audio.currentTime = Math.max(0, Math.min(end, to));
    };
    const handlers: [MediaSessionAction, MediaSessionActionHandler][] = [
      ["play", () => void audio.play().catch(() => {})],
      ["pause", () => audio.pause()],
      ["stop", () => audio.pause()],
      ["seekbackward", (d) => seek(audio.currentTime - (d.seekOffset ?? SKIP_SECONDS))],
      ["seekforward", (d) => seek(audio.currentTime + (d.seekOffset ?? SKIP_SECONDS))],
      ["seekto", (d) => d.seekTime !== undefined && seek(d.seekTime)],
    ];
    // An action the browser does not know throws rather than being ignored.
    const set = (action: MediaSessionAction, fn: MediaSessionActionHandler | null) => {
      try {
        ms.setActionHandler(action, fn);
      } catch {
        // Unsupported here: that button simply does not appear.
      }
    };
    for (const [action, fn] of handlers) set(action, fn);

    // The scrubber's position. The OS extrapolates from position + rate between
    // updates, so this only needs the moments the clock jumps or changes speed,
    // not every `timeupdate`.
    const sync = () => {
      ms.playbackState = audio.paused ? "paused" : "playing";
      const ps = positionState(audio.currentTime, audio.duration, audio.playbackRate);
      if (!ps) return;
      try {
        ms.setPositionState(ps);
      } catch {
        // Older engines without position support: no scrubber, nothing else lost.
      }
    };
    sync();
    const events = ["play", "pause", "ended", "seeked", "loadedmetadata", "durationchange", "ratechange"] as const;
    for (const e of events) audio.addEventListener(e, sync);
    return () => {
      for (const e of events) audio.removeEventListener(e, sync);
      for (const [action] of handlers) set(action, null);
      ms.metadata = null;
      ms.playbackState = "none";
    };
  }, [audio]);
}

// **Resume, for the length of one visit** (ticket 01, 2026-09-18). Where each
// lesson's narration was left, keyed by topic + lesson + Edition.
//
// A module-level Map, deliberately, and NOT `myProgress`: position-in-audio is
// not Progress (a learner who paused at 2:14 has not completed anything), and
// writing it to the server would put a mutation behind every pause. It dies on
// reload, which is the right size for the thing it fixes: opening the lesson
// list mid-narration and coming back should not restart nine minutes of audio.
// Cross-device resume is a server decision nobody has asked for yet.
const resumeAt = new Map<string, number>();

// Bank a position (see bankPosition: the start and the end bank nothing).
function remember(key: string, a: HTMLAudioElement) {
  bankPosition(resumeAt, key, a);
}

// The browser's localStorage, or undefined on a server render or when the
// browser refuses access. The narration preferences (narrationDock.ts) read and
// write through it and fall back to their defaults without it.
function deviceStorage(): Storage | undefined {
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
}

// **The AI narration control (pilot, 2026-09-14).** Everything behind the play
// button that now lives INSIDE the lesson, under its heading (see NARRATE_BRIDGE
// in `lessonSrcDoc.ts` for the control itself).
//
// The split is deliberate. The button has to be in the iframe, because only a
// script inside the sandboxed document can place it beside the authored subtitle.
// The AUDIO has to be out here, because the frame is rebuilt whenever the
// document changes and an `<audio>` inside it would stop mid-sentence every time
// the reader flipped the theme. So the frame owns the pixels and this owns the
// sound, joined by two postMessages.
//
// Whether the control exists at all is `lessonAudio.status`, the server's
// verdict: this caller may read the lesson AND a recording of it exists.
// `undefined` here means the document is built with no trace of the feature,
// which is what a lesson nobody has recorded gets.
//
// Nothing here can commission audio (2026-11-24). Recordings are rendered on the
// operator's machine and uploaded (`scripts/narrate.ts`); the ElevenLabs pilot's
// "this press spends money" branch and its `speak` action are gone.
//
// `guest` is the Guest reader's source (`guestArgs(src)`): given, the same hook
// asks `public.publicNarration` instead, and `topicSlug` is only the key the
// resume position is banked under.
export function useLessonNarration(
  topicSlug: string,
  lessonKey: string,
  guest?: { token?: string; slug?: string; lang?: string },
):
  | {
      state: NarrateState;
      message: string;
      onToggle: () => void;
      audio: HTMLAudioElement | null;
      // The narrator playing and the ones this lesson is recorded in, for the
      // voice picker. `voices` has one entry on a lesson recorded in one voice.
      voice: string | null;
      voices: string[];
      onVoice: (voice: string) => void;
    }
  | undefined {
  const t = useTranslations("Artifact");
  const lang = useEditionLang();
  const [wanted, setWanted] = useState(() => readNarrationPrefs(deviceStorage()).voice);
  const mine = useQuery(
    api.lessonAudio.status,
    guest ? "skip" : { topicSlug, key: lessonKey, lang: lang ?? undefined, voice: wanted },
  );
  const theirs = useQuery(api.public.publicNarration, guest ? { ...guest, key: lessonKey, voice: wanted } : "skip");
  const live = guest ? theirs : mine;
  const audioRef = useRef<HTMLAudioElement | null>(null);
  // The same element as `audioRef`, held in state as well so the dock re-renders
  // once it exists. The ref is what the callbacks below read (they must not
  // re-create when the element arrives); this is what the dock subscribes to.
  const [audio, setAudio] = useState<HTMLAudioElement | null>(null);
  const [state, setState] = useState<NarrateState>("idle");
  const [message, setMessage] = useState("");
  // Where this lesson's narration was left, for the resume rule below.
  const resumeKey = `${topicSlug}:${lessonKey}:${lang ?? "en"}`;
  const resumeKeyRef = useRef(resumeKey);
  resumeKeyRef.current = resumeKey;
  // **Hold the last answer for this lesson while a new one is in flight.**
  // Changing the voice changes the query's arguments, and `useQuery` answers
  // `undefined` until the new subscription lands. Read literally, that is "no
  // narration here", which would unmount the control and the dock for a beat,
  // mid-sentence, every time somebody switched narrator.
  const held = useRef<{ key: string; status: NonNullable<typeof live> } | null>(null);
  if (live !== undefined) held.current = { key: resumeKey, status: live };
  const status = live ?? (held.current?.key === resumeKey ? held.current.status : undefined);
  // Whether the reader has asked to hear it, so a recording that arrives (a
  // change of voice, mid-sentence) can start itself instead of making them
  // press a second time.
  const wantPlay = useRef(false);
  const url = status?.url ?? null;

  // One `Audio` for the life of the pane. Built imperatively rather than rendered,
  // because nothing about it is visible: the only UI is in the iframe.
  useEffect(() => {
    const a = new Audio();
    a.preload = "none";
    const playing = () => setState("playing");
    const stopped = () => setState("idle");
    // A recording that will not load (the file is gone, the network is): say so
    // rather than leave a control that silently does nothing.
    const failed = () => {
      setState("idle");
      setMessage(t("narrationFailed"));
    };
    a.addEventListener("play", playing);
    a.addEventListener("pause", stopped);
    a.addEventListener("ended", stopped);
    a.addEventListener("error", failed);
    audioRef.current = a;
    setAudio(a);
    return () => {
      // Leaving the reader entirely: bank the position first, so coming back to
      // this lesson in the same visit resumes rather than restarts.
      remember(resumeKeyRef.current, a);
      a.pause();
      a.removeEventListener("play", playing);
      a.removeEventListener("pause", stopped);
      a.removeEventListener("ended", stopped);
      a.removeEventListener("error", failed);
      audioRef.current = null;
      setAudio(null);
    };
    // `t` is stable for the life of the pane; re-running this would rebuild the
    // element and stop the audio.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // A lesson switch keeps the same pane, so stop the previous lesson's audio and
  // reset by hand rather than relying on a remount that does not happen. The
  // position goes into `resumeAt` on the way out, keyed by the lesson being
  // LEFT, which is why the previous key is carried in a ref: by the time this
  // runs, `resumeKey` is already the lesson being arrived at.
  const leavingRef = useRef(resumeKey);
  useEffect(() => {
    const leaving = leavingRef.current;
    leavingRef.current = resumeKey;
    if (audioRef.current && leaving !== resumeKey) remember(leaving, audioRef.current);
    audioRef.current?.pause();
    setState("idle");
    setMessage("");
    wantPlay.current = false;
  }, [resumeKey]);

  // Which lesson the element's current `src` belongs to, so the effect below can
  // tell "another narrator for the lesson already playing" from "another lesson".
  const loadedFor = useRef<string | null>(null);

  // Point the element at whatever the live query says to play.
  useEffect(() => {
    const a = audioRef.current;
    if (!a || !url) return;
    if (a.src !== url) {
      // **A change of narrator, mid-lesson.** Same lesson, different file: carry
      // on from the same place in the TEXT, and keep playing if it was playing.
      // Two voices read at different paces, so the place is carried as a share
      // of the track rather than as seconds (`carryOver`).
      const swap = loadedFor.current === resumeKey && a.src !== "";
      const from = swap ? { at: a.currentTime, of: a.duration } : null;
      if (swap && !a.paused) wantPlay.current = true;
      // Otherwise: resume where this lesson was left earlier in the visit.
      const banked = swap ? undefined : resumeAt.get(resumeKey);
      a.src = url;
      loadedFor.current = resumeKey;
      // `currentTime` is ignored until the element knows how long the track is,
      // so it waits for the metadata rather than being set alongside the `src`.
      if (from || banked) {
        a.addEventListener(
          "loadedmetadata",
          () => {
            // The listener waits for metadata, which with `preload = "none"`
            // may not come until play is pressed, by when the element can be
            // on another lesson's file. A seek meant for this one must not
            // land on that one.
            if (a.src !== url) return;
            const at = from ? carryOver(from.at, from.of, a.duration) : (banked ?? 0);
            if (at > 0) a.currentTime = at;
          },
          { once: true },
        );
        // A paused swap still has to show where it is, and `preload = "none"`
        // would leave the clock on 0:00 until the next press of play. `load()`
        // alone does not override that hint, so ask for the metadata outright.
        if (from) {
          a.preload = "metadata";
          a.load();
        }
      }
    }
    if (!wantPlay.current) return;
    wantPlay.current = false;
    a.play().catch((e: unknown) => {
      setState("idle");
      setMessage(t(playRefusal(e)));
    });
  }, [url, resumeKey, t]);

  // **The server's answer can turn into "nothing to play" while it is playing**:
  // the owner saves an edit to the lesson, so the recording no longer reads what
  // the page says. The control and the dock unmount on that answer, and without
  // this the audio would carry on with nothing left on screen to stop it.
  // `live`, not `status`: a change of narrator makes `live` undefined for a
  // beat, which is not an answer and must not pause anything.
  const gone = live !== undefined && !live.eligible;
  useEffect(() => {
    if (!gone) return;
    audioRef.current?.pause();
    wantPlay.current = false;
  }, [gone]);

  const onToggle = useCallback(() => {
    const a = audioRef.current;
    // No `url` cannot happen while the control is on screen: the server only
    // reports a lesson as eligible when there is a recording to play.
    if (!a || !url) return;
    setMessage("");
    if (!a.paused) {
      a.pause();
      return;
    }
    a.play().catch((e: unknown) => setMessage(t(playRefusal(e))));
  }, [url, t]);

  const onVoice = useCallback((voice: string) => {
    setWanted(voice);
    saveNarrationPref(deviceStorage(), "voice", voice);
  }, []);

  if (!status?.eligible) return undefined;
  return { state, message, onToggle, audio, voice: status.voice, voices: status.voices, onVoice };
}
