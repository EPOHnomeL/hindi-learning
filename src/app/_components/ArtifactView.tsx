"use client";

import { useAction, useMutation } from "convex/react";
import { useQuery } from "convex-helpers/react/cache";
import { refusalMessage, useMutationRun } from "./mutationRun";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import posthog from "posthog-js";
import { api } from "../../../convex/_generated/api";
import { NARRATION_VOICE_REGION } from "../../../convex/narrationVoices";
import { isPostHogInitialized } from "../PostHogClient";
import type { Id } from "../../../convex/_generated/dataModel";
import { LockedPane, Paygate } from "./Paygate";
import { checkoutLink, publicCourseUrl, useEditionLang, withLang } from "./editionUrl";
import { buildEditDoc, buildSrcDoc, lessonMessage, narrateMessage, replaceBodyInner, replaceTitleDisplay, scrollToCardMessage, themeMessage, type NarrateState, type Theme } from "./lessonSrcDoc";
import { Icon } from "./icons";
import { LessonFootCard } from "./LessonFoot";
import { FullCourseCard, FullCourseHint } from "./CourseInvite";
import { GuestCarryLanding } from "./GuestCarryLanding";
import { Markdown } from "./MarkdownView";
import { carryOver, clock, nextSpeed, parseSpeed, positionState, progress, speedLabel } from "./narrationDock";
import { MarkdownResourceDialog } from "./ResourceItem";
import { applyProgress, cardIdFromHash, composeCardShare, editionToEdit, resolveArtifactClick, resourceTarget } from "./readerDerive";
import { Dialog, Modal, ReaderSkeleton, useExit } from "./ui";
import { useTheme } from "./ThemeContext";
import { useTenant } from "./TenantContext";
import { useHideOnScroll } from "./useHideOnScroll";

// Mirror of the server's stale threshold (convex/routine.ts STALE_MS): a run
// stuck "generating" past this is treated as crashed and offered for retry.
const STALE_MS = 10 * 60 * 1000;

// Lesson titles are stored as "Title <em dash> subtitle"; chrome shows the head,
// mirroring CourseShell's sidebar rows.
const TITLE_SEP = String.fromCharCode(8212);
function headTitle(title: string): string {
  return title.split(TITLE_SEP)[0]!.trim();
}

// Mirror of routine.ts DAY_MS: the on-demand cap is one manual fire per user per
// day. This mirror is per-Topic (the viewed course's own fire), a proactive hint
// for the common single-course case; the authoritative per-user cap (across all a
// learner's courses) is enforced server-side and reflected reactively via the
// fire result below. The Admin is exempt (mirrors the server-side bypass) —
// otherwise the button stays hidden behind "Generated today" even though a manual
// fire would be accepted.
const MANUAL_COOLDOWN_MS = 24 * 60 * 60 * 1000;

export function ArtifactView({
  kind,
  artifactKey,
  topicSlug,
  isFrontier,
  readOnly,
  canEdit,
  courseCompleted = false,
  nextLessonKey,
  dir,
  contentLang,
}: {
  kind: "lesson" | "reference";
  artifactKey: string;
  topicSlug: string;
  isFrontier: boolean;
  // True for a shared Viewer: hide the owner-only controls (quiz-response
  // recording, asking Questions, next-lesson authoring). Progress is NOT gated by
  // this — a Viewer tracks their own (see setProgress). Reads stay live.
  readOnly: boolean;
  // Server-computed per-Edition edit capability (ADR 0020): owner, or an Editor
  // of the served language. Gates ONLY the hover-pencil — an Editor is otherwise
  // a Viewer (readOnly stays true for them), so no other control is affected.
  canEdit: boolean;
  // True once the Topic is `completed` (ADR 0015): authoring has stopped, so the
  // reader never offers "Generate next lesson" even on the completed Frontier.
  courseCompleted?: boolean;
  // The next lesson's key in seq order (null on the last lesson). A read-only
  // Viewer gets a "Next lesson →" link in place of the owner's controls.
  nextLessonKey?: string | null;
  // The served Edition's direction + language (course-translation), baked onto
  // the artifact iframe so a translated Edition renders RTL/localised.
  dir?: "ltr" | "rtl";
  contentLang?: string;
}) {
  if (kind === "reference")
    return <ReferenceView refKey={artifactKey} topicSlug={topicSlug} canEdit={canEdit} dir={dir} contentLang={contentLang} />;
  return (
    <LessonView
      lessonKey={artifactKey}
      topicSlug={topicSlug}
      isFrontier={isFrontier}
      readOnly={readOnly}
      canEdit={canEdit}
      courseCompleted={courseCompleted}
      nextLessonKey={nextLessonKey ?? null}
      dir={dir}
      contentLang={contentLang}
    />
  );
}

// Fills its flex parent; min height keeps it usable when the column is short
// (e.g. stacked on mobile). `theme`, when given, app-themes the artifact: the
// initial theme is baked into srcDoc and later changes are pushed live via
// postMessage so a toggle re-skins without reloading (ADR 0011). `themeCss`
// injects the dark palette too — set for references, which don't ship their own.
// Resolve a read seam's content body to the HTML string to render. An inline
// `html` body (transition rows) is returned as-is; a `contentUrl` (content blob,
// .scratch/html-blob-storage) is fetched — `fetch` honours the HTTP cache, so a
// re-open/refresh of an already-read body is served from disk with no network.
// Returns `undefined` while the query is loading OR a blob fetch is in flight
// (caller shows a loading state), `null` when the query found nothing or the
// fetch failed, and the HTML string once ready.
// **Bodies already fetched this session, keyed by their `/content` URL**
// (perceived-performance ticket 05).
//
// The HTTP cache alone was not enough. A blob is served `immutable` with a
// one-year max-age (`convex/http.ts`), so the bytes came off disk with no
// network, but the fetched value lived in component-local `useState`, which dies
// with the unmount. So going BACK to a lesson read a minute ago re-entered the
// `undefined` branch and painted the reader skeleton again for content the device
// already held. The cache is read synchronously during render below, which is
// what removes the skeleton entirely rather than merely shortening it.
//
// No invalidation rule, and none is needed: a body is addressed by its
// `storageId` and a superseding body gets a new id, hence a new URL. The key IS
// the version.
//
// **This is not offline reading.** It persists nothing and dies with the tab, so
// the revocation question that `technical-foundation/05` turns on (a copy on a
// device an Entitlement revocation cannot reach) does not arise here.
const bodyCache = new Map<string, string>();
// One concurrent fetch per URL, so the reader and a prefetch racing for the same
// body do not open two requests for it.
const bodyInFlight = new Map<string, Promise<string | null>>();
// A ceiling, because a long session across a large course would otherwise hold
// every lesson it touched. Lesson bodies run tens of KB, so 24 is a couple of MB
// at worst, and back-navigation depth in a reader is realistically far shorter
// than that. `Map` iterates in insertion order, so the oldest entry evicts.
const BODY_CACHE_MAX = 24;

function loadContent(url: string): Promise<string | null> {
  const hit = bodyCache.get(url);
  if (hit !== undefined) return Promise.resolve(hit);
  const existing = bodyInFlight.get(url);
  if (existing) return existing;
  const load = fetch(url)
    .then((r) => (r.ok ? r.text() : Promise.reject(new Error(String(r.status)))))
    .then((html) => {
      bodyCache.set(url, html);
      if (bodyCache.size > BODY_CACHE_MAX) {
        const oldest = bodyCache.keys().next().value;
        if (oldest !== undefined) bodyCache.delete(oldest);
      }
      return html;
    })
    // A failed fetch is NOT cached: the next attempt should be a real attempt,
    // since the usual cause is a dropped connection rather than a bad URL.
    .catch(() => null)
    .finally(() => bodyInFlight.delete(url));
  bodyInFlight.set(url, load);
  return load;
}

// Pull a body into the cache before anything asks to render it. Fire-and-forget
// by design: a failed warm costs nothing, because the reader will fetch it for
// real when it gets there. A falsy `url` is a deliberate no-op, which is what a
// locked Lesson resolves to (the server returns `html: ""` and no `contentUrl`
// past the free Preview), so a `preview` caller cannot prefetch paid content
// even by accident.
export function warmContent(url: string | null | undefined): void {
  if (url) void loadContent(url);
}

export function useContentHtml(
  body: { html?: string; contentUrl?: string } | null | undefined,
): string | null | undefined {
  const url = body?.contentUrl;
  // Key the fetched value to the URL it belongs to. On navigation `url` changes
  // and this render happens BEFORE the effect re-runs, so a bare `fetched` would
  // briefly return the previous item's body. Gating on `fetched.url === url`
  // makes a mismatch read as "loading" until the new fetch lands.
  const [fetched, setFetched] = useState<{ url: string; html: string | null }>();
  useEffect(() => {
    if (!url) return;
    let live = true;
    void loadContent(url).then((html) => {
      if (live) setFetched({ url, html });
    });
    return () => {
      live = false;
    };
  }, [url]);
  if (body == null) return body; // undefined: query loading · null: not found
  if (url) {
    // The cache read happens HERE, during render, and that placement is the
    // ticket. Waiting for the effect to run and set state would still cost one
    // render in the `undefined` branch, which is one frame of skeleton over
    // content the device already has. Reading it synchronously means a revisited
    // or pre-warmed lesson never shows a placeholder at all.
    const cached = bodyCache.get(url);
    if (cached !== undefined) return cached;
    return fetched?.url === url ? fetched.html : undefined; // undefined: fetching/stale · string: ready · null: error
  }
  return body.html ?? ""; // translation still stored inline
}

