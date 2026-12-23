// Message namespaces that only some routes render. The root layout leaves them out
// of the catalogue it ships in every page's HTML, and the routes that need them add
// them back with <RouteMessages>. Anything not listed here is available everywhere.
//
// `routeNamespaces.test.ts` walks the import graph of every route and fails when one
// can reach a namespace listed here without providing it, so a miss is a red test
// rather than a raw key on a learner's screen.
export const ROUTE_ONLY_NAMESPACES = [
  "CourseSettings",
  "Donate",
  "Editions",
  "Join",
  "Landing",
  "ManageDashboard",
  "ManageTranslators",
  "Poster",
  "Publish",
  "Redeem",
] as const;

export type RouteNamespace = (typeof ROUTE_ONLY_NAMESPACES)[number];

export function sharedMessages<T extends Record<string, unknown>>(all: T): Partial<T> {
  const routeOnly: readonly string[] = ROUTE_ONLY_NAMESPACES;
  return Object.fromEntries(Object.entries(all).filter(([ns]) => !routeOnly.includes(ns))) as Partial<T>;
}
