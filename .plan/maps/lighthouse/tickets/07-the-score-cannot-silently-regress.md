---
type: task
blocked_by: [02, 03, 04, 05, 06]
---
# The score cannot silently regress

## Question

A Lighthouse score is a snapshot, and the failure mode for this whole effort is not that
02 to 06 fail to work. It is that they work, and then eighteen months of ordinary feature
work walks the number back down, and nobody notices until someone runs an audit again.
This repo has been bitten by that shape of decay already: the 2026-09-09 performance scan
opens by saying the easy wins were already taken, and three of that map's own tickets had
gone stale against the tree by 2026-09-21.

So the last ticket is the guard: take whatever 02 to 06 actually achieved and make it the
floor.

What to get right rather than guess:

- **The floor is the achieved number, not an aspiration.** Read it out of the reports 02
  to 06 produced. A budget set above what the tree does is a permanently red check that
  everyone learns to ignore, which is worse than no check at all.
- **Noise is the whole engineering problem here.** Ticket 01 was asked to record how much
  the scores move across repeated runs of the same URL. That figure sets the tolerance,
  and if the spread is wide, a hard per-run gate is the wrong instrument. The map's
  `## Not yet specified` patch names this as genuinely undecided, and this ticket is
  where it gets decided; whatever is chosen, say why in the Answer.
- **Where it runs.** The score of record comes from production, `https://www.my-course.app`
  (the human's 2026-12-07 ruling, superseding the 2026-09-21 preview-URL ruling; see map
  Notes), so the check needs a deployed URL to exist before it can run. A post-deploy or
  scheduled run against production needs nothing new. A pre-merge gate on PRs would have
  to score the preview deploy, which sits behind Vercel SSO and needs a
  protection-bypass secret; deciding whether that is worth a standing credential is
  this ticket's call.
- **What it costs a contributor when it fires.** A failure has to name the URL, the
  category and the audit, or the next person just re-runs it and moves on. The report
  artefact matters as much as the pass or fail.
- **Budgets beyond the categories.** Lighthouse takes a `budget.json` for resource counts
  and byte weights. Ticket 02's First Load JS win is the one most likely to be eroded by
  an ordinary import, and a byte budget catches that earlier and more legibly than a
  Performance score does.

## Done when

- A committed budget records the scores and, where useful, the byte weights that 02 to 06
  achieved, with each number traceable to the report it came from.
- A change that regresses the landing page fails the check, demonstrated deliberately
  once on a throwaway branch and described in the Answer. Not asserted from the config.
- The failure output names the URL, the category and the failing audit.
- The Answer states what instrument was chosen (hard gate, advisory, or scheduled), the
  run-to-run tolerance it allows, and why, referring to the noise figure from 01.
- The map's `## Not yet specified` patch about what the floor should cost a contributor is
  removed in the same commit, since this ticket is its answer.

## Answer

Built 2026-12-08 in `3ef28a4`. **Decided by Jonathan in a grilling the same day, all three as
recommended:** a split gate, run by GitHub Actions after every production deploy, and no
pre-merge gate on PRs. The deliberate failure was measured on a local build, not on
production. The GitHub Actions path ran on 2026-12-08 after the push; see the first limit below.

**The instrument: a split gate, and why.** 01 measured the noise (2026-12-07): accessibility,
best practices and SEO did not move once across 40 runs, while mobile performance swung up to
17 points and desktop `/` 56, tracking host CPU load. The floor run below repeated it on
production: the three deterministic categories were 100 on all 20 runs, performance ranged
63 to 76 on `/` and 79 to 96 on `/terms`, and transfer bytes moved by under 0.02% (script on
`/`: 307,390 to 307,442 B across the 3 runs of `../assets/2026-12-08-03/`). So:

- **Hard fail** (the run goes red): accessibility, best practices or SEO below its floor on
  any of the four URLs, or a URL's total or script transfer bytes more than **2%** over budget.
  2% is about 100 times the measured byte noise, and on `/` it is about 6 KB of script, so
  the 28 KB Dashboard chunk that 02 took off the landing could not come back unseen.
- **Advisory** (a warning annotation, the run stays green): performance median more than
  **10 points** under its floor. A hard performance gate on a single runner would go red on
  noise, and a check everyone learns to re-run is worse than none (the Question's point).
  The byte budget is the performance guard that does not flake: it catches the ordinary
  import before it costs TBT.

**Where it runs.** `.github/workflows/lighthouse.yml`, the repo's first workflow (there was no
`.github/` and 0 Actions workflows before, checked 2026-12-08). It fires on the
`deployment_status` Vercel already posts to GitHub when a deploy succeeds with environment
`Production` (seen on `0b9af06` and `c96c57a`), weekly on Monday 04:17 UTC, and by hand with
an optional base URL. It scores `https://www.my-course.app` (never the deploy's own
`*.vercel.app` URL, which sits behind Vercel SSO), mobile preset, median of 3 runs, then runs
`node scripts/lighthouse-check.mjs` against the budget of the deployed commit. The repo is
public, so Actions minutes cost nothing and no credential was added. PageSpeed Insights was
not used: it is an outside service with an unpinned Lighthouse version.

