// Lighthouse harness for the four ungated URLs (lighthouse map, ticket 01).
//
//   pnpm lighthouse <baseUrl> [--runs N] [--out DIR] [--preset mobile|desktop|both]
//
// Runs Lighthouse's CLI in Playwright's Chromium (already on disk, no second
// browser), each run in a fresh temp profile, so no cookie and no session ever
// reaches a run. Before scoring, it loads `/` in a fresh Playwright context and
// refuses to go on unless the signed-out Landing rendered: signed in, `/` is the
// Dashboard at the same URL and a score would describe the wrong page.
// Never touches localhost:3000 unless you pass it as the base URL.
//
// Writes every report to DIR/<preset>/<slug>-<run>.json, plus DIR/summary.json
// and DIR/summary.md (median score per category, min-max spread across runs,
// failing audits of the median run).
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { chromium } from "playwright";

const PATHS = ["/", "/terms", "/privacy", "/refunds"];
const CATS = ["performance", "accessibility", "best-practices", "seo"];
const METRICS = [
  "first-contentful-paint",
  "largest-contentful-paint",
  "total-blocking-time",
  "cumulative-layout-shift",
  "speed-index",
  "server-response-time",
];

const args = process.argv.slice(2);
const flag = (name, dflt) => {
  const i = args.indexOf(`--${name}`);
  return i === -1 ? dflt : args[i + 1];
};
const base = args.find((a) => /^https?:\/\//.test(a))?.replace(/\/$/, "");
if (!base) {
  console.error("usage: pnpm lighthouse <baseUrl> [--runs 5] [--out .lighthouse] [--preset both]");
  process.exit(2);
}
const runs = Number(flag("runs", "5"));
const out = resolve(flag("out", ".lighthouse"));
const presetArg = flag("preset", "both");
const presets = presetArg === "both" ? ["mobile", "desktop"] : [presetArg];
const chromePath = chromium.executablePath();
const lhCli = resolve("node_modules/lighthouse/cli/index.js");
const lhVersion = JSON.parse(readFileSync(resolve("node_modules/lighthouse/package.json"), "utf8")).version;

// 1. Signed out means signed out: a fresh context has no cookies, and the
//    Landing's #get-started section only renders under <Unauthenticated>.
//    One of its h1/h2 headings is then looked for in every `/` report (as a
//    node label, usually the LCP element's), so Lighthouse's own run is checked
//    too. Any heading, not just the h1: on GitHub's runner the LCP element is
//    "What a lesson looks like", and the h1 appears nowhere in the report.
let landingHeadings;
{
  const browser = await chromium.launch({ executablePath: chromePath });
  const ctx = await browser.newContext();
  if ((await ctx.cookies()).length) throw new Error("fresh context carried cookies");
  const page = await ctx.newPage();
  await page.goto(`${base}/`, { waitUntil: "load" });
  await page.waitForSelector("section#get-started", { timeout: 30000 }).catch(() => {
    throw new Error(`${base}/ did not render the signed-out Landing (no section#get-started)`);
  });
  landingHeadings = (await page.locator("h1, h2").allInnerTexts()).map((t) => t.trim()).filter(Boolean);
  console.log(`landing check: ${page.url()} rendered section#get-started, h1 "${landingHeadings[0]}"`);
  await browser.close();
}

// 2. Lighthouse, N runs per URL per preset.
const slug = (p) => (p === "/" ? "home" : p.slice(1).replace(/\//g, "-"));
const results = [];
for (const preset of presets) {
  mkdirSync(join(out, preset), { recursive: true });
  for (const p of PATHS) {
    for (let r = 1; r <= runs; r++) {
      const file = join(out, preset, `${slug(p)}-${r}.json`);
      const cli = [
        lhCli,
        `${base}${p}`,
        "--output=json",
        `--output-path=${file}`,
        `--chrome-path=${chromePath}`,
        // GitHub's Ubuntu runners block Chromium's user-namespace sandbox.
        `--chrome-flags=--headless=new${process.env.CI ? " --no-sandbox" : ""}`,
        "--quiet",
      ];
      if (preset === "desktop") cli.push("--preset=desktop");
      spawnSync(process.execPath, cli, { stdio: "inherit" });
      // chrome-launcher's temp-profile cleanup can EPERM on Windows after the
      // report is written, so judge the run by its report, not its exit code.
      if (!existsSync(file)) throw new Error(`no report for ${preset} ${p} run ${r}`);
      const lhr = JSON.parse(readFileSync(file, "utf8"));
      if (lhr.runtimeError) throw new Error(`${preset} ${p} run ${r}: ${lhr.runtimeError.message}`);
      const report = JSON.stringify(lhr);
      if (p === "/" && !landingHeadings.some((h) => report.includes(JSON.stringify(h).slice(1, 21))))
        throw new Error(`${preset} / run ${r}: report contains no Landing heading, so it scored another page`);
      const scores = Object.fromEntries(CATS.map((c) => [c, Math.round(lhr.categories[c].score * 100)]));
      // Transfer bytes per resource type (ticket 07's byte budget reads total and script).
      const bytes = Object.fromEntries(
        (lhr.audits["resource-summary"]?.details?.items ?? []).map((i) => [i.resourceType, i.transferSize]),
      );
      console.log(`${preset} ${p} run ${r}: ${CATS.map((c) => scores[c]).join(" / ")}`);
      results.push({ preset, path: p, run: r, file, lhr, scores, bytes });
    }
  }
}

// 3. Summarise: median per category, spread, failing audits of the median run.
const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
const summary = { base, lighthouse: lhVersion, chromium: chromePath, runs, measuredAt: new Date().toISOString(), rows: [] };
for (const preset of presets) {
  for (const p of PATHS) {
    const rs = results.filter((x) => x.preset === preset && x.path === p);
    const med = Object.fromEntries(CATS.map((c) => [c, median(rs.map((x) => x.scores[c]))]));
    const spread = Object.fromEntries(
      CATS.map((c) => [c, [Math.min(...rs.map((x) => x.scores[c])), Math.max(...rs.map((x) => x.scores[c]))]]),
    );
    // The run whose performance score is the median stands for the URL.
    const rep = rs.find((x) => x.scores.performance === med.performance);
    const { lhr } = rep;
    const metrics = Object.fromEntries(METRICS.map((m) => [m, lhr.audits[m]?.displayValue ?? null]));
    const failing = Object.entries(lhr.categories).flatMap(([cat, c]) =>
      c.auditRefs
        .map((ref) => lhr.audits[ref.id])
        .filter((a) => a && a.score !== null && a.score < 0.9 && !["manual", "notApplicable", "informative"].includes(a.scoreDisplayMode))
        .map((a) => ({ category: cat, id: a.id, title: a.title, score: a.score, displayValue: a.displayValue ?? null })),
    );
    const bytes = Object.fromEntries(Object.keys(rep.bytes).map((k) => [k, median(rs.map((x) => x.bytes[k] ?? 0))]));
    const topScripts = (lhr.audits["network-requests"]?.details?.items ?? [])
      .filter((i) => i.resourceType === "Script")
      .sort((a, b) => b.transferSize - a.transferSize)
      .slice(0, 5)
      .map((i) => ({ url: i.url, transferSize: i.transferSize }));
    summary.rows.push({ preset, path: p, benchmarkIndex: lhr.environment.benchmarkIndex, median: med, spread, medianRun: rep.run, finalUrl: lhr.finalDisplayedUrl, metrics, bytes, topScripts, failing });
  }
}
writeFileSync(join(out, "summary.json"), JSON.stringify(summary, null, 2) + "\n");

const md = [
  `# Lighthouse ${lhVersion}: ${base}`,
  "",
  `Measured ${summary.measuredAt}, ${runs} runs per URL per preset, Playwright Chromium.`,
  "Scores are the median run; brackets are min-max across runs.",
  "",
  "| preset | path | performance | accessibility | best-practices | seo |",
  "| --- | --- | --- | --- | --- | --- |",
  ...summary.rows.map(
    (r) =>
      `| ${r.preset} | \`${r.path}\` | ${CATS.map((c) => `${r.median[c]} (${r.spread[c][0]}-${r.spread[c][1]})`).join(" | ")} |`,
  ),
  "",
  ...summary.rows.flatMap((r) => [
    `## ${r.preset} \`${r.path}\` (median run ${r.medianRun})`,
    "",
    `Host CPU benchmarkIndex ${r.benchmarkIndex}. Metrics: ${METRICS.map((m) => `${m} ${r.metrics[m]}`).join(", ")}.`,
    "",
    `Transfer bytes (median): total ${r.bytes.total}, script ${r.bytes.script}, font ${r.bytes.font}, document ${r.bytes.document}, image ${r.bytes.image}, third-party ${r.bytes["third-party"]}.`,
    "",
    ...(r.failing.length
      ? r.failing.map((f) => `- ${f.category}: \`${f.id}\` ${f.title}${f.displayValue ? ` (${f.displayValue})` : ""}`)
      : ["- no failing audits"]),
    "",
  ]),
].join("\n");
writeFileSync(join(out, "summary.md"), md);
console.log(`\nwrote ${join(out, "summary.md")}`);