// The Topic's Resources, in the shape both reader shells already hold (authed
// `listResources`, Guest `publicEdition`). Threaded in so a Resource link inside a
// lesson resolves to a fresh signed `url` at click time (rich-media/11).
export type ResourceLink = { id: string; filename: string; kind: "file" | "url"; url: string | null };

export function Frame({
  html,
  withBridge,
  theme,
  themeCss,
  dir,
  lang,
  resources,
  reference,
  cardTarget,
  share,
  teacherQa,
  narrate,
  onResponse,
}: {
  html: string;
  withBridge: boolean;
  theme?: Theme;
  themeCss?: boolean;
  // The served Edition's text direction + language, baked onto <html> so a
  // translated lesson renders RTL/localised (course-translation).
  dir?: "ltr" | "rtl";
  lang?: string;
  // The reader's in-bundle Resource list, so a `/courses/<slug>/resources/<id>`
  // link opens the Resource with sidebar parity (rich-media/11). Absent → Resource
  // links are inert (graceful no-op), which is also what a withheld id resolves to.
  resources?: ResourceLink[];
  // References only (reference-cards/02): add the reference bridge so a lesson can
  // deep-link to a single glossary card, and drive the scroll from the parent.
  reference?: boolean;
  // The target card id (the `#<cardId>` fragment) to scroll to + flash, or null.
  // Threaded from the reader's URL hash; changes (same-reference re-navigation) are
  // pushed to the already-loaded iframe without a reload.
  cardTarget?: string | null;
  // References only (reference-cards/03): the course's title + public `/share/<token>`
  // URL. When set, each card gets a share button that copies a branded snippet +
  // opens the native share sheet. Null/absent → no share buttons (private course).
  share?: { courseTitle: string; url: string } | null;
  // The Topic's Teacher Q&A setting (teacher-qa/01), off the course bundle the
  // caller already holds. `false` hides the lesson's green ask block; `true` and
  // absence build the document exactly as authored.
  teacherQa?: boolean;
  // The in-lesson narration control (AI voice pilot). Absent means the document
  // is built without the control at all, which is what a reader outside the pilot
  // gets. Present means: inject it, paint it in `state`, and call `onToggle` when
  // it is pressed. The audio itself stays in the PARENT (see `LessonView`) so a
  // theme flip, which re-skins the frame, never interrupts playback.
  narrate?: { state: NarrateState; message: string; onToggle: () => void };
  // A quiz answered inside the frame (ticket 27). The listener lives HERE, in the
  // component that owns the iframe, because only this component can say which
  // frame a message must have come from. It used to sit in `LessonView`, which
  // renders this one and has no ref to the frame at all, so it could not check
  // `e.source` even in principle: any frame on the page could record a quiz
  // answer against the reader's Progress. Absent means nothing is recorded, which
  // is the Guest reader and a read-only Viewer.
  onResponse?: (r: { quizId: string; answer: string; correct: boolean }) => void;
}) {
  const t = useTranslations("Artifact");
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const router = useRouter();
  // Card share is offered only when there's a public course link (reference-cards/03).
  // A boolean (not the object) drives srcDoc so the share contents changing never
  // reloads the iframe — the compose reads the live object via a ref below.
  const shareable = !!share;
  // An uploaded Markdown Resource clicked from a lesson opens in the same in-app
  // dialog the sidebar uses (resourceOpenMode → "dialog").
  const [mdResource, setMdResource] = useState<{ title: string; url: string } | null>(null);
  // Read theme via a ref so changing it does NOT rebuild srcDoc (which would
  // reload the iframe, losing scroll + answered-quiz state). The bake only needs
  // the value at build time; the effect below handles live changes.
  const themeRef = useRef(theme);
  themeRef.current = theme;
  // The tenant palette (issue 13) is baked into srcDoc, unlike the light/dark theme
  // (pushed live via postMessage). It's flash-tolerant per decision 03 #6: the
  // iframe only renders once `html` has loaded, by which point this client query has
  // resolved too — and a tenant's palette never changes mid-session. `null`/default
  // site → undefined → no override. Convex returns a stable ref so the memo is quiet.
  const tenant = useTenant();
  const tenantPalette = tenant?.theme;
  // The tenant's brand name for the share snippet's CTA (reference-cards/03), read
  // live via a ref so the once-bound share listener never needs re-binding.
  const brandRef = useRef("My Course");
  brandRef.current = tenant?.displayName ?? "My Course";
  const shareRef = useRef(share);
  shareRef.current = share;
  const [copied, setCopied] = useState(false);
  // The "Copied" toast stays mounted through its sink-out (fluid-interface 04).
  const copiedExit = useExit(copied);
  const srcDoc = useMemo(
    () =>
      buildSrcDoc(html, { quiz: withBridge, theme: themeRef.current, themeCss, dir, lang, tenantPalette, reference, refShare: shareable, teacherQa, narrate: !!narrate }),
    // `!!narrate`, not `narrate`: the object identity changes on every state
    // change, and depending on it would rebuild srcDoc (reloading the iframe,
    // losing scroll and answered quizzes) every time the button changed colour.
    // Only whether the control EXISTS belongs in the document.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [html, withBridge, themeCss, dir, lang, tenantPalette, reference, shareable, teacherQa, !!narrate],
  );

  // Deep-link to a glossary card (reference-cards/02). Read the target via a ref so
  // the iframe onLoad handler always posts the latest without re-binding.
  const cardTargetRef = useRef(cardTarget);
  cardTargetRef.current = cardTarget;
  const postScroll = (id: string | null | undefined) => {
    if (!reference || !id) return;
    iframeRef.current?.contentWindow?.postMessage(scrollToCardMessage(id), "*");
  };
  // Same-reference re-navigation (a new `#<cardId>` with the doc already loaded):
  // post without rebuilding srcDoc, so the iframe never reloads just to move scroll.
  // The fresh-load case (cross-artifact navigation) is handled by the iframe onLoad
  // below — posting here on srcDoc change would race the reload (bridge not ready).
  useEffect(() => {
    postScroll(cardTarget);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cardTarget]);

  // Share a glossary card (reference-cards/03). The sandboxed iframe posts the
  // card's term + definition; here (the parent) we compose the branded snippet and
  // either open the native share sheet (mobile → straight to a status) or copy it to
  // the clipboard with a brief "Copied" confirmation. Bound once; the live course
  // link + brand are read via refs. Only messages from THIS iframe count.
  useEffect(() => {
    function onShare(e: MessageEvent) {
      const m = lessonMessage(e, iframeRef.current?.contentWindow);
      if (m?.type !== "shareCard") return;
      const s = shareRef.current;
      if (!s) return; // no public link → nothing to share (also: no buttons injected)
      const term = m.term;
      const snippet = composeCardShare({
        term,
        definition: m.definition,
        courseTitle: s.courseTitle,
        brand: brandRef.current,
        url: s.url,
      });
      void (async () => {
        if (typeof navigator !== "undefined" && navigator.share) {
          try {
            await navigator.share({ title: term, text: snippet, url: s.url });
            return; // shared (or the sheet handled it) — no toast
          } catch (err) {
            // User dismissed the sheet on purpose — don't silently copy behind them.
            if (err instanceof Error && err.name === "AbortError") return;
            /* genuinely unsupported/failed payload — fall through to clipboard */
          }
        }
        try {
          await navigator.clipboard?.writeText(snippet);
          setCopied(true);
          setTimeout(() => setCopied(false), 1600);
        } catch {
          /* clipboard blocked — nothing more we can do */
        }
      })();
    }
    window.addEventListener("message", onShare);
    return () => window.removeEventListener("message", onShare);
  }, []);

  // A quiz answer, from this frame only. `onResponseRef` so a changing callback
  // never re-binds the listener.
  const onResponseRef = useRef(onResponse);
  onResponseRef.current = onResponse;
  useEffect(() => {
    function onQuiz(e: MessageEvent) {
      const m = lessonMessage(e, iframeRef.current?.contentWindow);
      if (m?.type === "response") onResponseRef.current?.(m);
    }
    window.addEventListener("message", onQuiz);
    return () => window.removeEventListener("message", onQuiz);
  }, []);

  // The control was pressed inside the frame. Read the handler through a ref so a
  // changing callback never re-binds the listener, exactly like `onResponse`, and
  // only THIS frame's messages count.
  const narrateRef = useRef(narrate);
  narrateRef.current = narrate;
  useEffect(() => {
    function onNarrate(e: MessageEvent) {
      const m = lessonMessage(e, iframeRef.current?.contentWindow);
      if (m?.type === "narrate") narrateRef.current?.onToggle();
    }
    window.addEventListener("message", onNarrate);
    return () => window.removeEventListener("message", onNarrate);
  }, []);

  // Push the control's state in. Depends on srcDoc too, so a freshly loaded frame
  // (lesson switch, theme-css rebuild) is repainted rather than stranded showing
  // the previous document's state.
  useEffect(() => {
    if (!narrate) return;
    iframeRef.current?.contentWindow?.postMessage(narrateMessage(narrate.state, narrate.message), "*");
  }, [narrate, srcDoc]);

  // Push theme changes into the already-loaded iframe (no reload). Also fires
  // when srcDoc changes (lesson switch) so a freshly loaded frame is in sync.
  useEffect(() => {
    if (!theme) return;
    iframeRef.current?.contentWindow?.postMessage(themeMessage(theme), "*");
  }, [theme, srcDoc]);

  // The iframe is sized to its content at EVERY breakpoint, so the artifact and
  // whatever follows it (the end-of-lesson Next card) scroll as one surface in the
  // pane's own scroller. Desktop used to fill the column and scroll internally
  // instead, which pinned that card to the bottom of the screen rather than the
  // bottom of the lesson (2026-09-08). Until the first height message lands, the
  // min-height below holds the frame open.
  const [contentH, setContentH] = useState<number | null>(null);
  useEffect(() => setContentH(null), [srcDoc]);
  useEffect(() => {
    function onMsg(e: MessageEvent) {
      // This listener had no `e.source` check until 2026-09-08, so any frame on
      // the page could resize the lesson. `lessonMessage` cannot be called
      // without naming the frame it trusts.
      const m = lessonMessage(e, iframeRef.current?.contentWindow);
      if (m?.type === "height") setContentH(m.height);
    }
    window.addEventListener("message", onMsg);
    return () => window.removeEventListener("message", onMsg);
  }, []);

  // Links inside the sandboxed artifact can't navigate the app themselves (no
  // allow-top-navigation), so the nav bridge forwards each click here. Internal
  // links route through the app (SPA nav, no full reload); everything else opens
  // in a new tab so the lesson stays put. Only messages from THIS iframe count.
  useEffect(() => {
    function onNav(e: MessageEvent) {
      const m = lessonMessage(e, iframeRef.current?.contentWindow);
      if (m?.type !== "navigate") return;
      let url: URL;
      try {
        url = new URL(m.href);
      } catch {
        return;
      }
      if (url.protocol !== "http:" && url.protocol !== "https:") return;
      const internal = url.origin === window.location.origin;
      if (internal) {
        const action = resolveArtifactClick(url.pathname, window.location.pathname);
        if (action.kind === "resource") {
          // Resolve the id against the reader's in-bundle Resources → a fresh signed
          // url. A withheld (paid Preview) or deleted Resource isn't in the list, so
          // resourceTarget returns null and this is a graceful no-op (rich-media/11).
          const target = resourceTarget(resources, action.id);
          if (!target) return;
          if (target.mode === "dialog") setMdResource({ title: target.filename, url: target.url });
          else window.open(target.url, "_blank", "noopener,noreferrer");
          return;
        }
        const path = action.path + url.search + url.hash;
        if (m.newTab) window.open(path, "_blank", "noopener,noreferrer");
        else router.push(path);
      } else {
        window.open(m.href, "_blank", "noopener,noreferrer");
      }
    }
    window.addEventListener("message", onNav);
    return () => window.removeEventListener("message", onNav);
  }, [router, resources]);

  // Full-bleed on mobile (edge-to-edge, no side border/rounding); a bordered card
  // on desktop. Content-height at both, scrolling with the pane around it.
  return (
    <>
      <iframe
        ref={iframeRef}
        sandbox="allow-scripts"
        srcDoc={srcDoc}
        onLoad={() => {
          // The freshly loaded reference's bridge is now listening. Post the target,
          // then again after a beat so a late reflow (fonts/height) doesn't strand it.
          const id = cardTargetRef.current;
          postScroll(id);
          if (reference && id) setTimeout(() => postScroll(id), 350);
        }}
        scrolling="no"
        style={contentH ? { height: contentH, overflow: "hidden" } : undefined}
        className={`w-full shrink-0 border-y border-line bg-card md:rounded-xl md:border ${contentH ? "" : "min-h-[60vh]"}`}
      />
      {mdResource && (
        <MarkdownResourceDialog title={mdResource.title} url={mdResource.url} onClose={() => setMdResource(null)} />
      )}
      {/* Share-card confirmation (reference-cards/03), shown when we fell back to a
          clipboard copy (desktop, no native share sheet). */}
      {copiedExit.mounted && (
        <div
          role="status"
          onAnimationEnd={copiedExit.onAnimationEnd}
          className={`${copiedExit.leaving ? "toast-out" : "toast-in"} fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-full border border-line bg-card px-4 py-2 text-sm text-ink shadow-lg`}
        >
          {t("copied")}
        </div>
      )}
    </>
  );
}

