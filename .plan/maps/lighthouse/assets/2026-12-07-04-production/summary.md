# Lighthouse 13.6.0: https://www.my-course.app

Measured 2026-12-07T14:48:15.561Z, 5 runs per URL per preset, Playwright Chromium.
Scores are the median run; brackets are min-max across runs.

| preset | path | performance | accessibility | best-practices | seo |
| --- | --- | --- | --- | --- | --- |
| mobile | `/` | 65 (63-69) | 100 (100-100) | 100 (100-100) | 100 (100-100) |
| mobile | `/terms` | 80 (77-82) | 100 (100-100) | 100 (100-100) | 100 (100-100) |
| mobile | `/privacy` | 78 (77-81) | 100 (100-100) | 100 (100-100) | 100 (100-100) |
| mobile | `/refunds` | 80 (75-83) | 100 (100-100) | 100 (100-100) | 100 (100-100) |
| desktop | `/` | 92 (86-94) | 100 (100-100) | 100 (100-100) | 100 (100-100) |
| desktop | `/terms` | 99 (98-99) | 100 (100-100) | 100 (100-100) | 100 (100-100) |
| desktop | `/privacy` | 99 (96-99) | 100 (100-100) | 100 (100-100) | 100 (100-100) |
| desktop | `/refunds` | 99 (95-100) | 100 (100-100) | 100 (100-100) | 100 (100-100) |

## mobile `/` (median run 4)

Host CPU benchmarkIndex 819. Metrics: first-contentful-paint 1.5 s, largest-contentful-paint 3.5 s, total-blocking-time 1,290 ms, cumulative-layout-shift 0, speed-index 3.5 s, server-response-time Root document took 20 ms.

- performance: `largest-contentful-paint` Largest Contentful Paint (3.5 s)
- performance: `total-blocking-time` Total Blocking Time (1,290 ms)
- performance: `speed-index` Speed Index (3.5 s)
- performance: `forced-reflow-insight` Forced reflow
- performance: `legacy-javascript-insight` Legacy JavaScript (Est savings of 20 KiB)
- performance: `network-dependency-tree-insight` Network dependency tree
- performance: `render-blocking-insight` Render-blocking requests
- performance: `max-potential-fid` Max Potential First Input Delay (840 ms)
- performance: `unused-javascript` Reduce unused JavaScript (Est savings of 66 KiB)
- performance: `bootup-time` Reduce JavaScript execution time (1.8 s)
- performance: `mainthread-work-breakdown` Minimize main-thread work (4.3 s)
- performance: `bf-cache` Page prevented back/forward cache restoration (3 failure reasons)

## mobile `/terms` (median run 4)

Host CPU benchmarkIndex 832.5. Metrics: first-contentful-paint 1.1 s, largest-contentful-paint 1.1 s, total-blocking-time 820 ms, cumulative-layout-shift 0, speed-index 1.9 s, server-response-time Root document took 30 ms.

- performance: `total-blocking-time` Total Blocking Time (820 ms)
- performance: `legacy-javascript-insight` Legacy JavaScript (Est savings of 20 KiB)
- performance: `network-dependency-tree-insight` Network dependency tree
- performance: `render-blocking-insight` Render-blocking requests (Est savings of 140 ms)
- performance: `max-potential-fid` Max Potential First Input Delay (500 ms)
- performance: `unused-javascript` Reduce unused JavaScript (Est savings of 37 KiB)
- performance: `bootup-time` Reduce JavaScript execution time (1.5 s)
- performance: `mainthread-work-breakdown` Minimize main-thread work (2.4 s)
- performance: `bf-cache` Page prevented back/forward cache restoration (4 failure reasons)

## mobile `/privacy` (median run 1)

Host CPU benchmarkIndex 786.5. Metrics: first-contentful-paint 1.1 s, largest-contentful-paint 1.1 s, total-blocking-time 970 ms, cumulative-layout-shift 0, speed-index 1.6 s, server-response-time Root document took 20 ms.

- performance: `total-blocking-time` Total Blocking Time (970 ms)
- performance: `legacy-javascript-insight` Legacy JavaScript (Est savings of 20 KiB)
- performance: `network-dependency-tree-insight` Network dependency tree
- performance: `render-blocking-insight` Render-blocking requests (Est savings of 130 ms)
- performance: `max-potential-fid` Max Potential First Input Delay (530 ms)
- performance: `bootup-time` Reduce JavaScript execution time (1.7 s)
- performance: `mainthread-work-breakdown` Minimize main-thread work (2.6 s)
- performance: `bf-cache` Page prevented back/forward cache restoration (4 failure reasons)

