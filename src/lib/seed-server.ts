import { convexAuthNextjsToken } from "@convex-dev/auth/nextjs/server";
import { fetchQuery } from "convex/nextjs";
import type { FunctionReference, FunctionReturnType } from "convex/server";
import { headers } from "next/headers";
import { preload } from "react-dom";
import { guestRoute } from "~/app/_components/guestSource";
import { api } from "../../convex/_generated/api";
import { requestUrl } from "./guestPreload";
import { type Seeds, seedKey } from "./seedKey";
import { getTenantSlug } from "./tenant-server";

// Fetch what a signed-in screen is about to subscribe to, so it is drawn in the
// HTML (2026-12-23). Without this a cold load waited, in order, for JS, the Convex
// socket, the auth check and then the queries: about 2 s for the dashboard on a
// fast connection, with the HTML there after 0.1 s.
//
// Every query runs with the reader's own token, so the access rules are the ones
// the live subscription gets. The live results replace these when they land
// (useQuery.tsx).

// A slow Convex must not hold the page: whatever has not answered by then is left
// to the live subscription, which is how all of it used to arrive.
const DEADLINE_MS = 1000;

type Fetch = <Q extends FunctionReference<"query">>(q: Q, args: Q["_args"]) => Promise<FunctionReturnType<Q> | undefined>;

async function collect(ask: (fetch: Fetch) => Promise<unknown>[]): Promise<Seeds | undefined> {
  // Page loads only. A client navigation or a prefetch renders these same routes
  // on the server, but that browser already holds a live connection.
  if ((await headers()).get("sec-fetch-mode") !== "navigate") return undefined;
  const token = await convexAuthNextjsToken();
  if (!token) return undefined;

  const seeds: Seeds = {};
  let open = true;
  const run: Fetch = async (query, args) => {
    try {
      const value = await fetchQuery(query, args, { token });
      if (open) seeds[seedKey(query, args)] = value;
      return value;
    } catch {
      // Left to the live subscription, which reports its own failure.
      return undefined;
    }
  };
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise((resolve) => (timer = setTimeout(resolve, DEADLINE_MS)));
  await Promise.race([Promise.all(ask(run)), deadline]);
  clearTimeout(timer);
  open = false;
  return Object.keys(seeds).length > 0 ? seeds : undefined;
}

export async function seedDashboard(): Promise<Seeds | undefined> {
  const tenantSlug = await getTenantSlug();
  return collect((f) => [
    f(api.content.reader.dashboard, {}),
    f(api.whitelist.myAdminScope, {}),
    f(api.whitelist.amIAllowlisted, {}),
    f(api.shares.listSharedTopics, {}),
    f(api.market.myPurchases, {}),
    f(api.eft.myPendingIntents, {}),
    f(api.catalogue.list, { tenantSlug }),
  ]);
}

// The (app) routes. Called from their layout, which does not re-run on a client
// navigation. Routes not named here load as they always have.
export async function seedAppRoute(): Promise<Seeds | undefined> {
  const url = await requestUrl();
  if (!url) return undefined;
  if (url.pathname === "/settings") {
    return collect((f) => [f(api.users.me, {}), f(api.accessCodes.mySeat, {})]);
  }

  const managed = /^\/courses\/([^/]+)\/manage$/.exec(url.pathname)?.[1];
  const route = managed ? null : guestRoute(url.pathname);
  const topicSlug = managed ? decodeURIComponent(managed) : route?.slug;
  if (!topicSlug) return undefined;
  // The reader's only source of the Edition language is this same parameter
  // (useEditionLang), so the arguments cannot disagree with the browser's.
  const lang = url.searchParams.get("lang") || undefined;
  return collect((f) => {
    const asked: Promise<unknown>[] = [
      f(api.content.reader.courseHeader, { topicSlug, lang }),
      f(api.content.reader.listLessons, { topicSlug, lang }),
      f(api.content.reader.listReferences, { topicSlug, lang }),
      f(api.capture.myProgress, { topicSlug }),
      f(api.resources.listResources, { topicSlug }),
    ];
    if (managed) {
      asked.push(f(api.translate.editions, { topicSlug }), f(api.market.editionPricing, { topicSlug }));
    }
    if (route?.kind === "lesson") {
      asked.push(f(api.content.reader.getLesson, { topicSlug, key: route.key, lang }).then(preloadBody));
    }
    if (route?.kind === "reference") {
      asked.push(f(api.content.reader.getReference, { topicSlug, key: route.key, lang }).then(preloadBody));
    }
    return asked;
  });
}

// The body is a separate request the reader only makes once it has rendered.
// `anonymous` matches its plain cross-origin `fetch` (see guestPreload.ts).
function preloadBody(item: { contentUrl?: string } | null | undefined) {
  if (item?.contentUrl) preload(item.contentUrl, { as: "fetch", crossOrigin: "anonymous" });
}
