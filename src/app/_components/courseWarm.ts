import type { ConvexReactClient } from "convex/react";
import type { FunctionReference, FunctionReturnType } from "convex/server";
import { api } from "../../../convex/_generated/api";
import { openingLang, resumeLessonKey } from "./readerDerive";
import { warmContent } from "./contentCache";

// Start loading a screen when the learner reaches for its link (pointer over it, or
// a finger down on it), not once the screen has rendered and asked (2026-12-23).
// The screen subscribes to the same queries, so it finds the answers waiting, or
// at least already on their way. Nothing here is needed for correctness.

// Long enough for a tap to land and its screen to take over the subscription.
const HOLD_MS = 30_000;

function hold<Q extends FunctionReference<"query">>(
  convex: ConvexReactClient,
  query: Q,
  args: Q["_args"],
  then?: (value: FunctionReturnType<Q>) => void,
) {
  const watch = convex.watchQuery(query, args);
  const read = () => {
    if (!then) return;
    try {
      const value = watch.localQueryResult();
      if (value !== undefined) then(value);
    } catch {
      /* the screen itself reports a failed query */
    }
  };
  const release = watch.onUpdate(read);
  read();
  setTimeout(release, HOLD_MS);
}

export function warmLesson(convex: ConvexReactClient, topicSlug: string, key: string, lang?: string) {
  hold(convex, api.content.reader.getLesson, { topicSlug, key, lang }, (l) => warmContent(l?.contentUrl));
}

export function warmReference(convex: ConvexReactClient, topicSlug: string, key: string, lang?: string) {
  hold(convex, api.content.reader.getReference, { topicSlug, key, lang }, (r) => warmContent(r?.contentUrl));
}

// Everything CourseShell asks for, then the lesson the course index will open.
export function warmCourse(convex: ConvexReactClient, topicSlug: string, lang: string | undefined, locale: string) {
  type Lessons = FunctionReturnType<typeof api.content.reader.listLessons>;
  let lessons: Lessons | undefined;
  let header: FunctionReturnType<typeof api.content.reader.courseHeader> | undefined;
  let progress: FunctionReturnType<typeof api.capture.myProgress> | undefined;
  let done = false;
  const next = () => {
    if (done || !lessons || header === undefined || !progress) return;
    done = true;
    const key = resumeLessonKey(lessons, progress);
    if (!key) return;
    const opening = openingLang(lang ?? null, locale, header) ?? undefined;
    // The index forwards into another Edition than it was asked for: the shell
    // asks for that one's lists again.
    if (opening !== lang) shell(opening);
    warmLesson(convex, topicSlug, key, opening);
  };
  const shell = (l: string | undefined, on = false) => {
    hold(convex, api.content.reader.listLessons, { topicSlug, lang: l }, on ? (v) => ((lessons = v), next()) : undefined);
    hold(convex, api.content.reader.courseHeader, { topicSlug, lang: l }, on ? (v) => ((header = v), next()) : undefined);
    hold(convex, api.content.reader.listReferences, { topicSlug, lang: l });
  };
  shell(lang, true);
  hold(convex, api.capture.myProgress, { topicSlug }, (v) => ((progress = v), next()));
  hold(convex, api.resources.listResources, { topicSlug });
}