**No PR gate, so no Vercel protection-bypass secret.** Most work commits straight to `main`,
so post-deploy catches a regression one deploy late at worst. Revisit if PRs (they do happen:
#133, #134, #137) become the normal path.

**The floor, and where each number comes from.** `scripts/lighthouse-budget.json`, every
number the achieved median of one run: production `0b9af06`, 2026-12-08T11:55Z, mobile, 5
runs per URL (`../assets/2026-12-08-07-floor/`, summary plus the median report per URL). Its
`source` field names that run.

| URL | Perf (warns under) | A11y / BP / SEO | Total bytes | Script bytes |
| --- | --- | --- | --- | --- |
| `/` | 67 (57) | 100 / 100 / 100 | 549,343 | 307,427 |
| `/terms` | 83 (73) | 100 / 100 / 100 | 384,402 | 270,964 |
| `/privacy` | 85 (75) | 100 / 100 / 100 | 384,683 | 270,970 |
| `/refunds` | 89 (79) | 100 / 100 / 100 | 381,928 | 270,962 |

Desktop is not gated: its deterministic categories match mobile exactly, and its performance
is the noisiest number 01 measured. Lighthouse's own `budget.json` was not used: Lighthouse
13.6.0's CLI has no budget flag (`cli-flags.js` has no match for "budget", checked
2026-12-08), so the byte budget is read from the `resource-summary` audit by our own check.
The harness now records transfer bytes per resource type and the five largest scripts in
every `summary.json`, and passes `--no-sandbox` to Chromium only when `CI` is set.

**What a contributor sees when it fires.** One line per broken floor, as a GitHub error
annotation and at the top of the job summary, followed by the full `summary.md`; every
report is uploaded as the run's artifact for 30 days. Raising a floor or a budget is an edit
to `scripts/lighthouse-budget.json` in the same commit, pointing `source` at the new run.

**The deliberate failure (measured, local build, not production).** A throwaway branch
`throwaway/lh07-regression-demo` (commit `3f7972c`, never pushed, deleted after) added to the
Landing an icon-only button with no accessible name and a static `qrcode` import
(`../assets/2026-12-08-07-demo/regression.diff`). Both builds ran with `next start -p 3100`
in a separate worktree, never port 3000. Local transfer sizes differ from Vercel's, so the
control build's own run set a local budget with the same tolerances
(`local-control-budget.json`), and the control passed it (exit 0). The regressed build
(First Load JS of `/` 278 to 287 kB) failed it, exit 1, output verbatim:

```
FAIL mobile http://localhost:3100/: accessibility 95 < 100; failing audits: button-name (Buttons do not have an accessible name)
FAIL mobile http://localhost:3100/: script bytes 308,759 > 305,380 (budget 299,392 + 2%); audit resource-summary; largest scripts: http://localhost:3100/_next/static/chunks/e9f7b18f-d96197391728d56b.js 89,333, [four more]
```

The other three URLs passed, and performance on `/` (median 61, warning line 56) did not
warn. Against production, the same check on the floor run exits 0. Six unit tests
(`scripts/lighthouse-check.test.ts`) cover pass, each failure kind, the tolerance edge, the
performance warning and a URL missing from the run.

**Known limits, not fixed.**

- **First GitHub Actions runs, 2026-12-08 (pushed with Jonathan's yes).** Run `48058390368`
  on `47f1a42` aborted before scoring: the signed-out guard looked for the h1 in the report,
  which is there only when the h1 is the LCP element, and on the runner the LCP element was
  the "What a lesson looks like" heading (its final screenshot showed the Landing). Fixed in
  `e85d620`: any Landing h1/h2 counts. Run `48059254315` on `e85d620` passed, floor held, in
  3.5 minutes end to end (2 m 41 s of scoring). Its mobile performance was 98 to 100 on
  every URL except one run of 69 on `/`: the runner is far quieter than the workstation that
  set the floor, so the performance floors are loose. Raising them from a few runner medians
  is a later call; they only warn either way.
- "Largest scripts" did not name the culprit in the demo: `qrcode` landed inside a page chunk
  outside the top five. For a byte failure, compare the run's chunk list with the floor run's
  reports in `../assets/2026-12-08-07-floor/mobile/`.
- A gate after deploy means a regression is already live when it goes red. That is the price
  of no bypass secret, chosen above.
- Tenant hosts are not gated; that fog patch on the map is still open.
