# Lighthouse 13.6.0: http://localhost:3100

Measured 2026-12-08T12:06:49.713Z, 3 runs per URL per preset, Playwright Chromium.
Scores are the median run; brackets are min-max across runs.

| preset | path | performance | accessibility | best-practices | seo |
| --- | --- | --- | --- | --- | --- |
| mobile | `/` | 61 (58-62) | 95 (95-95) | 100 (100-100) | 100 (100-100) |
| mobile | `/terms` | 81 (78-87) | 100 (100-100) | 100 (100-100) | 100 (100-100) |
| mobile | `/privacy` | 99 (97-99) | 100 (100-100) | 100 (100-100) | 100 (100-100) |
| mobile | `/refunds` | 96 (92-98) | 100 (100-100) | 100 (100-100) | 100 (100-100) |

## mobile `/` (median run 1)

Host CPU benchmarkIndex 1401.5. Metrics: first-contentful-paint 1.2 s, largest-contentful-paint 4.5 s, total-blocking-time 1,050 ms, cumulative-layout-shift 0, speed-index 2.4 s, server-response-time Root document took 60 ms.

Transfer bytes (median): total 536941, script 308759, font 173946, document 29343, image 0, third-party 0.

- performance: `largest-contentful-paint` Largest Contentful Paint (4.5 s)
- performance: `total-blocking-time` Total Blocking Time (1,050 ms)
- performance: `forced-reflow-insight` Forced reflow
- performance: `legacy-javascript-insight` Legacy JavaScript (Est savings of 20 KiB)
- performance: `network-dependency-tree-insight` Network dependency tree
- performance: `render-blocking-insight` Render-blocking requests (Est savings of 450 ms)
- performance: `interactive` Time to Interactive (4.5 s)
- performance: `max-potential-fid` Max Potential First Input Delay (550 ms)
- performance: `unused-javascript` Reduce unused JavaScript (Est savings of 97 KiB)
- performance: `mainthread-work-breakdown` Minimize main-thread work (3.8 s)
- performance: `bf-cache` Page prevented back/forward cache restoration (3 failure reasons)
- accessibility: `button-name` Buttons do not have an accessible name
- agentic-browsing: `agent-accessibility-tree` Accessibility tree is not well-formed

## mobile `/terms` (median run 1)

Host CPU benchmarkIndex 875.5. Metrics: first-contentful-paint 1.2 s, largest-contentful-paint 1.2 s, total-blocking-time 810 ms, cumulative-layout-shift 0.001, speed-index 1.2 s, server-response-time Root document took 50 ms.

Transfer bytes (median): total 351486, script 264243, font 29792, document 31021, image 0, third-party 0.

- performance: `total-blocking-time` Total Blocking Time (810 ms)
- performance: `legacy-javascript-insight` Legacy JavaScript (Est savings of 20 KiB)
- performance: `network-dependency-tree-insight` Network dependency tree
- performance: `render-blocking-insight` Render-blocking requests (Est savings of 160 ms)
- performance: `max-potential-fid` Max Potential First Input Delay (400 ms)
- performance: `unused-javascript` Reduce unused JavaScript (Est savings of 97 KiB)
- performance: `mainthread-work-breakdown` Minimize main-thread work (2.8 s)
- performance: `bf-cache` Page prevented back/forward cache restoration (4 failure reasons)

## mobile `/privacy` (median run 1)

Host CPU benchmarkIndex 2666.5. Metrics: first-contentful-paint 1.2 s, largest-contentful-paint 1.2 s, total-blocking-time 90 ms, cumulative-layout-shift 0, speed-index 1.2 s, server-response-time Root document took 20 ms.

Transfer bytes (median): total 352266, script 264243, font 29792, document 31803, image 0, third-party 0.

- performance: `forced-reflow-insight` Forced reflow
- performance: `legacy-javascript-insight` Legacy JavaScript (Est savings of 20 KiB)
- performance: `network-dependency-tree-insight` Network dependency tree
- performance: `render-blocking-insight` Render-blocking requests (Est savings of 350 ms)
- performance: `unused-javascript` Reduce unused JavaScript (Est savings of 97 KiB)
- performance: `bf-cache` Page prevented back/forward cache restoration (4 failure reasons)

## mobile `/refunds` (median run 1)

Host CPU benchmarkIndex 1728. Metrics: first-contentful-paint 1.2 s, largest-contentful-paint 1.2 s, total-blocking-time 210 ms, cumulative-layout-shift 0.012, speed-index 1.2 s, server-response-time Root document took 20 ms.

Transfer bytes (median): total 346499, script 264243, font 29792, document 26035, image 0, third-party 0.

- performance: `total-blocking-time` Total Blocking Time (210 ms)
- performance: `legacy-javascript-insight` Legacy JavaScript (Est savings of 20 KiB)
- performance: `network-dependency-tree-insight` Network dependency tree
- performance: `render-blocking-insight` Render-blocking requests (Est savings of 300 ms)
- performance: `max-potential-fid` Max Potential First Input Delay (220 ms)
- performance: `unused-javascript` Reduce unused JavaScript (Est savings of 97 KiB)
- performance: `bf-cache` Page prevented back/forward cache restoration (4 failure reasons)
