// Holds the Lighthouse floor (lighthouse map, ticket 07).
//
//   node scripts/lighthouse-check.mjs [DIR] [--budget scripts/lighthouse-budget.json]
//
// Reads DIR/summary.json (written by `pnpm lighthouse`) and compares it with the
// committed budget. Exit 1 on an error, 0 otherwise.
//
// - Errors (the gate): accessibility, best practices or SEO below its floor, or a
//   URL's total or script transfer bytes more than `bytesPercent` over budget.
//   These did not move run to run (01: 40 runs; bytes 0.02%), so red is real.
// - Warnings (advisory): performance median below floor minus
//   `performancePoints`. 01 measured up to 17 points of run-to-run swing on mobile,
//   so a hard performance gate would go red on noise.
//
// Raising a floor or a byte budget is fine: edit the budget in the same commit,
// with the report it came from. Lowering one should say why in that commit.
import { appendFileSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const HARD = ["accessibility", "best-practices", "seo"];
const fmt = (n) => n.toLocaleString("en-US");

export function check(summary, budget) {
  const errors = [];
  const warnings = [];
  const tol = budget.tolerance;
  for (const [path, b] of Object.entries(budget.urls)) {
    const row = summary.rows.find((r) => r.preset === budget.preset && r.path === path);
    const where = `${budget.preset} ${row?.finalUrl ?? summary.base + path}`;
    if (!row) {
      errors.push(`${where}: not scored in this run`);
      continue;
    }
    for (const cat of HARD) {
      const got = row.median[cat];
      if (got >= b.categories[cat]) continue;
      const audits = row.failing.filter((f) => f.category === cat);
      errors.push(
        `${where}: ${cat} ${got} < ${b.categories[cat]}; failing audits: ` +
          (audits.length ? audits.map((a) => `${a.id} (${a.title})`).join(", ") : "none under 0.9, see the report"),
      );
    }
    const perfMin = b.categories.performance - tol.performancePoints;
    if (row.median.performance < perfMin) {
      const audits = row.failing.filter((f) => f.category === "performance").map((a) => a.id);
      warnings.push(
        `${where}: performance ${row.median.performance} < ${perfMin} (floor ${b.categories.performance} - ${tol.performancePoints}, advisory); failing audits: ${audits.join(", ") || "none"}`,
      );
    }
    for (const [kind, max] of Object.entries(b.bytes)) {
      const limit = Math.round(max * (1 + tol.bytesPercent / 100));
      const got = row.bytes[kind];
      if (got <= limit) continue;
      const top = (row.topScripts ?? []).map((s) => `${s.url} ${fmt(s.transferSize)}`).join(", ");
      errors.push(
        `${where}: ${kind} bytes ${fmt(got)} > ${fmt(limit)} (budget ${fmt(max)} + ${tol.bytesPercent}%); audit resource-summary; largest scripts: ${top}`,
      );
    }
  }
  return { errors, warnings };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const bi = args.indexOf("--budget");
  const budgetPath = bi === -1 ? "scripts/lighthouse-budget.json" : args[bi + 1];
  const dir = args.find((a, i) => !a.startsWith("--") && (bi === -1 || i !== bi + 1)) ?? ".lighthouse";
  const summary = JSON.parse(readFileSync(join(dir, "summary.json"), "utf8"));
  const budget = JSON.parse(readFileSync(budgetPath, "utf8"));
  const { errors, warnings } = check(summary, budget);
  const gh = process.env.GITHUB_ACTIONS === "true";
  for (const w of warnings) console.log(gh ? `::warning title=Lighthouse performance::${w}` : `WARN ${w}`);
  for (const e of errors) console.log(gh ? `::error title=Lighthouse floor::${e}` : `FAIL ${e}`);
  if (process.env.GITHUB_STEP_SUMMARY) {
    const lines = [
      errors.length ? "## Lighthouse floor: FAILED" : "## Lighthouse floor: held",
      "",
      ...errors.map((e) => `- FAIL ${e}`),
      ...warnings.map((w) => `- WARN ${w}`),
      "",
      readFileSync(join(dir, "summary.md"), "utf8"),
    ];
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, lines.join("\n") + "\n");
  }
  console.log(errors.length ? `\n${errors.length} floor(s) broken against ${budgetPath}` : `\nfloor held against ${budgetPath}`);
  process.exit(errors.length ? 1 : 0);
}
