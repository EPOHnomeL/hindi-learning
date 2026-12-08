import { expect, test } from "vitest";
import { check } from "./lighthouse-check.mjs";

const budget = {
  preset: "mobile",
  tolerance: { performancePoints: 10, bytesPercent: 2 },
  urls: {
    "/": {
      categories: { performance: 71, accessibility: 100, "best-practices": 100, seo: 100 },
      bytes: { total: 500_000, script: 300_000 },
    },
  },
};

const row = (over: Record<string, unknown> = {}) => ({
  preset: "mobile",
  path: "/",
  finalUrl: "https://www.my-course.app/",
  median: { performance: 71, accessibility: 100, "best-practices": 100, seo: 100 },
  bytes: { total: 500_000, script: 300_000 },
  failing: [] as { category: string; id: string; title: string }[],
  topScripts: [{ url: "https://www.my-course.app/_next/static/chunks/a.js", transferSize: 90_000 }],
  ...over,
});
const summary = (r = row()) => ({ base: "https://www.my-course.app", rows: [r] });

test("the achieved floor passes", () => {
  expect(check(summary(), budget)).toEqual({ errors: [], warnings: [] });
});

test("a deterministic category below its floor fails, naming the URL, category and audit", () => {
  const { errors } = check(
    summary(
      row({
        median: { performance: 71, accessibility: 96, "best-practices": 100, seo: 100 },
        failing: [{ category: "accessibility", id: "button-name", title: "Buttons do not have an accessible name" }],
      }),
    ),
    budget,
  );
  expect(errors).toHaveLength(1);
  expect(errors[0]).toContain("https://www.my-course.app/");
  expect(errors[0]).toContain("accessibility 96 < 100");
  expect(errors[0]).toContain("button-name");
});

test("script bytes past the tolerance fail and name the largest scripts", () => {
  const { errors } = check(summary(row({ bytes: { total: 500_000, script: 306_001 } })), budget);
  expect(errors).toHaveLength(1);
  expect(errors[0]).toContain("script bytes 306,001 > 306,000");
  expect(errors[0]).toContain("resource-summary");
  expect(errors[0]).toContain("chunks/a.js");
});

test("bytes inside the tolerance pass", () => {
  expect(check(summary(row({ bytes: { total: 510_000, script: 306_000 } })), budget).errors).toEqual([]);
});

test("performance below floor minus tolerance only warns", () => {
  const r = check(summary(row({ median: { performance: 60, accessibility: 100, "best-practices": 100, seo: 100 } })), budget);
  expect(r.errors).toEqual([]);
  expect(r.warnings[0]).toContain("performance 60 < 61");
});

test("a budgeted URL missing from the run fails", () => {
  expect(check({ base: "x", rows: [] }, budget).errors[0]).toContain("not scored");
});
