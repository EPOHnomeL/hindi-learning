import { expect, test } from "vitest";
import { parseCarry } from "./guestCarry";

const now = 1_800_000_000_000;
const note = (over: object = {}) => JSON.stringify({ slug: "intro", lang: "en", at: "0008", done: ["0001", "0002"], ts: now - 1000, ...over });

test("a fresh note parses", () => {
  expect(parseCarry(note(), now)).toEqual({ slug: "intro", lang: "en", at: "0008", done: ["0001", "0002"], ts: now - 1000 });
});

test("a missing, garbled, stale or future note is ignored", () => {
  expect(parseCarry(null, now)).toBeNull();
  expect(parseCarry("{not json", now)).toBeNull();
  expect(parseCarry(note({ slug: 3 }), now)).toBeNull();
  expect(parseCarry(note({ ts: now - 25 * 60 * 60 * 1000 }), now)).toBeNull();
  expect(parseCarry(note({ ts: now + 60_000 }), now)).toBeNull();
});

test("non-string lesson keys are dropped, not trusted", () => {
  expect(parseCarry(note({ done: ["0001", 7, null] }), now)?.done).toEqual(["0001"]);
  expect(parseCarry(note({ done: "0001" }), now)?.done).toEqual([]);
});
