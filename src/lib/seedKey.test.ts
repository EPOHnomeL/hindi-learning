import { describe, expect, it } from "vitest";
import { api } from "../../convex/_generated/api";
import { seedKey } from "./seedKey";

describe("seedKey", () => {
  const { getLesson, listLessons } = api.content.reader;

  it("matches however the arguments are written", () => {
    const key = seedKey(getLesson, { topicSlug: "a", key: "1", lang: undefined });
    expect(seedKey(getLesson, { key: "1", topicSlug: "a" })).toBe(key);
  });

  it("keeps different questions apart", () => {
    const keys = [
      seedKey(listLessons, { topicSlug: "a" }),
      seedKey(listLessons, { topicSlug: "b" }),
      seedKey(listLessons, { topicSlug: "a", lang: "en" }),
      seedKey(api.content.reader.listReferences, { topicSlug: "a" }),
    ];
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("reads no arguments and empty arguments as the same", () => {
    expect(seedKey(api.users.me)).toBe(seedKey(api.users.me, {}));
  });
});