// The deep-link target card id from the URL hash (reference-cards/02), kept live so
// a same-reference re-navigation (a new `#<cardId>`) re-scrolls without a reload.
// `dep` (the reference key) re-reads on a cross-reference navigation. Shared by the
// authed ReferenceView and the Guest PublicReferencePane so both paths behave alike.
export function useCardTarget(dep: string): string | null {
  const [cardTarget, setCardTarget] = useState<string | null>(null);
  useEffect(() => {
    const read = () => setCardTarget(cardIdFromHash(window.location.hash));
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, [dep]);
  return cardTarget;
}

function LessonView({
  lessonKey,
  topicSlug,
  isFrontier,
  readOnly,
  canEdit,
  courseCompleted,
  nextLessonKey,
  dir,
  contentLang,
}: {
  lessonKey: string;
  topicSlug: string;
  isFrontier: boolean;
  readOnly: boolean;
  canEdit: boolean;
  courseCompleted: boolean;
  nextLessonKey: string | null;
  dir?: "ltr" | "rtl";
  contentLang?: string;
}) {
  const t = useTranslations("Artifact");
  const { theme } = useTheme();
  const lang = useEditionLang();
  const lesson = useQuery(api.content.reader.getLesson, { topicSlug, key: lessonKey, lang: lang ?? undefined });
  // The same subscription CourseShell already holds (deduped by Convex), for the
  // end-of-lesson card's next-lesson number and title.
  const lessons = useQuery(api.content.reader.listLessons, { topicSlug, lang: lang ?? undefined });
  // The Topic's Resources, so a Resource link in the lesson opens with sidebar
  // parity (rich-media/11). Same query the sidebar holds — deduped by Convex.
  const resources = useQuery(api.resources.listResources, { topicSlug });
  // Same subscription CourseShell holds (deduped by Convex), for the caller's
  // access level + the Edition's price. A `preview` caller (paid marketplace, ADR
  // 0016) holds no access: locked Lessons show the paygate, and they track no
  // Progress — so the open/complete writes below are gated off for them.
  const header = useQuery(api.content.reader.courseHeader, { topicSlug, lang: lang ?? undefined });
  const preview = header?.role === "preview";
  // Teacher Q&A (teacher-qa): whether this course offers a question channel at
  // all. Read off the same bundle the injected `.ask` rule below uses, and note
  // it is the BOOLEAN, never `myQuestions` being empty: an owner who has simply
  // never asked anything has an empty list and must keep their ask form. A
  // loading header reads as ON, like the toggle and the `.ask` rule, so a course
  // with an open channel never flashes shut.
  const teacherQa = header?.teacherQa !== false;
  const html = useContentHtml(lesson);
  // AI narration (pilot). `undefined` outside the pilot, which builds the lesson
  // document with no trace of the control. It moved OUT of this title bar and
  // into the lesson itself on 2026-09-14: a play button is the thing you reach
  // for before reading, so it belongs beside the lesson's own subtitle, not in
  // the row of controls that are all about leaving the lesson.
  const narrate = useLessonNarration(topicSlug, lessonKey);
  const progress = useQuery(api.capture.myProgress, { topicSlug });
  // The reader fires this as the learner answers a quiz. A floating promise here
  // used to reach the global handler as an uncaught rejection whenever the write
  // refused (session expired, or client and server disagreed on ownership), losing
  // the answer with no feedback. `useMutationRun` catches the refusal, holds the
  // message, and lets the toast below offer a retry of the same answer.
  const { run: recordResponse, error: recordError } = useMutationRun(
    useMutation(api.capture.recordResponse),
    t("quizSaveError"),
  );
  // **The one optimistic mutation in the app** (perceived-performance ticket 04),
  // and it is optimistic because completing a lesson is the most repeated
  // interaction in the product and the only one whose result is read somewhere
  // else the same instant.
  //
  // `completeLesson` below ticks the lesson and navigates in the same gesture, so
  // without this the learner arrives on the next lesson while the sidebar row,
  // the course progress indicator and `nextKey` are all still showing the old
  // state, and they catch up a round trip later. The write was never slow; it was
  // simply unacknowledged, which made finishing a lesson feel like something that
  // happened TO the app rather than something the learner did.
  //
  // `applyProgress` is the merge rule, pure and tested in `readerDerive`, and it
  // mirrors the server's own two rules (see its comment). Patching
  // `capture.myProgress` reaches every reader of it at once, because CourseShell's
  // sidebar and `CourseIndex` subscribe with these exact args and Convex dedupes
  // on query + args. The dashboard card reads a DIFFERENT query
  // (`content.reader.dashboard`) and is not patched here: it is a route away, so
  // it re-queries on arrival and is correct by the time it is seen.
  //
  // The other 67 mutation call sites stay pessimistic on purpose. A purchase, a
  // redemption or an invite should show a busy control and a real refusal, which
  // is what `useMutationRun` already gives them; only a write whose result is
  // read instantly, elsewhere, earns this.
  const setProgress = useMutation(api.capture.setProgress).withOptimisticUpdate(
    (localStore, { topicSlug: slug, lessonKey: key, status }) => {
      const current = localStore.getQuery(api.capture.myProgress, { topicSlug: slug });
      // Undefined means the query has not landed yet, so there is no list to
      // patch and nothing on screen to correct. The server write still happens.
      if (current === undefined) return;
      localStore.setQuery(api.capture.myProgress, { topicSlug: slug }, applyProgress(current, key, status));
    },
  );
  const editLesson = useAction(api.content.authoring.editLesson);
  const editTranslatedLesson = useAction(api.content.authoring.editTranslatedLesson);
  const [editing, setEditing] = useState(false);

  // The caller's own completion — an owner's, or a Viewer's own on a shared course.
  const completed = (progress ?? []).some((p) => p.lessonKey === lessonKey && p.status === "completed");
  // The next lesson's row (for the end-of-lesson card's number and title).
  const nextLesson = nextLessonKey ? (lessons?.find((l) => l.key === nextLessonKey) ?? null) : null;
  // Can the caller ask the teacher to re-author THIS lesson from a brief? Owner
  // only (a Viewer reads, never authors) and source-Edition only: a regeneration
  // authors English, which a translated Edition would not show until it is
  // re-translated. A `preview` caller holds no access to regenerate.
  // `editionToEdit` resolves the Edition actually being served (a caller holding
  // only a translated Edition arrives with no `?lang` at all), the same way the
  // in-place editor below picks the Edition it patches.
  const canRegenerate = !readOnly && !preview && editionToEdit(header?.lang, lang) === "en";
  // The title row is desktop chrome. On a phone it renders only when the owner's
  // one remaining authoring control is in it ("Generate next lesson"), which has
  // no other home; everything else in that row is desktop-only or duplicated by
  // the end-of-lesson card. "Regenerate" left this row on 2026-09-21 to sit
  // beside Edit over the lesson, so it no longer keeps the row alive. Keep this
  // in step with the row's contents below.
  const hasTitleActions = !readOnly && !courseCompleted && isFrontier && completed;

  // **Warm the next lesson** (perceived-performance ticket 05). Forward is how
  // the reader is actually used: finish this one, go to the next. Holding a
  // subscription for it means the Convex round trip is already paid when the
  // click comes, and warming its blob puts the body in `bodyCache`, so the two
  // remaining round trips of a lesson navigation both collapse to nothing.
  //
  // **One lesson ahead, deliberately.** Warming the whole course would turn
  // opening a 132-lesson course into 132 subscriptions and 132 blob fetches,
  // which trades a perceived win for a real cost on metered mobile data. The
  // learner can only read one lesson next.
  //
  // `"skip"` on the last lesson and for a `preview` caller. The preview guard is
  // belt and braces rather than the real control: `readLesson` returns
  // `html: ""` and no `contentUrl` for a locked Lesson, so the warm below would
  // be a no-op anyway. Skipping also spares a subscription nobody can use.
  const nextBody = useQuery(
    api.content.reader.getLesson,
    nextLessonKey && !preview ? { topicSlug, key: nextLessonKey, lang: lang ?? undefined } : "skip",
  );
  useEffect(() => {
    warmContent(nextBody?.contentUrl);
  }, [nextBody?.contentUrl]);

  // In-place prose edit (course-content-editing / ADR 0020). Editing the source
  // (English) edition patches the Lesson blob (`editLesson`); editing a translated
  // Edition patches that Edition's `translations` row (`editTranslatedLesson`),
  // leaving the source untouched. Both guard the quiz structure server-side — the
  // real control; `canEdit` (server, per-Edition) only hides the affordance from
  // those who can't edit this Edition (Viewers, Guests, an Editor of another lang).
  // The Edition being edited is the SERVED one, not the URL's (editionToEdit):
  // a caller who holds only a translated Edition arrives with no `?lang` at all.
  const editLang = editionToEdit(header?.lang, lang);
  const isSource = editLang === "en";

  useEffect(() => {
    // Owner or Viewer: opening a lesson marks it opened in the caller's own
    // Progress. A `preview` caller holds no Progress (the write would be refused),
    // so skip it — gated once the header resolves the role.
    if (lesson && header && header.role !== "preview") void setProgress({ topicSlug, lessonKey, status: "opened" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lesson?.key, header?.role]);

  // The last answer the learner sent, held so the refusal toast can re-send exactly
  // that one on retry rather than whatever is on screen when the button is pressed.
  const lastAnswer = useRef<{ quizId: string; answer: string; correct: boolean } | null>(null);

  // What to do with a quiz answer, handed to the `Frame` that owns the iframe
  // rather than listened for here (ticket 27). `undefined` for a read-only
  // Viewer, whose attempts are not recorded against the owner, and the absence
  // is what switches it off rather than an early `return` inside a listener.
  const onResponse = useCallback(
    (r: { quizId: string; answer: string; correct: boolean }) => {
      // Keep the exact answer so the refusal toast can re-send it, not a stale one.
      lastAnswer.current = r;
      // `recordResponse` is `useMutationRun`'s `run`: it catches the refusal itself,
      // so this floating call can never reach the global unhandled-rejection handler.
      // A refusal lands in `recordError` and the toast below offers a retry.
      void recordResponse({ topicSlug, lessonKey, ...r });
      if (isPostHogInitialized()) posthog.capture("quiz_answered", { correct: r.correct });
    },
    [topicSlug, lessonKey, recordResponse],
  );

  const completeLesson = (completionAction: "advance" | "finish") => {
    void setProgress({ topicSlug, lessonKey, status: "completed" });
    if (isPostHogInitialized()) posthog.capture("lesson_completed", { completion_action: completionAction });
  };

  if (lesson === undefined || html === undefined) return <ReaderSkeleton />;
  if (lesson === null) return <p className="text-soft">{t("lessonNotFound")}</p>;
  if (html === null) return <p className="text-soft">{t("lessonLoadError")}</p>;

  // Paid marketplace: a locked Lesson (past the free Preview on a paid Edition the
  // caller doesn't hold) shows the paygate in place of the content — never a blank
  // pane. The title still renders so the reader knows what they'd unlock.
  if (lesson.locked) {
    return (
      <LockedPane title={lesson.title}>
        <Paygate
          kind="lesson"
          paywall={header?.paywall ?? null}
          topicSlug={topicSlug}
          lang={lang ?? "en"}
          checkoutHref={checkoutLink(topicSlug, lang ?? "en")}
        />
      </LockedPane>
    );
  }

  return (
    <div className="flex flex-col gap-4 md:h-full md:flex-row">
      {/* Lesson column — fills the available height on desktop; grows with content on mobile. */}
      <div className="flex min-h-0 flex-1 flex-col gap-0 md:gap-3 md:overflow-y-auto">
        {/* Title + actions: a plain heading row on desktop, actions only on mobile.
            Until 2026-09-18 this was a translucent sticky bar pinned under the
            mobile header, so the lesson scrolled underneath its own title: two
            title bars stacked on a phone, eating 5.5rem of a screen the reader is
            trying to read on. The lesson body carries its own `<h1>` (verified in
            the published fragments), so the bar repeated what the first line of
            the page already said. Dropped on mobile; the row survives there only
            to carry the owner's "Generate next lesson" control, which has nowhere
            else to live. Forward navigation is LessonFootCard's job at every
            breakpoint, so the Viewer's next-lesson link is desktop-only now. */}
        <div
          className={`items-center justify-between gap-3 px-3 pt-2 md:flex md:px-0 md:pt-0 ${
            hasTitleActions ? "flex" : "hidden"
          }`}
        >
          <h2 className="hidden min-w-0 truncate text-lg font-semibold md:block">{lesson.title}</h2>
          <div className="flex shrink-0 items-center gap-2">
            {/* Authoring is owner-only and stops once the course is completed
                (ADR 0015): no "Generate next lesson" on a finished course. */}
            {!readOnly && !courseCompleted && isFrontier && completed && (
              <NextLessonButton topicSlug={topicSlug} frontierKey={lessonKey} />
            )}
            {/* No certificate pill here: Home carries the certificate on every
                card kind (mobile-reader-todos 01), and on a phone this row is
                gone entirely. */}
            {/* No standing "Mark complete" button at any breakpoint (2026-09-01).
                Advancing IS completing: the end-of-lesson card below now renders
                on desktop too and ticks the lesson it leaves, so a second control
                that only ticked was a duplicate of half of it. Completion on the
                last lesson, where there is nothing to advance to, is that same
                end-of-lesson card's `finish` button. */}
            {/* A Viewer also gets plain navigation to the next lesson, which
                ticks this one like every other way forward does. Desktop only
                since 2026-09-18: on a phone LessonFootCard sits at the foot of
                the very lesson they just read and does the same two things. */}
            {readOnly && nextLessonKey && (
              <Link
                href={withLang(`/courses/${topicSlug}/lessons/${nextLessonKey}`, lang)}
                onClick={() => {
                  if (!preview && !completed) completeLesson("advance");
                }}
                className="hidden rounded-lg bg-accent px-3 py-1.5 text-sm text-white transition-colors hover:bg-accent/90 md:block"
              >
                {t("nextLesson")}
              </Link>
            )}
          </div>
        </div>
        {/* The Edit button rides over the lesson, always visible wherever
            `canEdit` holds (editing-obviousness unit 1, 2026-08-31). It used to be
            revealed by hovering the body on desktop, which is how the course
            author who asked for editing never found it: it was invisible until
            the mouse was already inside the lesson, and invisible on the
            keyboard until focus landed. No hover state gates it now, at any
            breakpoint.

            The wrapper is `shrink-0`, not `flex-1`: it only exists to position
            that button over the frame. As a flex item it shrank to the desktop
            column's leftover height while the content-sized iframe inside kept
            its own, so the iframe overflowed its box and painted straight over
            the end-of-lesson card laid out after it. "Mark complete" was
            invisible on desktop and present on mobile (fixed 2026-09-09), and a
            long reference could not be scrolled to its end either. */}
        <div className="relative shrink-0">
          <Frame
            html={html}
            withBridge
            theme={theme}
            dir={dir}
            lang={contentLang}
            resources={resources}
            teacherQa={header?.teacherQa}
            narrate={narrate}
            // Absent for a read-only Viewer, whose quiz attempts are not
            // recorded against the owner. The absence is the switch.
            onResponse={readOnly ? undefined : onResponse}
          />
          {/* Both lesson-level authoring controls ride the same corner of the
              frame (2026-09-21). Regeneration is not authoring-forward: it
              replaces a lesson that already exists, so unlike "Generate next
              lesson" it stays offered on every lesson and on a completed course
              (ADR 0015 stops a finished course growing, and the lesson count is
              unchanged here). That is why it belongs beside Edit rather than in
              the frontier row above. */}
          <div className="absolute end-3 top-3 z-10 flex items-center gap-2">
            {canRegenerate && <RegenerateLessonButton topicSlug={topicSlug} lessonKey={lessonKey} />}
            {canEdit && (
              <button
                type="button"
                onClick={() => setEditing(true)}
                aria-label={t("editLesson")}
                title={t("editLesson")}
                className="flex items-center gap-1.5 rounded-lg bg-accent px-2.5 py-1.5 text-sm font-medium text-white shadow-sm transition-colors hover:bg-accent/90"
              >
                <Icon name="edit" className="h-4 w-4" /> {t("edit")}
              </button>
            )}
          </div>
        </div>
        {canEdit && editing && (
          <ContentEditor
            topicSlug={topicSlug}
            editionLang={editLang}
            html={html}
            theme={theme}
            dir={dir}
            lang={contentLang}
            label="lesson"
            teacherQa={header?.teacherQa}
            onClose={() => setEditing(false)}
            title={lesson.title}
            commit={(storageId, title) =>
              isSource
                ? editLesson({ topicSlug, key: lessonKey, storageId, title })
                : editTranslatedLesson({ topicSlug, key: lessonKey, lang: editLang, storageId, title })
            }
          />
        )}
        {/* The end-of-lesson card: the reader's forward navigation, which also
            marks this lesson complete on advance. Waits for the lessons list so a
            loading beat never renders the last-lesson branch by mistake.

            On the last lesson there is nothing to advance to, so the card
            carries the completion action itself (`finish`), inline, at the foot
            of the page. It used to be a floating FAB over a dashed "last lesson"
            card; both went on 2026-09-01 for eating screen on every last lesson
            to say what running out of lessons already says. On a COMPLETED
            course it reads "Finish course": that tap is what makes the
            certificate claimable (mobile-reader-todos 02). */}
        {!preview && lessons && (
          <LessonFootCard
            next={
              nextLesson
                ? {
                    href: withLang(`/courses/${topicSlug}/lessons/${nextLesson.key}`, lang),
                    seq: nextLesson.seq,
                    title: headTitle(nextLesson.title),
                  }
                : null
            }
            completed={completed}
            onAdvance={() => completeLesson("advance")}
            finish={
              completed
                ? null
                : {
                    label: courseCompleted ? t("finishCourse") : t("markComplete"),
                    onClick: () => completeLesson("finish"),
                  }
            }
          />
        )}
        {/* The Full course offer a Guest saw on this intro's first and last
            Lesson, kept after they sign up (guest-signup, 2026-12-01): the server
            drops it only once the caller holds that course (fullCourse.ts). */}
        {!preview && lessons && header?.fullCourse && !nextLessonKey && <FullCourseCard full={header.fullCourse} />}
        {!preview && lessons && header?.fullCourse && nextLessonKey && lessons[0]?.key === lessonKey && (
          <FullCourseHint full={header.fullCourse} />
        )}
        {!preview && lessons && header && (
          <GuestCarryLanding
            topicSlug={topicSlug}
            lessonKeys={lessons.map((l) => l.key)}
            save={(key) => void setProgress({ topicSlug, lessonKey: key, status: "completed" })}
          />
        )}
        {/* Mobile: ask + answers inline right under the lesson — reliably reached by
            scrolling, no slide-up trigger. Desktop uses the side column instead.
            Hidden for a `preview` caller: Q&A is past the paygate. */}
        {!preview && teacherQa && (
          <div className="p-3 md:hidden">
            <QuestionBox topicSlug={topicSlug} lessonKey={lessonKey} variant="inline" readOnly={readOnly} />
          </div>
        )}
        {/* The persistent playback surface. Last in the column so it sticks to
            the foot of it on desktop; `fixed` on mobile, where the window is the
            scroller. Absent outside the narration pilot, like the control in the
            lesson, because `narrate` itself is. */}
        {narrate && (
          <NarrationDock
            audio={narrate.audio}
            state={narrate.state}
            message={narrate.message}
            title={headTitle(lesson.title)}
            onToggle={narrate.onToggle}
            voice={narrate.voice}
            voices={narrate.voices}
            onVoice={narrate.onVoice}
            course={header?.title}
          />
        )}
      </div>
      {/* Desktop: persistent ask column on the right (past the paygate for preview). */}
      {/* Teacher Q&A off takes the whole column away, so the lesson reads at the
          full width rather than beside an empty panel. */}
      {!preview && teacherQa && (
        <aside className="hidden shrink-0 md:block md:w-80 md:overflow-y-auto">
          <QuestionBox topicSlug={topicSlug} lessonKey={lessonKey} readOnly={readOnly} />
        </aside>
      )}
      {/* A refused quiz answer (session expired, or the course is no longer the
          caller's to write to). This used to fail silently and lose the attempt;
          now the learner sees the refusal and can retry the same answer.
          `role="alert"` so a screen reader announces it. */}
      {recordError && (
        <div
          role="alert"
          className="fixed bottom-6 left-1/2 z-50 flex -translate-x-1/2 items-center gap-3 rounded-full border border-line bg-card px-4 py-2 text-sm text-ink shadow-lg"
        >
          <span>{recordError}</span>
          <button
            type="button"
            onClick={() => {
              const r = lastAnswer.current;
              if (r) void recordResponse({ topicSlug, lessonKey, ...r });
            }}
            className="font-medium text-accent hover:underline"
          >
            {t("retry")}
          </button>
        </div>
      )}
    </div>
  );
}

// What to show the editor when a save refuses.
//
// **A production Convex deployment redacts a plain `Error`'s message**, so
// `e.message` there is the useless "[CONVEX A(…)] [Request ID: …] Server Error"
// string — which is exactly what an Editor saw in place of every one of the write
// path's carefully worded refusals until 2026-08-05. Only `ConvexError`'s `data`
// survives the trip, so read that first; anything else (a genuinely local failure
// like the storage PUT, or a redacted guard error nobody should be reading) gets
// the caller's own localised fallback rather than Convex's internals. Mirrors
// `mutationError` in AdminPanel.
// This was `saveError`, the second copy, and its extra local-Error branch is the
// one `refusalMessage` kept: an upload PUT throws locally with an
// already-localised message, and showing the generic fallback there loses real
// information. Shared since 2026-09-08 (ticket 32).
const saveError = refusalMessage;

// The owner's in-place prose editor (course-content-editing). A modal holding an
// edit iframe that renders the item with its authored CSS/layout — the same
// visual surface the reader shows, minus the reader's bridge scripts. The iframe
// is `sandbox="allow-same-origin"` (no allow-scripts), so the item's own scripts
// stay inert and the DOM matches the authored source; the parent turns on
// `designMode` to make it editable and reads `body.innerHTML` back on save. The
// edited body is spliced into the authored document (`replaceBodyInner`), uploaded
// as a new content blob, and handed to `commit` — the owner-guarded write path for
// the item's kind (a Lesson's rejects a quiz-structure change; a Reference's has
// no guard). Any rejection message is surfaced inline. Shared by Lessons and
// References; the caller supplies the kind-specific `commit`.
function ContentEditor({
  topicSlug,
  editionLang,
  html,
  theme,
  themeCss,
  dir,
  lang,
  label,
  title,
  onClose,
  commit,
  teacherQa,
}: {
  topicSlug: string;
  // The Edition being edited, for the upload-URL guard (owner or THIS Edition's
  // Editor, ADR 0020). Absent ≡ the English source. Distinct from `lang` below,
  // which is display-only.
  editionLang?: string;
  html: string;
  theme: Theme;
  // Inject the dark palette for items that don't ship their own (References) —
  // display-only, mirrors the reader Frame's `themeCss`.
  themeCss?: boolean;
  // The served Edition's direction/language, for editing a translated Lesson with
  // the right RTL/localised presentation (display-only, mirrors the reader Frame).
  dir?: "ltr" | "rtl";
  lang?: string;
  label: string;
  // The item's current display title. Present turns on the rename field
  // (editing-obviousness unit 4), which is where a title is edited: one save
  // writes the body and the name together, through one already-guarded write
  // path, so there is one affordance to find rather than two. Absent hides it.
  title?: string;
  onClose: () => void;
  // `title` is the (trimmed) rename field's value, blank when it was left alone.
  commit: (storageId: Id<"_storage">, title: string) => Promise<unknown>;
  // Mirrors the reader Frame's, so the owner edits what a learner sees
  // (teacher-qa/02). Display only: the rule is injected into <head>, and the save
  // reads back body content, so it can never be stored into the Lesson.
  teacherQa?: boolean;
}) {
  const t = useTranslations("Artifact");
  const dialogRef = useRef<HTMLDialogElement>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const generateUploadUrl = useMutation(api.content.authoring.generateEditUploadUrl);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [titleDraft, setTitleDraft] = useState(title ?? "");

  // Bake theme/dir/lang for display only; the read-back takes body content, not
  // the <html> tag, so none of it reaches the saved HTML.
  const srcDoc = useMemo(
    () => buildEditDoc(html, { theme, themeCss, dir, lang, teacherQa }),
    [html, theme, themeCss, dir, lang, teacherQa],
  );

  useEffect(() => dialogRef.current?.showModal(), []);

  async function save() {
    const doc = iframeRef.current?.contentDocument;
    if (!doc) return;
    setSaving(true);
    setError(null);
    try {
      // The name goes into the uploaded document's head as well as the row, so a
      // renamed item's stored HTML still describes itself (replaceTitleDisplay).
      // A blank field means "keep the current name": splice nothing, send nothing,
      // and the write path leaves the column as it is.
      const nextTitle = titleDraft.trim();
      const withBody = replaceBodyInner(html, doc.body.innerHTML);
      const edited = nextTitle ? replaceTitleDisplay(withBody, nextTitle) : withBody;
      const url = await generateUploadUrl({ topicSlug, lang: editionLang });
      const res = await fetch(url, { method: "POST", headers: { "Content-Type": "text/html" }, body: edited });
      if (!res.ok) throw new Error(t("uploadFailed"));
      const { storageId } = (await res.json()) as { storageId: string };
      // The write path may reject (e.g. a Lesson's quiz-structure guard), show it.
      await commit(storageId as Id<"_storage">, nextTitle);
      onClose(); // live for every reader on the next reactive tick — no publish step.
    } catch (e) {
      setError(saveError(e, t("saveFailed")));
    } finally {
      setSaving(false);
    }
  }

  // **The one modal that is deliberately NOT a `Modal`** (ticket 39), and the
  // reason is a behaviour rather than a style: this is a prose editor, so it has
  // no backdrop-click close. A stray click beside an editor that closed it would
  // throw away unsaved work, which is exactly what `Modal` gives every other
  // modal for free and must not give this one. Its own `showModal` and its own
  // `<dialog>` say so on purpose; `ui.test.ts` records it as the single exception.
  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      className="m-auto flex h-[90vh] w-[96vw] max-w-4xl flex-col rounded-2xl border border-line bg-card p-0 text-ink shadow-xl backdrop:bg-black/50"
    >
      <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3">
        <h2 className="min-w-0 truncate text-base font-semibold text-ink">{t("editHeading", { label: t(label) })}</h2>
        <div className="flex shrink-0 items-center gap-2">
          <button
            onClick={onClose}
            disabled={saving}
            className="rounded-lg border border-line px-3 py-1.5 text-sm text-soft transition-colors hover:bg-hi disabled:opacity-60"
          >
            {t("cancel")}
          </button>
          <button
            onClick={() => void save()}
            disabled={saving}
            className="rounded-lg bg-accent px-3 py-1.5 text-sm text-white transition-colors hover:bg-accent/90 disabled:opacity-60"
          >
            {saving ? t("saving") : t("save")}
          </button>
        </div>
      </div>
      {/* The rename field. Sits above the body editor rather than on the title in
          the reader, so renaming and rewriting are one save and one guarded write.
          dir/lang are the served Edition's, so a translated title types in its own
          script and direction (an RTL Urdu name in an RTL field). */}
      {title !== undefined && (
        <div className="flex items-center gap-3 border-b border-line px-5 py-2.5">
          <label htmlFor="edit-title" className="shrink-0 text-sm text-soft">
            {t("titleLabel")}
          </label>
          <input
            id="edit-title"
            value={titleDraft}
            onChange={(e) => setTitleDraft(e.target.value)}
            disabled={saving}
            dir={dir}
            lang={lang}
            placeholder={title}
            className="min-w-0 flex-1 rounded-lg border border-line bg-paper px-3 py-1.5 text-sm text-ink placeholder:text-soft focus:border-accent focus:outline-none disabled:opacity-60"
          />
        </div>
      )}
      {/* allow-same-origin (no allow-scripts): editable via designMode, lesson
          scripts inert, contentDocument readable back by the same-origin parent. */}
      <iframe
        ref={iframeRef}
        sandbox="allow-same-origin"
        srcDoc={srcDoc}
        onLoad={() => {
          const doc = iframeRef.current?.contentDocument;
          if (doc) doc.designMode = "on";
        }}
        className="min-h-0 flex-1 bg-card"
      />
      {error && (
        <p className="border-t border-line px-5 py-3 text-sm text-danger">{error}</p>
      )}
    </dialog>
  );
}

// Fires the next-lesson Routine on demand (ADR 0008). Only rendered on the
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
  const [rate, setRateState] = useState(storedSpeed);
  const setRate = useCallback((next: number) => {
    setRateState(next);
    try {
      window.localStorage.setItem(SPEED_KEY, String(next));
    } catch {
      // Storage switched off: the speed lasts for this visit only.
    }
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
                <Icon name="settings" className="h-5 w-5" />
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

// Bank a position, ignoring the two that mean "nothing to come back to": the
// very start, and a track played to its end.
function remember(key: string, a: HTMLAudioElement) {
  if (a.ended) resumeAt.delete(key);
  // Zero is "never started THIS time", not "start over": a lesson revisited and
  // left again without pressing play keeps the place it was banked at.
  else if (a.currentTime > 0) resumeAt.set(key, a.currentTime);
}

// **Which narrator this device prefers** (2026-11-24). One key, per device, in
// localStorage and not on the server: it is a taste, like the theme was before
// accounts, and a server-side preference would be a schema change for something
// nobody has asked to follow them between devices. Absent means "whichever the
// course lists first", which the server decides.
// What a learner is shown for each voice. The owner asked for "male or female",
// not Kokoro's names for them (2026-11-25). Kokoro's id says which: its second
// letter is `m` or `f` (am_michael, hf_alpha), so every Edition's cast labels
// itself. Anything else shows its id, which is ugly but not wrong. A cast that
// differs by accent instead (Spanish, 2026-12-01: two male voices) is labelled by
// region, from `NARRATION_VOICE_REGION`.
function voiceLabel(
  voice: string,
  t: (key: "narrationVoiceMale" | "narrationVoiceFemale" | "narrationVoiceLatinAmerica" | "narrationVoiceSpain") => string,
): string {
  const region = NARRATION_VOICE_REGION[voice];
  if (region) return t(region);
  if (voice[1] === "m") return t("narrationVoiceMale");
  if (voice[1] === "f") return t("narrationVoiceFemale");
  return voice;
}

const VOICE_KEY = "hindi:narrationVoice";

// The listener's playback speed on this device, the same shape as the voice.
const SPEED_KEY = "hindi:narrationSpeed";

function storedSpeed(): number {
  try {
    return parseSpeed(window.localStorage.getItem(SPEED_KEY));
  } catch {
    // Server render, or storage switched off: normal speed.
    return 1;
  }
}

// Why `play()` rejected, as the message key to show. Only `NotAllowedError` is
// the browser withholding autoplay ("Ready. Press play"). An `AbortError` is a
// newer `play()` or a change of file superseding this one, and anything else is
// the file failing to load, which the element's `error` event has usually
// already reported: answering every rejection with "Ready" overwrote that
// failure line with an invitation to press a button that cannot work.
function playRefusal(e: unknown): "narrationReady" | "narrationFailed" {
  return e instanceof DOMException && (e.name === "NotAllowedError" || e.name === "AbortError")
    ? "narrationReady"
    : "narrationFailed";
}

function storedVoice(): string | undefined {
  try {
    return window.localStorage.getItem(VOICE_KEY) ?? undefined;
  } catch {
    // Server render, or storage switched off: no preference, the default voice.
    return undefined;
  }
}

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
  const [wanted, setWanted] = useState(storedVoice);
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
    try {
      window.localStorage.setItem(VOICE_KEY, voice);
    } catch {
      // Storage switched off: the choice lasts for this visit only.
    }
  }, []);

  if (!status?.eligible) return undefined;
  return { state, message, onToggle, audio, voice: status.voice, voices: status.voices, onVoice };
}

// completed Frontier. It reflects the lock so a press can't double-fire and a
// crashed run eventually offers a retry; the new lesson arrives live (Convex
// subscription), at which point this lesson is no longer the Frontier and the
// button unmounts.
function NextLessonButton({ topicSlug, frontierKey }: { topicSlug: string; frontierKey: string }) {
  const t = useTranslations("Artifact");
  const gen = useQuery(api.routine.generationStatus, { topicSlug });
  const amAdmin = useQuery(api.whitelist.amIAdmin);
  const requestNext = useAction(api.routine.requestNextLesson);
  const [pending, setPending] = useState(false);
  // Set when a fire comes back rate-limited — i.e. the per-user daily cap was hit
  // on another course, which the per-Topic mirror below can't see ahead of time.
  const [capped, setCapped] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  const status = gen?.status ?? "idle";
  const generating = status === "generating";

  // Tick while generating so a crashed run crosses the stale threshold in the UI.
  useEffect(() => {
    if (!generating) return;
    const id = setInterval(() => setNow(Date.now()), 20_000);
    return () => clearInterval(id);
  }, [generating]);

  const stale = generating && gen?.startedAt != null && now - gen.startedAt > STALE_MS;
  const caughtUp = status === "caughtUp" && gen?.frontierKey === frontierKey;
  // The Admin bypasses the cooldown (mirrors tryAcquireGeneration). While amAdmin
  // is still loading (undefined) we treat the caller as non-Admin, so the gate
  // only relaxes once we've confirmed they're the Admin.
  const rateLimited =
    amAdmin !== true && gen?.lastManualFireAt != null && now - gen.lastManualFireAt < MANUAL_COOLDOWN_MS;

  async function fire() {
    setPending(true);
    try {
      const res = await requestNext({ topicSlug });
      // A fire blocked by the per-user daily cap comes back rate-limited (it never
      // throws), so reflect it — the learner has already used today's on-demand
      // lesson, possibly on a different course.
      if (res && !res.fired && res.reason === "rate-limited") setCapped(true);
    } finally {
      setPending(false);
    }
  }

  // A regeneration holds the same lock, but it is not authoring the next lesson,
  // and saying so beside a control that says otherwise is a contradiction on one
  // row. The regenerate control speaks for that run; this one stands down.
  if (gen?.regeneratingKey) return null;
  if (generating && !stale) {
    return <span className="animate-pulse text-sm text-soft">{t("generating")}</span>;
  }
  if (caughtUp) {
    return (
      <span className="text-sm text-accent2" title={t("caughtUpTitle")}>
        {t("caughtUp")}
      </span>
    );
  }
  if ((rateLimited || capped) && status !== "failed") {
    return (
      <span className="text-sm text-soft" title={t("generatedTodayTitle")}>
        {t("generatedToday")}
      </span>
    );
  }

  const label = status === "failed" ? t("retry") : stale ? t("stillWorkingRetry") : t("generateNext");
  return (
    <div className="flex items-center gap-2">
      {/* The reason reads as text, not a `title` tooltip: a phone has no hover
          (fluid-interface 08, 2026-09-18). The guard above already means there
          is a reason, so it is appended flat rather than conditionally. */}
      {status === "failed" && gen?.error && (
        <span className="text-xs text-soft">{`${t("generationFailed")}: ${gen.error}`}</span>
      )}
      <button
        onClick={() => void fire()}
        disabled={pending}
        className="rounded-lg bg-accent px-3 py-1.5 text-sm text-white transition-colors hover:bg-accent/90 disabled:opacity-60"
      >
        {pending ? t("starting") : label}
      </button>
    </div>
  );
}

// The owner's "regenerate this lesson" control. The brief IS the feature: it
// becomes the teacher's direction for a REPLACEMENT lesson, which supersedes this
// one rather than editing it (ADR 0003, immutable Lessons), so the learner's
// record of what they already read survives intact.
//
// It reflects the same single-flight generation lock the next-lesson button does,
// and fires through the same gate, so a course can never be regenerating and
// authoring at once, and a regeneration spends the same one-per-day on-demand run.
function RegenerateLessonButton({ topicSlug, lessonKey }: { topicSlug: string; lessonKey: string }) {
  const t = useTranslations("Artifact");
  const router = useRouter();
  const lang = useEditionLang();
  const gen = useQuery(api.routine.generationStatus, { topicSlug });
  // The same table of contents CourseShell already subscribes to (deduped by
  // Convex), for the follow below.
  const lessons = useQuery(api.content.reader.listLessons, { topicSlug, lang: lang ?? undefined });
  const requestRegeneration = useAction(api.routine.requestRegeneration);
  // Did THIS reader fire the regeneration now on screen? Only then do we follow
  // the replacement: a lesson can be retired by other means, and yanking someone
  // off a permalink they navigated to deliberately would be wrong.
  const fired = useRef(false);
  const [open, setOpen] = useState(false);
  const [brief, setBrief] = useState("");
  const [pending, setPending] = useState(false);
  // A refusal the server reported without throwing (the daily cap, a run already
  // in flight). Held so the dialog can say why nothing happened.
  const [refusal, setRefusal] = useState<string | null>(null);

  const running = gen?.status === "generating";
  // A run on THIS lesson, as opposed to an ordinary next-lesson run on the same
  // course: only the first has anything to say here.
  const mine = running && gen?.regeneratingKey === lessonKey;

  // Follow the replacement. A published revision retires this lesson, which drops
  // it out of the table of contents while its body stays readable at its
  // permalink, so without this the owner is left on the retired version watching
  // nothing happen. The replacement is the live lesson holding this one's place
  // in the running order, and that place has to be remembered from BEFORE the
  // retirement, which is the only moment the table of contents still states it.
  const seq = useRef<number | null>(null);
  const seenSeq = lessons?.find((l) => l.key === lessonKey)?.seq;
  useEffect(() => {
    if (seenSeq !== undefined) seq.current = seenSeq;
  }, [seenSeq]);
  useEffect(() => {
    if (!fired.current || lessons === undefined || seenSeq !== undefined) return;
    const next = lessons.find((l) => l.seq === seq.current);
    if (!next) return;
    fired.current = false;
    router.replace(withLang(`/courses/${topicSlug}/lessons/${next.key}`, lang));
  }, [seenSeq, lessons, router, topicSlug, lang]);

  async function fire() {
    setPending(true);
    setRefusal(null);
    try {
      const res = await requestRegeneration({ topicSlug, lessonKey, brief });
      if (res?.fired) {
        fired.current = true;
        setOpen(false);
        setBrief("");
        return;
      }
      setRefusal(res?.reason === "rate-limited" ? t("generatedTodayTitle") : t("regenerateBusy"));
    } catch (e) {
      setRefusal(refusalMessage(e, t("regenerateFailed")));
    } finally {
      setPending(false);
    }
  }

  // Opaque, like the Edit button beside it: both now sit over the lesson body
  // rather than in a bare row, so a transparent control would read through onto
  // the content underneath.
  if (mine)
    return (
      <span className="animate-pulse rounded-lg border border-line bg-card px-2.5 py-1.5 text-sm text-soft shadow-sm">
        {t("regenerating")}
      </span>
    );
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        disabled={running}
        title={t("regenerateLesson")}
        className="flex items-center gap-1.5 rounded-lg border border-line bg-card px-2.5 py-1.5 text-sm text-soft shadow-sm transition-colors hover:border-gold/60 hover:text-accent disabled:opacity-50"
      >
        <Icon name="refresh" className="h-4 w-4" /> {t("regenerate")}
      </button>
      {open && (
        <Dialog title={t("regenerateLesson")} onClose={() => setOpen(false)}>
          <p className="text-sm text-soft">{t("regenerateExplainer")}</p>
          <textarea
            autoFocus
            value={brief}
            onChange={(e) => setBrief(e.target.value)}
            rows={5}
            maxLength={2000}
            placeholder={t("regeneratePlaceholder")}
            className="mt-3 w-full resize-none rounded-lg border border-line bg-card px-3 py-2 text-sm focus:border-gold focus:outline-none"
          />
          {refusal && <p className="mt-2 text-sm text-accent2">{refusal}</p>}
          <div className="mt-4 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-lg border border-line px-3 py-1.5 text-sm text-soft transition-colors hover:text-ink"
            >
              {t("cancel")}
            </button>
            <button
              type="button"
              onClick={() => void fire()}
              disabled={pending || brief.trim() === ""}
              className="rounded-lg bg-accent px-3 py-1.5 text-sm text-white transition-colors hover:bg-accent/90 disabled:opacity-60"
            >
              {pending ? t("starting") : t("regenerate")}
            </button>
          </div>
        </Dialog>
      )}
    </>
  );
}

