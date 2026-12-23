"use client";

import { useConvexAuth } from "convex/react";
import { useQuery as useLiveQuery } from "convex-helpers/react/cache";
import { createContext, type ReactNode, useContext, useEffect, useRef, useState } from "react";
import { type Seeds, seedKey } from "./seedKey";

const SeedContext = createContext<Map<string, unknown> | null>(null);

// Seeds whose screen has gone. The same object can be handed over again, by the
// router's cache or by a sign-out and sign-in on one page, and by then it is an
// old answer, possibly another person's.
const spent = new WeakSet<Seeds>();

// Holds what the server fetched with the page (seed-server.ts), for the document
// load only: each entry goes as soon as its live answer arrives, and all of them
// go when this unmounts, which a sign-out does.
export function SeedProvider({ seeds, children }: { seeds?: Seeds; children: ReactNode }) {
  const [map] = useState(() => new Map(Object.entries(seeds && !spent.has(seeds) ? seeds : {})));
  useEffect(
    () => () => {
      if (seeds) spent.add(seeds);
    },
    [seeds],
  );
  return <SeedContext.Provider value={map}>{children}</SeedContext.Provider>;
}

// The app's `useQuery` (2026-12-23): the cached live subscription, answering with
// the server's copy until the first live result lands. Outside a SeedProvider, or
// for a query the server did not fetch, it is exactly the cached `useQuery`.
export const useQuery: typeof useLiveQuery = (query, ...queryArgs) => {
  const live = useLiveQuery(query, ...queryArgs);
  const map = useContext(SeedContext);
  const args = queryArgs[0];
  const key = map && args !== "skip" ? seedKey(query, args) : null;
  const landed = live !== undefined;
  useEffect(() => {
    if (landed && key) map?.delete(key);
  }, [landed, key, map]);
  return landed || !key ? live : (map?.get(key) as typeof live);
};

// What an auth-gated screen should draw. Before the browser has confirmed the
// session the answer comes from the request: no auth cookie means signed out, and
// seeds mean the server has just used the session successfully. After someone has
// signed in or out the request is out of date, so neither hint counts again.
export function useAuthGate({ signedOut, seeded }: { signedOut: boolean; seeded: boolean }): "in" | "out" | "wait" {
  const { isLoading, isAuthenticated } = useConvexAuth();
  const wasIn = useRef(false);
  const wasOut = useRef(false);
  if (isAuthenticated) wasIn.current = true;
  else if (!isLoading) wasOut.current = true;
  if (isAuthenticated) return "in";
  if (!isLoading) return "out";
  if (signedOut) return wasIn.current ? "wait" : "out";
  return seeded && !wasIn.current && !wasOut.current ? "in" : "wait";
}
