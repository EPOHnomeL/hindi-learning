import { fetchQuery } from "convex/nextjs";
import { headers } from "next/headers";
import { preload } from "react-dom";
import { guestArgs, guestScope, type GuestPreload, type GuestSource } from "~/app/_components/guestSource";
import { api } from "../../convex/_generated/api";

// Fetch what the Guest reader is about to subscribe to, so its first paint comes
// from the HTML instead of waiting for JS, the Convex socket and two queries in a
// row. The live subscription takes over when it lands, so a revoke still reaches
// the Guest. Both queries are the anonymous public ones, called with the client's
// own arguments and no credentials: the paygate and the allowlist are theirs.
//
// Called from layouts only. A layout does not re-run on a client navigation, so
// turning pages inside the reader never waits on this.
export async function preloadGuest(src: GuestSource, lessonKey: string | null): Promise<GuestPreload | undefined> {
  const args = guestArgs(src);
  try {
    const [course, lesson] = await Promise.all([
      fetchQuery(api.public.publicCourse, args),
      // Its own catch: a failed lesson read must not cost the shell its course.
      lessonKey
        ? fetchQuery(api.public.publicLesson, { ...args, key: lessonKey }).catch(() => undefined)
        : undefined,
    ]);
    // The body is a separate request the client only makes once it has rendered.
    // `anonymous` matches the reader's plain cross-origin `fetch`, without which
    // the browser would download it twice.
    if (lesson?.contentUrl) preload(lesson.contentUrl, { as: "fetch", crossOrigin: "anonymous" });
    return {
      scope: guestScope(src),
      course,
      lesson: lessonKey && lesson !== undefined ? { key: lessonKey, data: lesson } : undefined,
    };
  } catch (err) {
    // Best-effort: on a Convex error the reader falls back to its skeleton.
    console.error("preloadGuest: failed to preload the course bundle", err);
    return undefined;
  }
}

// The URL the middleware stamped on this request (`src/middleware.ts`): layouts
// are not given the path below them.
export async function requestUrl(): Promise<URL | null> {
  const url = (await headers()).get("x-url");
  return url && URL.canParse(url) ? new URL(url) : null;
}
