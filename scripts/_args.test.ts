import { expect, test } from "vitest";
import { flag, positionals } from "./_args";

const argv = (...args: string[]) => ["node", "script.ts", ...args];

test("flag reads the value after its name", () => {
  expect(flag("--lang", argv("--lang", "ur", "--prod"))).toBe("ur");
});

test("flag is undefined when absent, last, or followed by another flag", () => {
  expect(flag("--lang", argv("--prod"))).toBeUndefined();
  expect(flag("--lang", argv("--lang"))).toBeUndefined();
  expect(flag("--lang", argv("--lang", "--prod"))).toBeUndefined();
});

test("positionals drops --prod and each value flag with its value, wherever they sit", () => {
  expect(positionals(["--estimate"], argv("published", "--estimate", "12", "hindi", "--prod"))).toEqual(["published", "hindi"]);
  expect(positionals(["--image", "--glyph"], argv("--image", "--glyph", "x", "hindi"))).toEqual(["hindi"]);
});

test("a positional that equals a flag's value survives", () => {
  expect(positionals(["--estimate"], argv("failed", "hindi", "12", "--estimate", "12"))).toEqual(["failed", "hindi", "12"]);
});

test("an unknown flag is left for the script to refuse", () => {
  expect(positionals([], argv("--lang", "ur"))).toEqual(["--lang", "ur"]);
});
