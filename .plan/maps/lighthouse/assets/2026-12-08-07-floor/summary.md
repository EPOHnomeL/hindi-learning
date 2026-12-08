# Lighthouse 13.6.0: https://www.my-course.app

Measured 2026-12-08T11:55:09.306Z, 5 runs per URL per preset, Playwright Chromium.
Scores are the median run; brackets are min-max across runs.

| preset | path | performance | accessibility | best-practices | seo |
| --- | --- | --- | --- | --- | --- |
| mobile | `/` | 67 (63-76) | 100 (100-100) | 100 (100-100) | 100 (100-100) |
| mobile | `/terms` | 83 (79-96) | 100 (100-100) | 100 (100-100) | 100 (100-100) |
| mobile | `/privacy` | 85 (82-94) | 100 (100-100) | 100 (100-100) | 100 (100-100) |
| mobile | `/refunds` | 89 (83-96) | 100 (100-100) | 100 (100-100) | 100 (100-100) |

## mobile `/` (median run 4)

Host CPU benchmarkIndex 953. Metrics: first-contentful-paint 1.1 s, largest-contentful-paint 3.5 s, total-blocking-time 1,140 ms, cumulative-layout-shift 0, speed-index 3.2 s, server-response-time Root document took 130 ms.

Transfer bytes (median): total 549343, script 307427, font 188827, document 28642, image 0, third-party 0.

- performance: `largest-contentful-paint` Largest Contentful Paint (3.5 s)
- performance: `total-blocking-time` Total Blocking Time (1,140 ms)
- performance: `forced-reflow-insight` Forced reflow
- performance: `legacy-javascript-insight` Legacy JavaScript (Est savings of 20 KiB)
- performance: `network-dependency-tree-insight` Network dependency tree
- performance: `render-blocking-insight` Render-blocking requests (Est savings of 140 ms)
- performance: `max-potential-fid` Max Potential First Input Delay (580 ms)
- performance: `unused-javascript` Reduce unused JavaScript (Est savings of 79 KiB)
- performance: `bootup-time` Reduce JavaScript execution time (1.5 s)
- performance: `mainthread-work-breakdown` Minimize main-thread work (3.6 s)
- performance: `bf-cache` Page prevented back/forward cache restoration (3 failure reasons)

## mobile `/terms` (median run 3)

Host CPU benchmarkIndex 1542.5. Metrics: first-contentful-paint 1.1 s, largest-contentful-paint 1.1 s, total-blocking-time 690 ms, cumulative-layout-shift 0, speed-index 1.9 s, server-response-time Root document took 30 ms.

Transfer bytes (median): total 384402, script 270964, font 61255, document 27003, image 0, third-party 0.

- performance: `total-blocking-time` Total Blocking Time (690 ms)
- performance: `legacy-javascript-insight` Legacy JavaScript (Est savings of 20 KiB)
- performance: `network-dependency-tree-insight` Network dependency tree
- performance: `render-blocking-insight` Render-blocking requests (Est savings of 140 ms)
- performance: `max-potential-fid` Max Potential First Input Delay (360 ms)
- performance: `unused-javascript` Reduce unused JavaScript (Est savings of 67 KiB)
- performance: `mainthread-work-breakdown` Minimize main-thread work (2.2 s)
- performance: `bf-cache` Page prevented back/forward cache restoration (4 failure reasons)

## mobile `/privacy` (median run 1)

Host CPU benchmarkIndex 1106. Metrics: first-contentful-paint 1.1 s, largest-contentful-paint 1.1 s, total-blocking-time 580 ms, cumulative-layout-shift 0, speed-index 1.8 s, server-response-time Root document took 30 ms.

Transfer bytes (median): total 384683, script 270970, font 61269, document 27285, image 0, third-party 0.

- performance: `total-blocking-time` Total Blocking Time (580 ms)
- performance: `legacy-javascript-insight` Legacy JavaScript (Est savings of 20 KiB)
- performance: `network-dependency-tree-insight` Network dependency tree
- performance: `render-blocking-insight` Render-blocking requests (Est savings of 40 ms)
- performance: `max-potential-fid` Max Potential First Input Delay (330 ms)
- performance: `unused-javascript` Reduce unused JavaScript (Est savings of 88 KiB)
- performance: `bf-cache` Page prevented back/forward cache restoration (4 failure reasons)

## mobile `/refunds` (median run 5)

Host CPU benchmarkIndex 1539.5. Metrics: first-contentful-paint 1.1 s, largest-contentful-paint 1.1 s, total-blocking-time 430 ms, cumulative-layout-shift 0, speed-index 1.5 s, server-response-time Root document took 40 ms.

Transfer bytes (median): total 381928, script 270962, font 61278, document 24531, image 0, third-party 0.

- performance: `total-blocking-time` Total Blocking Time (430 ms)
- performance: `legacy-javascript-insight` Legacy JavaScript (Est savings of 20 KiB)
- performance: `network-dependency-tree-insight` Network dependency tree
- performance: `render-blocking-insight` Render-blocking requests (Est savings of 70 ms)
- performance: `max-potential-fid` Max Potential First Input Delay (280 ms)
- performance: `unused-javascript` Reduce unused JavaScript (Est savings of 79 KiB)
- performance: `bf-cache` Page prevented back/forward cache restoration (4 failure reasons)
