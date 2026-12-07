# Lighthouse 13.6.0: https://www.my-course.app

Measured 2026-12-07T11:10:02.003Z, 5 runs per URL per preset, Playwright Chromium.
Scores are the median run; brackets are min-max across runs.

| preset | path | performance | accessibility | best-practices | seo |
| --- | --- | --- | --- | --- | --- |
| mobile | `/` | 64 (47-73) | 93 (93-93) | 100 (100-100) | 100 (100-100) |
| mobile | `/terms` | 86 (83-89) | 95 (95-95) | 100 (100-100) | 100 (100-100) |
| mobile | `/privacy` | 88 (85-95) | 95 (95-95) | 100 (100-100) | 100 (100-100) |
| mobile | `/refunds` | 87 (86-91) | 95 (95-95) | 100 (100-100) | 100 (100-100) |
| desktop | `/` | 98 (95-99) | 93 (93-93) | 100 (100-100) | 100 (100-100) |
| desktop | `/terms` | 100 (98-100) | 95 (95-95) | 100 (100-100) | 100 (100-100) |
| desktop | `/privacy` | 100 (99-100) | 95 (95-95) | 100 (100-100) | 100 (100-100) |
| desktop | `/refunds` | 100 (100-100) | 95 (95-95) | 100 (100-100) | 100 (100-100) |

## mobile `/` (median run 3)

Host CPU benchmarkIndex 1114. Metrics: first-contentful-paint 1.3 s, largest-contentful-paint 3.5 s, total-blocking-time 880 ms, cumulative-layout-shift 0, speed-index 6.9 s, server-response-time Root document took 40 ms.

- performance: `largest-contentful-paint` Largest Contentful Paint (3.5 s)
- performance: `total-blocking-time` Total Blocking Time (880 ms)
- performance: `speed-index` Speed Index (6.9 s)
- performance: `lcp-breakdown-insight` LCP breakdown
- performance: `legacy-javascript-insight` Legacy JavaScript (Est savings of 20 KiB)
- performance: `network-dependency-tree-insight` Network dependency tree
- performance: `render-blocking-insight` Render-blocking requests
- performance: `max-potential-fid` Max Potential First Input Delay (350 ms)
- performance: `unused-javascript` Reduce unused JavaScript (Est savings of 107 KiB)
- performance: `bootup-time` Reduce JavaScript execution time (5.4 s)
- performance: `mainthread-work-breakdown` Minimize main-thread work (8.4 s)
- performance: `bf-cache` Page prevented back/forward cache restoration (3 failure reasons)
- accessibility: `color-contrast` Background and foreground colors do not have a sufficient contrast ratio.
- accessibility: `link-in-text-block` Links rely on color to be distinguishable.

## mobile `/terms` (median run 1)

Host CPU benchmarkIndex 1039. Metrics: first-contentful-paint 1.1 s, largest-contentful-paint 1.1 s, total-blocking-time 560 ms, cumulative-layout-shift 0, speed-index 1.9 s, server-response-time Root document took 40 ms.

- performance: `total-blocking-time` Total Blocking Time (560 ms)
- performance: `legacy-javascript-insight` Legacy JavaScript (Est savings of 20 KiB)
- performance: `network-dependency-tree-insight` Network dependency tree
- performance: `render-blocking-insight` Render-blocking requests (Est savings of 130 ms)
- performance: `max-potential-fid` Max Potential First Input Delay (320 ms)
- performance: `unused-javascript` Reduce unused JavaScript (Est savings of 79 KiB)
- performance: `bf-cache` Page prevented back/forward cache restoration (4 failure reasons)
- accessibility: `link-in-text-block` Links rely on color to be distinguishable.

## mobile `/privacy` (median run 3)

Host CPU benchmarkIndex 1182. Metrics: first-contentful-paint 1.1 s, largest-contentful-paint 1.1 s, total-blocking-time 470 ms, cumulative-layout-shift 0, speed-index 1.8 s, server-response-time Root document took 40 ms.

- performance: `total-blocking-time` Total Blocking Time (470 ms)
- performance: `legacy-javascript-insight` Legacy JavaScript (Est savings of 20 KiB)
- performance: `network-dependency-tree-insight` Network dependency tree
- performance: `render-blocking-insight` Render-blocking requests (Est savings of 70 ms)
- performance: `max-potential-fid` Max Potential First Input Delay (300 ms)
- performance: `unused-javascript` Reduce unused JavaScript (Est savings of 100 KiB)
- performance: `bf-cache` Page prevented back/forward cache restoration (4 failure reasons)
- accessibility: `link-in-text-block` Links rely on color to be distinguishable.

