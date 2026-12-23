// @vitest-environment node
import { readdirSync, readFileSync, realpathSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { pathToFileURL } from "node:url";
import { describe, expect, it } from "vitest";

// Production formats messages compiled at build (`precompile` in next.config.js),
// while `pnpm dev` and every other test parse them at runtime. This compares the
// two for every message in every locale, so a string that would only come out
// wrong once deployed fails here first.

type Values = Record<string, unknown>;
type Node = { type: number; value: string; options?: Record<string, { value: Node[] }>; children?: Node[] };

// None of these are direct dependencies, so use the exact copies next-intl uses.
// next-intl and use-intl sit side by side in pnpm's store.
const store = dirname(realpathSync("node_modules/next-intl"));
const fromStore = createRequire(join(store, "use-intl", "index.js"));
async function load<T>(path: string): Promise<T> {
  return ((await import(pathToFileURL(path).href)) as { default: T }).default;
}
const compile = await load<(message: string) => unknown>(
  join(store, "@eloqnt/icu-minify/dist/esm/production/compile.js"),
);
const formatCompiled = await load<(k: string, m: unknown, v: Values, o: Values) => unknown>(
  join(store, "use-intl/dist/esm/production/format-message/format-only.js"),
);
const { IntlMessageFormat } = fromStore("intl-messageformat") as {
  IntlMessageFormat: new (message: string, locale: string) => { getAst(): Node[]; format(v: Values): unknown };
};

const formatters = {
  getNumberFormat: (l: string, o?: Intl.NumberFormatOptions) => new Intl.NumberFormat(l, o),
  getDateTimeFormat: (l: string, o?: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(l, o),
  getPluralRules: (l: string, o?: Intl.PluralRulesOptions) => new Intl.PluralRules(l, o),
};

const ARGUMENT = 1, NUMBER = 2, DATE = 3, TIME = 4, SELECT = 5, PLURAL = 6, TAG = 8;

/** Every set of values that reaches a different branch of the message. */
function samples(ast: Node[]): Values[] {
  const choices = new Map<string, unknown[]>();
  const walk = (nodes: Node[]) => {
    for (const n of nodes) {
      const add = (...v: unknown[]) => choices.set(n.value, [...(choices.get(n.value) ?? []), ...v]);
      if (n.type === ARGUMENT && !choices.has(n.value)) add("Ada");
      if (n.type === NUMBER) add(1234.5);
      if (n.type === DATE || n.type === TIME) add(new Date("2026-03-04T05:06:07Z"));
      if (n.type === SELECT) add(...Object.keys(n.options!));
      if (n.type === PLURAL) add(0, 1, 2, 5, 1_000_000);
      if (n.type === TAG) choices.set(n.value, [(c: unknown) => `<${[c].flat(9).join("")}>`]);
      for (const o of Object.values(n.options ?? {})) walk(o.value);
      walk(n.children ?? []);
    }
  };
  walk(ast);
  let sets: Values[] = [{}];
  for (const [name, values] of choices) {
    sets = sets.flatMap((s) => values.map((v) => ({ ...s, [name]: v })));
  }
  return sets;
}

const flatten = (node: object, prefix = ""): [string, string][] =>
  Object.entries(node).flatMap(([k, v]: [string, unknown]) =>
    typeof v === "string" ? [[prefix + k, v] as [string, string]] : flatten(v as object, `${prefix}${k}.`),
  );
const text = (out: unknown) => [out].flat(9).join("");

const locales = readdirSync("messages").filter((f) => f.endsWith(".json"));

describe("messages compiled at build read the same as messages parsed at runtime", () => {
  it.each(locales)("%s", (file) => {
    const locale = file.replace(".json", "");
    const messages = flatten(JSON.parse(readFileSync(join("messages", file), "utf8")) as object);
    expect(messages.length).toBeGreaterThan(100);
    const different: string[] = [];
    for (const [key, message] of messages) {
      const runtime = new IntlMessageFormat(message, locale);
      const compiled = compile(message);
      for (const values of samples(runtime.getAst())) {
        const want = text(runtime.format(values));
        const got = text(formatCompiled(key, compiled, values, { locale, formatters, timeZone: undefined }));
        if (want !== got) different.push(`${key}: ${want} | ${got}`);
      }
    }
    expect(different).toEqual([]);
  });
});