function ReferenceView({
  refKey,
  topicSlug,
  canEdit,
  dir,
  contentLang,
}: {
  refKey: string;
  topicSlug: string;
  // Server per-Edition edit capability (ADR 0020). References are English-source
  // only, so the pencil is further gated to the source Edition below.
  canEdit: boolean;
  dir?: "ltr" | "rtl";
  contentLang?: string;
}) {
  const t = useTranslations("Artifact");
  const { theme } = useTheme();
  const lang = useEditionLang();
  const ref = useQuery(api.content.reader.getReference, { topicSlug, key: refKey, lang: lang ?? undefined });
  const header = useQuery(api.content.reader.courseHeader, { topicSlug, lang: lang ?? undefined });
  const html = useContentHtml(ref);
  // Resource links work inside a Reference body too (rich-media/11).
  const resources = useQuery(api.resources.listResources, { topicSlug });
  const editReference = useMutation(api.content.authoring.editReference);
  const editTranslatedReference = useMutation(api.content.authoring.editTranslatedReference);
  const [editing, setEditing] = useState(false);
  const cardTarget = useCardTarget(refKey);
  // Per-card share (reference-cards/03), only when the course has a public link. The
  // snippet points at the course's public `/share/<token>` page on its canonical host.
  const publicLink = header?.publicLink ?? null;
  const shareUrl = publicLink ? publicCourseUrl(publicLink.path, publicLink.tenantSlug) : null;
  const share = publicLink && shareUrl && header ? { courseTitle: header.title, url: shareUrl } : null;
  // Editable by the owner or by an Editor of the Edition being read: the
  // server's per-Edition `canEdit` is the whole gate, so an Editor of the Dutch
  // Edition may fix the Dutch glossary and no other Edition's.
  //
  // Until 2026-08-31 this also required the source Edition, which left a
  // translator able to correct every Lesson in their Edition but neither the
  // grammar sheet nor the glossary (editing-obviousness). The source patches the
  // `references` row (`editReference`); a translated Edition patches its own
  // `translations` row (`editTranslatedReference`), leaving the source alone,
  // exactly as the Lesson pair does. References are mutable (ADR 0003) and carry
  // no quiz, so neither save has a structure guard.
  // As in LessonView: the served Edition, not the URL's (editionToEdit).
  const editLang = editionToEdit(header?.lang, lang);
  const isSourceRef = editLang === "en";
  if (ref === undefined || html === undefined) return <ReaderSkeleton aside={false} />;
  if (ref === null) return <p className="text-soft">{t("referenceNotFound")}</p>;
  if (html === null) return <p className="text-soft">{t("referenceLoadError")}</p>;
  // Paid marketplace: References sit entirely past the free Preview, so a `preview`
  // caller gets the paygate here (the reader returns `locked` on a paid Edition).
  // A locked body is served as html:"" so the guards above pass to here.
  if (ref.locked) {
    return (
      <LockedPane title={ref.title}>
        <Paygate
          kind="reference"
          paywall={header?.paywall ?? null}
          topicSlug={topicSlug}
          lang={lang ?? "en"}
          checkoutHref={checkoutLink(topicSlug, lang ?? "en")}
        />
      </LockedPane>
    );
  }
  return (
    <div className="flex flex-col gap-0 md:h-full md:gap-3 md:overflow-y-auto">
      {/* Desktop only since 2026-09-18, with the lesson title bar it matched: on
          a phone this was a translucent sticky bar the reference scrolled under,
          repeating the `<h1>` the reference body opens with. */}
      <h2 className="hidden truncate text-lg font-semibold md:block">{ref.title}</h2>
      {/* References carry no dark CSS of their own, so themeCss injects the dark
          palette (ADR 0011) — the theme then flips them with the rest of the app.
          The Edit button rides over the body, always visible for whoever may edit
          the Edition being read, source or translated (unit 1, as on Lessons). */}
      <div className="relative shrink-0">
        <Frame html={html} withBridge={false} theme={theme} themeCss dir={dir} lang={contentLang} resources={resources} reference cardTarget={cardTarget} share={share} />
        {canEdit && (
          <button
            type="button"
            onClick={() => setEditing(true)}
            aria-label={t("editReference")}
            title={t("editReference")}
            className="absolute end-3 top-3 z-10 flex items-center gap-1.5 rounded-lg bg-accent px-2.5 py-1.5 text-sm font-medium text-white shadow-sm transition-colors hover:bg-accent/90"
          >
            <Icon name="edit" className="h-4 w-4" /> {t("edit")}
          </button>
        )}
      </div>
      {canEdit && editing && (
        <ContentEditor
          topicSlug={topicSlug}
          editionLang={editLang}
          html={html}
          theme={theme}
          themeCss
          dir={dir}
          lang={contentLang}
          label="reference"
          onClose={() => setEditing(false)}
          title={ref.title}
          commit={(storageId, title) =>
            isSourceRef
              ? editReference({ topicSlug, key: refKey, storageId, title })
              : editTranslatedReference({ topicSlug, key: refKey, lang: editLang, storageId, title })
          }
        />
      )}
    </div>
  );
}

