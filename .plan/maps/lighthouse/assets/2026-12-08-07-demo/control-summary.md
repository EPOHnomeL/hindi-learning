# Lighthouse 13.6.0: http://localhost:3100

Measured 2026-12-08T12:01:36.803Z, 3 runs per URL per preset, Playwright Chromium.
Scores are the median run; brackets are min-max across runs.

| preset | path | performance | accessibility | best-practices | seo |
| --- | --- | --- | --- | --- | --- |
| mobile | `/` | 66 (61-72) | 100 (100-100) | 100 (100-100) | 100 (100-100) |
| mobile | `/terms` | 84 (81-92) | 100 (100-100) | 100 (100-100) | 100 (100-100) |
| mobile | `/privacy` | 89 (79-90) | 100 (100-100) | 100 (100-100) | 100 (100-100) |
| mobile | `/refunds` | 86 (83-86) | 100 (100-100) | 100 (100-100) | 100 (100-100) |

## mobile `/` (median run 1)

Host CPU benchmarkIndex 1579. Metrics: first-contentful-paint 1.3 s, largest-contentful-paint 4.3 s, total-blocking-time 790 ms, cumulative-layout-shift 0, speed-index 2.5 s, server-response-time Root document took 50 ms.

Transfer bytes (median): total 527518, script 299392, font 173946, document 29287, image 0, third-party 0.

- performance: `largest-contentful-paint` Largest Contentful Paint (4.3 s)
- performance: `total-blocking-time` Total Blocking Time (790 ms)
- performance: `forced-reflow-insight` Forced reflow
- performance: `legacy-javascript-insight` Legacy JavaScript (Est savings of 20 KiB)
- performance: `network-dependency-tree-insight` Network dependency tree
- performance: `render-blocking-insight` Render-blocking requests
- performance: `interactive` Time to Interactive (4.3 s)
- performance: `max-potential-fid` Max Potential First Input Delay (490 ms)
- performance: `unused-javascript` Reduce unused JavaScript (Est savings of 97 KiB)
- performance: `mainthread-work-breakdown` Minimize main-thread work (3.6 s)
- performance: `bf-cache` Page prevented back/forward cache restoration (3 failure reasons)

## mobile `/terms` (median run 3)

Host CPU benchmarkIndex 1227. Metrics: first-contentful-paint 1.2 s, largest-contentful-paint 1.2 s, total-blocking-time 620 ms, cumulative-layout-shift 0.001, speed-index 1.2 s, server-response-time Root document took 60 ms.

Transfer bytes (median): total 351480, script 264238, font 29792, document 31020, image 0, third-party 0.

- performance: `total-blocking-time` Total Blocking Time (620 ms)
- performance: `legacy-javascript-insight` Legacy JavaScript (Est savings of 20 KiB)
- performance: `network-dependency-tree-insight` Network dependency tree
- performance: `render-blocking-insight` Render-blocking requests (Est savings of 170 ms)
- performance: `max-potential-fid` Max Potential First Input Delay (420 ms)
- performance: `unused-javascript` Reduce unused JavaScript (Est savings of 97 KiB)
- performance: `bootup-time` Reduce JavaScript execution time (1.4 s)
- performance: `mainthread-work-breakdown` Minimize main-thread work (2.7 s)
- performance: `bf-cache` Page prevented back/forward cache restoration (4 failure reasons)

## mobile `/privacy` (median run 2)

Host CPU benchmarkIndex 1128. Metrics: first-contentful-paint 1.2 s, largest-contentful-paint 1.2 s, total-blocking-time 440 ms, cumulative-layout-shift 0, speed-index 1.2 s, server-response-time Root document took 30 ms.

Transfer bytes (median): total 352261, script 264238, font 29792, document 31803, image 0, third-party 0.

- performance: `total-blocking-time` Total Blocking Time (440 ms)
- performance: `legacy-javascript-insight` Legacy JavaScript (Est savings of 20 KiB)
- performance: `network-dependency-tree-insight` Network dependency tree
- performance: `render-blocking-insight` Render-blocking requests (Est savings of 220 ms)
- performance: `max-potential-fid` Max Potential First Input Delay (290 ms)
- performance: `unused-javascript` Reduce unused JavaScript (Est savings of 97 KiB)
- performance: `mainthread-work-breakdown` Minimize main-thread work (2.3 s)
- performance: `bf-cache` Page prevented back/forward cache restoration (4 failure reasons)

## mobile `/refunds` (median run 1)

Host CPU benchmarkIndex 1145.5. Metrics: first-contentful-paint 1.2 s, largest-contentful-paint 1.2 s, total-blocking-time 550 ms, cumulative-layout-shift 0.012, speed-index 1.2 s, server-response-time Root document took 40 ms.

Transfer bytes (median): total 346495, script 264238, font 29792, document 26036, image 0, third-party 0.

- performance: `total-blocking-time` Total Blocking Time (550 ms)
- performance: `legacy-javascript-insight` Legacy JavaScript (Est savings of 20 KiB)
- performance: `network-dependency-tree-insight` Network dependency tree
- performance: `render-blocking-insight` Render-blocking requests (Est savings of 220 ms)
- performance: `max-potential-fid` Max Potential First Input Delay (380 ms)
- performance: `unused-javascript` Reduce unused JavaScript (Est savings of 97 KiB)
- performance: `mainthread-work-breakdown` Minimize main-thread work (2.3 s)
- performance: `bf-cache` Page prevented back/forward cache restoration (4 failure reasons)