## mobile `/refunds` (median run 1)

Host CPU benchmarkIndex 646. Metrics: first-contentful-paint 1.1 s, largest-contentful-paint 1.1 s, total-blocking-time 870 ms, cumulative-layout-shift 0, speed-index 1.8 s, server-response-time Root document took 30 ms.

- performance: `total-blocking-time` Total Blocking Time (870 ms)
- performance: `legacy-javascript-insight` Legacy JavaScript (Est savings of 20 KiB)
- performance: `network-dependency-tree-insight` Network dependency tree
- performance: `render-blocking-insight` Render-blocking requests (Est savings of 140 ms)
- performance: `max-potential-fid` Max Potential First Input Delay (510 ms)
- performance: `bootup-time` Reduce JavaScript execution time (1.6 s)
- performance: `mainthread-work-breakdown` Minimize main-thread work (2.5 s)
- performance: `bf-cache` Page prevented back/forward cache restoration (4 failure reasons)

## desktop `/` (median run 3)

Host CPU benchmarkIndex 765.5. Metrics: first-contentful-paint 0.4 s, largest-contentful-paint 0.8 s, total-blocking-time 200 ms, cumulative-layout-shift 0, speed-index 1.3 s, server-response-time Root document took 30 ms.

- performance: `total-blocking-time` Total Blocking Time (200 ms)
- performance: `speed-index` Speed Index (1.3 s)
- performance: `forced-reflow-insight` Forced reflow
- performance: `image-delivery-insight` Improve image delivery (Est savings of 7 KiB)
- performance: `legacy-javascript-insight` Legacy JavaScript (Est savings of 20 KiB)
- performance: `network-dependency-tree-insight` Network dependency tree
- performance: `render-blocking-insight` Render-blocking requests
- performance: `max-potential-fid` Max Potential First Input Delay (140 ms)
- performance: `unused-javascript` Reduce unused JavaScript (Est savings of 72 KiB)
- performance: `bf-cache` Page prevented back/forward cache restoration (3 failure reasons)

## desktop `/terms` (median run 1)

Host CPU benchmarkIndex 808.5. Metrics: first-contentful-paint 0.3 s, largest-contentful-paint 0.3 s, total-blocking-time 90 ms, cumulative-layout-shift 0, speed-index 0.8 s, server-response-time Root document took 20 ms.

- performance: `legacy-javascript-insight` Legacy JavaScript (Est savings of 20 KiB)
- performance: `network-dependency-tree-insight` Network dependency tree
- performance: `render-blocking-insight` Render-blocking requests
- performance: `bf-cache` Page prevented back/forward cache restoration (4 failure reasons)

## desktop `/privacy` (median run 2)

Host CPU benchmarkIndex 840. Metrics: first-contentful-paint 0.3 s, largest-contentful-paint 0.3 s, total-blocking-time 110 ms, cumulative-layout-shift 0, speed-index 0.7 s, server-response-time Root document took 30 ms.

- performance: `legacy-javascript-insight` Legacy JavaScript (Est savings of 20 KiB)
- performance: `network-dependency-tree-insight` Network dependency tree
- performance: `render-blocking-insight` Render-blocking requests
- performance: `unused-javascript` Reduce unused JavaScript (Est savings of 73 KiB)
- performance: `bf-cache` Page prevented back/forward cache restoration (4 failure reasons)

## desktop `/refunds` (median run 3)

Host CPU benchmarkIndex 911.5. Metrics: first-contentful-paint 0.3 s, largest-contentful-paint 0.3 s, total-blocking-time 90 ms, cumulative-layout-shift 0, speed-index 0.8 s, server-response-time Root document took 30 ms.

- performance: `legacy-javascript-insight` Legacy JavaScript (Est savings of 20 KiB)
- performance: `network-dependency-tree-insight` Network dependency tree
- performance: `render-blocking-insight` Render-blocking requests
- performance: `max-potential-fid` Max Potential First Input Delay (140 ms)
- performance: `unused-javascript` Reduce unused JavaScript (Est savings of 100 KiB)
- performance: `bf-cache` Page prevented back/forward cache restoration (4 failure reasons)
