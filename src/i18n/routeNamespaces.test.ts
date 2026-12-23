import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { posix } from "node:path";
import { describe, expect, it } from "vitest";
import en from "../../messages/en.json";
import { ROUTE_ONLY_NAMESPACES, sharedMessages } from "./routeNamespaces";

const routeOnly: readonly string[] = ROUTE_ONLY_NAMESPACES;
const read = (file: string) => readFileSync(file, "utf8");

function resolve(from: string, spec: string): string | null {
  const base = spec.startsWith("~/")
    ? `src/${spec.slice(2)}`
    : spec.startsWith(".")
      ? posix.join(posix.dirname(from), spec)
      : null;
  if (!base?.startsWith("src/")) return null;
  return ["", ".ts", ".tsx"].map((ext) => base + ext).find((f) => existsSync(f) && statSync(f).isFile()) ?? null;
}

// Every module a file can load, dynamic imports included.
function reachable(file: string, seen = new Set<string>()): Set<string> {
  if (seen.has(file)) return seen;
  seen.add(file);
  for (const m of read(file).matchAll(/(?:\bfrom\s+|\bimport\s*\(\s*|\bimport\s+)["']([^"']+)["']/g)) {
    const next = resolve(file, m[1]!);
    if (next) reachable(next, seen);
  }
  return seen;
}

const used = (file: string) =>
  [...reachable(file)].flatMap((f) =>
    [...read(f).matchAll(/(?:useTranslations|getTranslations)\(\s*["'](\w+)/g)].map((m) => m[1]!),
  );

// What a file adds for the tree below it: <RouteMessages ns={[...]}>, or the
// poster's own provider, which replaces the catalogue with its single namespace.
const provided = (file: string) => [
  ...[...read(file).matchAll(/<RouteMessages\s+ns=\{\[([^\]]*)\]\}/g)].flatMap((m) =>
    [...m[1]!.matchAll(/"(\w+)"/g)].map((n) => n[1]!),
  ),
  ...(read(file).includes("messages={{ Poster:") ? ["Poster"] : []),
];

function entries(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory()
      ? entries(`${dir}/${e.name}`)
      : /^(page|layout|loading)\.tsx$/.test(e.name)
        ? [`${dir}/${e.name}`]
        : [],
  );
}

// The entry itself plus every layout above it.
function chain(entry: string): string[] {
  const files = [entry];
  for (let dir = posix.dirname(entry); dir.startsWith("src/app"); dir = posix.dirname(dir)) {
    if (existsSync(`${dir}/layout.tsx`)) files.push(`${dir}/layout.tsx`);
  }
  return files;
}

describe("route-only message namespaces", () => {
  const routes = entries("src/app");

  it("finds the routes", () => expect(routes.length).toBeGreaterThan(20));

  it.each(routes)("%s provides every route-only namespace it can render", (route) => {
    const available = new Set(chain(route).flatMap(provided));
    const missing = [...new Set(used(route))].filter((ns) => routeOnly.includes(ns) && !available.has(ns));
    expect(missing).toEqual([]);
  });

  it("names real namespaces, and leaves the rest shared", () => {
    expect(routeOnly.filter((ns) => !(ns in en))).toEqual([]);
    expect(Object.keys(sharedMessages(en)).sort()).toEqual(
      Object.keys(en).filter((ns) => !routeOnly.includes(ns)).sort(),
    );
  });
});