## mobile `/refunds` (median run 2)

Host CPU benchmarkIndex 1272.5. Metrics: first-contentful-paint 1.1 s, largest-contentful-paint 1.1 s, total-blocking-time 500 ms, cumulative-layout-shift 0, speed-index 1.8 s, server-response-time Root document took 40 ms.

- performance: `total-blocking-time` Total Blocking Time (500 ms)
- performance: `legacy-javascript-insight` Legacy JavaScript (Est savings of 20 KiB)
- performance: `network-dependency-tree-insight` Network dependency tree
- performance: `render-blocking-insight` Render-blocking requests (Est savings of 50 ms)
- performance: `max-potential-fid` Max Potential First Input Delay (280 ms)
- performance: `unused-javascript` Reduce unused JavaScript (Est savings of 52 KiB)
- performance: `bf-cache` Page prevented back/forward cache restoration (4 failure reasons)
- accessibility: `link-in-text-block` Links rely on color to be distinguishable.

## desktop `/` (median run 1)

Host CPU benchmarkIndex 1099.5. Metrics: first-contentful-paint 0.4 s, largest-contentful-paint 0.8 s, total-blocking-time 90 ms, cumulative-layout-shift 0, speed-index 1.1 s, server-response-time Root document took 40 ms.

- performance: `image-delivery-insight` Improve image delivery (Est savings of 7 KiB)
- performance: `legacy-javascript-insight` Legacy JavaScript (Est savings of 20 KiB)
- performance: `network-dependency-tree-insight` Network dependency tree
- performance: `render-blocking-insight` Render-blocking requests
- performance: `unused-javascript` Reduce unused JavaScript (Est savings of 99 KiB)
- performance: `bf-cache` Page prevented back/forward cache restoration (3 failure reasons)
- accessibility: `color-contrast` Background and foreground colors do not have a sufficient contrast ratio.
- accessibility: `link-in-text-block` Links rely on color to be distinguishable.

## desktop `/terms` (median run 2)

Host CPU benchmarkIndex 821.5. Metrics: first-contentful-paint 0.3 s, largest-contentful-paint 0.3 s, total-blocking-time 80 ms, cumulative-layout-shift 0, speed-index 0.8 s, server-response-time Root document took 50 ms.

- performance: `legacy-javascript-insight` Legacy JavaScript (Est savings of 20 KiB)
- performance: `network-dependency-tree-insight` Network dependency tree
- performance: `render-blocking-insight` Render-blocking requests
- performance: `unused-javascript` Reduce unused JavaScript (Est savings of 100 KiB)
- performance: `bf-cache` Page prevented back/forward cache restoration (4 failure reasons)
- accessibility: `link-in-text-block` Links rely on color to be distinguishable.

## desktop `/privacy` (median run 1)

Host CPU benchmarkIndex 930. Metrics: first-contentful-paint 0.3 s, largest-contentful-paint 0.3 s, total-blocking-time 60 ms, cumulative-layout-shift 0, speed-index 0.7 s, server-response-time Root document took 50 ms.

- performance: `legacy-javascript-insight` Legacy JavaScript (Est savings of 20 KiB)
- performance: `network-dependency-tree-insight` Network dependency tree
- performance: `render-blocking-insight` Render-blocking requests
- performance: `unused-javascript` Reduce unused JavaScript (Est savings of 73 KiB)
- performance: `bf-cache` Page prevented back/forward cache restoration (4 failure reasons)
- accessibility: `link-in-text-block` Links rely on color to be distinguishable.

## desktop `/refunds` (median run 1)

Host CPU benchmarkIndex 2209.5. Metrics: first-contentful-paint 0.4 s, largest-contentful-paint 0.4 s, total-blocking-time 0 ms, cumulative-layout-shift 0, speed-index 0.7 s, server-response-time Root document took 40 ms.

- performance: `legacy-javascript-insight` Legacy JavaScript (Est savings of 20 KiB)
- performance: `network-dependency-tree-insight` Network dependency tree
- performance: `render-blocking-insight` Render-blocking requests
- performance: `unused-javascript` Reduce unused JavaScript (Est savings of 88 KiB)
- performance: `bf-cache` Page prevented back/forward cache restoration (4 failure reasons)
- accessibility: `link-in-text-block` Links rely on color to be distinguishable.
