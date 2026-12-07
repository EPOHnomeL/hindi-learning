/// <reference types="vite/client" />
import { describe, expect, it } from "vitest";

// A rich-text tag in a catalogue usually becomes a link, and a link that reads
// "click here" says nothing on its own: Lighthouse fails `link-text` on it (lighthouse
// ticket 05, measured on `/` 2026-12-07) and a screen reader listing links reads it
// out of context. The English list is Lighthouse's; the others are the same phrase in
// each locale we ship.
const GENERIC = [
  "click here", "here", "click", "more", "learn more", "read more",
  "klik hier", "hier",
  "haz clic aquí", "aquí",
  "cliquez ici", "ici",
  "यहाँ क्लिक करें", "यहाँ",
  "یہاں کلک کریں", "یہاں",
];

const files = import.meta.glob("./*.json", { eager: true }) as Record<
  string,
  { default: Record<string, unknown> }
>;

function leaves(obj: Record<string, unknown>, prefix = ""): [string, string][] {
  return Object.entries(obj).flatMap(([k, v]) => {
    const path = prefix ? `${prefix}.${k}` : k;
    if (v !== null && typeof v === "object") return leaves(v as Record<string, unknown>, path);
    return typeof v === "string" ? [[path, v] as [string, string]] : [];
  });
}

describe("rich-text link labels", () => {
  for (const [file, mod] of Object.entries(files)) {
    it(`${file} has no generic link text`, () => {
      const bad = leaves(mod.default).flatMap(([path, s]) =>
        [...s.matchAll(/<(\w+)>([^<]*)<\/\1>/g)]
          .filter((m) => GENERIC.includes(m[2]!.trim().toLowerCase()))
          .map((m) => `${path}: "${m[2]}"`),
      );
      expect(bad).toEqual([]);
    });
  }
});
