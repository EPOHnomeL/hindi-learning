# Lighthouse 13.6.0: https://www.my-course.app

Measured 2026-12-07T10:24:37.212Z, 5 runs per URL per preset, Playwright Chromium.
Scores are the median run; brackets are min-max across runs.

| preset | path | performance | accessibility | best-practices | seo |
| --- | --- | --- | --- | --- | --- |
| mobile | `/` | 67 (50-85) | 93 (93-93) | 100 (100-100) | 91 (91-91) |
| mobile | `/terms` | 82 (81-85) | 95 (95-95) | 100 (100-100) | 100 (100-100) |
| mobile | `/privacy` | 89 (83-99) | 95 (95-95) | 100 (100-100) | 100 (100-100) |
| mobile | `/refunds` | 83 (81-87) | 95 (95-95) | 100 (100-100) | 100 (100-100) |

## mobile `/` (median run 3)

Host CPU benchmarkIndex 834.5. Metrics: first-contentful-paint 1.5 s, largest-contentful-paint 3.5 s, total-blocking-time 1,030 ms, cumulative-layout-shift 0, speed-index 3.4 s, server-response-time Root document took 50 ms.

- performance: `largest-contentful-paint` Largest Contentful Paint (3.5 s)
- performance: `total-blocking-time` Total Blocking Time (1,030 ms)
- performance: `legacy-javascript-insight` Legacy JavaScript (Est savings of 20 KiB)
- performance: `network-dependency-tree-insight` Network dependency tree
- performance: `render-blocking-insight` Render-blocking requests
- performance: `max-potential-fid` Max Potential First Input Delay (470 ms)
- performance: `unused-javascript` Reduce unused JavaScript (Est savings of 79 KiB)
- performance: `bootup-time` Reduce JavaScript execution time (1.5 s)
- performance: `mainthread-work-breakdown` Minimize main-thread work (3.7 s)
- performance: `bf-cache` Page prevented back/forward cache restoration (3 failure reasons)
- accessibility: `color-contrast` Background and foreground colors do not have a sufficient contrast ratio.
- accessibility: `link-in-text-block` Links rely on color to be distinguishable.
- seo: `link-text` Links do not have descriptive text (1 link found)

## mobile `/terms` (median run 1)

Host CPU benchmarkIndex 983. Metrics: first-contentful-paint 1.2 s, largest-contentful-paint 1.2 s, total-blocking-time 730 ms, cumulative-layout-shift 0, speed-index 2.3 s, server-response-time Root document took 50 ms.

- performance: `total-blocking-time` Total Blocking Time (730 ms)
- performance: `legacy-javascript-insight` Legacy JavaScript (Est savings of 20 KiB)
- performance: `network-dependency-tree-insight` Network dependency tree
- performance: `render-blocking-insight` Render-blocking requests (Est savings of 130 ms)
- performance: `max-potential-fid` Max Potential First Input Delay (400 ms)
- performance: `unused-javascript` Reduce unused JavaScript (Est savings of 88 KiB)
- performance: `mainthread-work-breakdown` Minimize main-thread work (2.3 s)
- performance: `bf-cache` Page prevented back/forward cache restoration (4 failure reasons)
- accessibility: `link-in-text-block` Links rely on color to be distinguishable.

## mobile `/privacy` (median run 4)

Host CPU benchmarkIndex 1328. Metrics: first-contentful-paint 1.1 s, largest-contentful-paint 1.1 s, total-blocking-time 450 ms, cumulative-layout-shift 0, speed-index 1.8 s, server-response-time Root document took 60 ms.

- performance: `total-blocking-time` Total Blocking Time (450 ms)
- performance: `legacy-javascript-insight` Legacy JavaScript (Est savings of 20 KiB)
- performance: `network-dependency-tree-insight` Network dependency tree
- performance: `render-blocking-insight` Render-blocking requests (Est savings of 50 ms)
- performance: `max-potential-fid` Max Potential First Input Delay (290 ms)
- performance: `unused-javascript` Reduce unused JavaScript (Est savings of 67 KiB)
- performance: `bf-cache` Page prevented back/forward cache restoration (4 failure reasons)
- accessibility: `link-in-text-block` Links rely on color to be distinguishable.

## mobile `/refunds` (median run 5)

Host CPU benchmarkIndex 1181.5. Metrics: first-contentful-paint 1.1 s, largest-contentful-paint 1.1 s, total-blocking-time 670 ms, cumulative-layout-shift 0, speed-index 2.1 s, server-response-time Root document took 60 ms.

- performance: `total-blocking-time` Total Blocking Time (670 ms)
- performance: `legacy-javascript-insight` Legacy JavaScript (Est savings of 20 KiB)
- performance: `network-dependency-tree-insight` Network dependency tree
- performance: `render-blocking-insight` Render-blocking requests (Est savings of 140 ms)
- performance: `max-potential-fid` Max Potential First Input Delay (290 ms)
- performance: `unused-javascript` Reduce unused JavaScript (Est savings of 88 KiB)
- performance: `mainthread-work-breakdown` Minimize main-thread work (2.1 s)
- performance: `bf-cache` Page prevented back/forward cache restoration (4 failure reasons)
- accessibility: `link-in-text-block` Links rely on color to be distinguishable.
