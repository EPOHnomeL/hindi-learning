"use client";

import { useEffect, useState } from "react";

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
