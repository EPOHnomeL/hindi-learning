import { getFunctionName } from "convex/server";

// Names one query call the same way on the server (seed-server.ts) and in the
// browser (useQuery.tsx). Undefined arguments are dropped, as Convex drops them.
export function seedKey(query: Parameters<typeof getFunctionName>[0], args: Record<string, unknown> = {}): string {
  const sent = Object.keys(args)
    .filter((k) => args[k] !== undefined)
    .sort()
    .map((k) => [k, args[k]]);
  return `${getFunctionName(query)}${JSON.stringify(sent)}`;
}

/** Query results the server fetched with the page, by `seedKey`. */
export type Seeds = Record<string, unknown>;