// Ask the teacher a question and see the reply once answered (live). For a
// read-only Viewer the ask form is gone, but the owner's existing Questions and
// Replies stay visible (PRD story 21).
// `panel` is the desktop side column; `inline` sits at the end of the lesson on mobile.
function QuestionBox({
  topicSlug,
  lessonKey,
  variant = "panel",
  readOnly,
}: {
  topicSlug: string;
  lessonKey: string;
  variant?: "panel" | "inline";
  readOnly: boolean;
}) {
  const t = useTranslations("Artifact");
  const lang = useEditionLang();
  const questions = useQuery(api.capture.myQuestions, { topicSlug, lang: lang ?? undefined });
  const askQuestion = useMutation(api.capture.askQuestion);
  const [text, setText] = useState("");
  const [askError, setAskError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<{ text: string; reply: string } | null>(null);
  const mine = questions?.filter((q) => q.lessonKey === lessonKey) ?? [];

  return (
    <div
      className={
        variant === "inline"
          ? "rounded-xl border border-line bg-card p-4"
          : "flex h-full flex-col rounded-xl border border-line bg-card p-4"
      }
    >
      <h3 className="mb-2 text-sm font-semibold uppercase tracking-wider text-accent2">
        {readOnly ? t("questionsAndReplies") : t("askAboutLesson")}
      </h3>
      {!readOnly && (
        <form
          className="flex gap-2"
          onSubmit={async (e) => {
            e.preventDefault();
            const trimmed = text.trim();
            if (!trimmed) return;
            // The field clears only once the server has the question (fluid-interface
            // 01): clearing first lost the typed text on a refusal, and said nothing.
            try {
              await askQuestion({ topicSlug, lessonKey, text: trimmed });
              setText("");
              setAskError(null);
            } catch (e) {
              setAskError(refusalMessage(e, t("saveFailed")));
            }
          }}
        >
          <input value={text} onChange={(e) => { setText(e.target.value); setAskError(null); }} placeholder={t("questionPlaceholder")} className="min-w-0 flex-1 rounded-lg border border-line bg-card px-3 py-2 text-sm focus:border-gold focus:outline-none" />
          <button type="submit" className="rounded-lg bg-accent2 px-3 py-2 text-sm text-white hover:bg-accent2/90">{t("ask")}</button>
        </form>
      )}
      {askError && <p className="mt-2 text-xs text-danger">{askError}</p>}
      {readOnly && mine.length === 0 && <p className="text-sm text-soft">{t("noQuestions")}</p>}
      <ul className={`mt-3 flex flex-col gap-3 ${variant === "inline" ? "" : "min-h-0 flex-1 overflow-y-auto"}`}>
        {mine.map((q) => (
          <li key={q.id} className="text-sm">
            <p className="font-medium text-ink">{q.text}</p>
            {q.reply ? (
              <div className="mt-1.5 rounded-lg border-s-2 border-accent2 bg-hi px-3 py-2">
                <div className="mb-0.5 flex items-center justify-between gap-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-accent2">{t("teacher")}</p>
                  {variant === "panel" && (
                    <button
                      type="button"
                      onClick={() => setExpanded({ text: q.text, reply: q.reply! })}
                      className="shrink-0 rounded px-1.5 py-0.5 text-[11px] text-soft transition-colors hover:bg-card hover:text-accent"
                    >
                      {t("viewQa")}
                    </button>
                  )}
                </div>
                <Markdown source={q.reply} className="flex flex-col gap-2 text-sm leading-relaxed text-ink" />
              </div>
            ) : (
              <p className="mt-1 text-xs text-soft">{t("waitingReply")}</p>
            )}
          </li>
        ))}
      </ul>
      {expanded && <QaDialog question={expanded.text} reply={expanded.reply} onClose={() => setExpanded(null)} />}
    </div>
  );
}

// One Q&A opened in a comfortable reading width: the desktop ask column is only
// md:w-80, too narrow for long replies.
//
// **The `ponytail:` marker here said to extract if a third use appeared.** It
// had appeared: by 2026-09-08 there were five hand-rolled modal shells, not two.
// `Modal` in `./ui` is that extraction (ticket 39), and this is a caller of it
// with its own header, which is the only part that was ever specific to a Q&A.
function QaDialog({ question, reply, onClose }: { question: string; reply: string; onClose: () => void }) {
  const t = useTranslations("Artifact");
  return (
    <Modal onClose={onClose} shell="m-auto w-[92vw] max-w-2xl rounded-2xl bg-card">
      {(close) => (
        <>
          <div className="flex items-start justify-between gap-3 border-b border-line px-5 py-3">
            <h2 className="min-w-0 text-base font-semibold text-ink">{question}</h2>
            <button onClick={close} aria-label={t("close")} className="shrink-0 rounded-lg px-2 py-1 text-sm text-soft transition-colors hover:bg-hi hover:text-accent">
              ✕
            </button>
          </div>
          <div className="max-h-[80vh] overflow-y-auto px-6 py-5">
            <p className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-accent2">{t("teacher")}</p>
            <Markdown source={reply} className="flex flex-col gap-3 text-base leading-relaxed text-ink" />
          </div>
        </>
      )}
    </Modal>
  );
}
