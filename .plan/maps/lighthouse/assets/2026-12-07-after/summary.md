# Lighthouse 13.6.0: https://www.my-course.app

Measured 2026-12-07T09:58:55.954Z, 5 runs per URL per preset, Playwright Chromium.
Scores are the median run; brackets are min-max across runs.

| preset | path | performance | accessibility | best-practices | seo |
| --- | --- | --- | --- | --- | --- |
| mobile | `/` | 65 (62-81) | 93 (93-93) | 100 (100-100) | 91 (91-91) |
| mobile | `/terms` | 92 (89-93) | 95 (95-95) | 100 (100-100) | 100 (100-100) |
| mobile | `/privacy` | 76 (73-90) | 95 (95-95) | 100 (100-100) | 100 (100-100) |
| mobile | `/refunds` | 79 (71-92) | 95 (95-95) | 100 (100-100) | 100 (100-100) |
| desktop | `/` | 98 (92-99) | 93 (93-93) | 100 (100-100) | 91 (91-91) |
| desktop | `/terms` | 100 (97-100) | 95 (95-95) | 100 (100-100) | 100 (100-100) |
| desktop | `/privacy` | 100 (96-100) | 95 (95-95) | 100 (100-100) | 100 (100-100) |
| desktop | `/refunds` | 95 (75-100) | 95 (95-95) | 100 (100-100) | 100 (100-100) |

## mobile `/` (median run 3)

Host CPU benchmarkIndex 1490. Metrics: first-contentful-paint 1.4 s, largest-contentful-paint 3.7 s, total-blocking-time 1,120 ms, cumulative-layout-shift 0, speed-index 3.2 s, server-response-time Root document took 40 ms.

- performance: `largest-contentful-paint` Largest Contentful Paint (3.7 s)
- performance: `total-blocking-time` Total Blocking Time (1,120 ms)
- performance: `cache-insight` Use efficient cache lifetimes (Est savings of 1 KiB)
- performance: `duplicated-javascript-insight` Duplicated JavaScript (Est savings of 5 KiB)
- performance: `legacy-javascript-insight` Legacy JavaScript (Est savings of 57 KiB)
- performance: `network-dependency-tree-insight` Network dependency tree
- performance: `render-blocking-insight` Render-blocking requests
- performance: `interactive` Time to Interactive (5.8 s)
- performance: `max-potential-fid` Max Potential First Input Delay (350 ms)
- performance: `unused-javascript` Reduce unused JavaScript (Est savings of 99 KiB)
- performance: `bootup-time` Reduce JavaScript execution time (2.1 s)
- performance: `mainthread-work-breakdown` Minimize main-thread work (3.8 s)
- performance: `bf-cache` Page prevented back/forward cache restoration (3 failure reasons)
- accessibility: `color-contrast` Background and foreground colors do not have a sufficient contrast ratio.
- accessibility: `link-in-text-block` Links rely on color to be distinguishable.
- seo: `link-text` Links do not have descriptive text (1 link found)

## mobile `/terms` (median run 3)

Host CPU benchmarkIndex 2604.5. Metrics: first-contentful-paint 1.1 s, largest-contentful-paint 1.1 s, total-blocking-time 340 ms, cumulative-layout-shift 0, speed-index 2.1 s, server-response-time Root document took 100 ms.

- performance: `total-blocking-time` Total Blocking Time (340 ms)
- performance: `cache-insight` Use efficient cache lifetimes (Est savings of 1 KiB)
- performance: `duplicated-javascript-insight` Duplicated JavaScript (Est savings of 5 KiB)
- performance: `legacy-javascript-insight` Legacy JavaScript (Est savings of 57 KiB)
- performance: `network-dependency-tree-insight` Network dependency tree
- performance: `render-blocking-insight` Render-blocking requests (Est savings of 100 ms)
- performance: `interactive` Time to Interactive (4.6 s)
- performance: `max-potential-fid` Max Potential First Input Delay (150 ms)
- performance: `unused-javascript` Reduce unused JavaScript (Est savings of 114 KiB)
- performance: `bf-cache` Page prevented back/forward cache restoration (4 failure reasons)
- accessibility: `link-in-text-block` Links rely on color to be distinguishable.

## mobile `/privacy` (median run 5)

Host CPU benchmarkIndex 1153. Metrics: first-contentful-paint 1.2 s, largest-contentful-paint 1.2 s, total-blocking-time 1,150 ms, cumulative-layout-shift 0, speed-index 2.0 s, server-response-time Root document took 90 ms.

- performance: `total-blocking-time` Total Blocking Time (1,150 ms)
- performance: `cache-insight` Use efficient cache lifetimes (Est savings of 1 KiB)
- performance: `duplicated-javascript-insight` Duplicated JavaScript (Est savings of 5 KiB)
- performance: `legacy-javascript-insight` Legacy JavaScript (Est savings of 57 KiB)
- performance: `network-dependency-tree-insight` Network dependency tree
- performance: `render-blocking-insight` Render-blocking requests (Est savings of 160 ms)
- performance: `interactive` Time to Interactive (5.0 s)
- performance: `max-potential-fid` Max Potential First Input Delay (380 ms)
- performance: `unused-javascript` Reduce unused JavaScript (Est savings of 122 KiB)
- performance: `bootup-time` Reduce JavaScript execution time (2.0 s)
- performance: `mainthread-work-breakdown` Minimize main-thread work (3.0 s)
- performance: `bf-cache` Page prevented back/forward cache restoration (4 failure reasons)
- accessibility: `link-in-text-block` Links rely on color to be distinguishable.

## mobile `/refunds` (median run 5)

Host CPU benchmarkIndex 2370. Metrics: first-contentful-paint 1.1 s, largest-contentful-paint 1.1 s, total-blocking-time 890 ms, cumulative-layout-shift 0, speed-index 2.0 s, server-response-time Root document took 50 ms.

- performance: `total-blocking-time` Total Blocking Time (890 ms)
- performance: `cache-insight` Use efficient cache lifetimes (Est savings of 1 KiB)
- performance: `duplicated-javascript-insight` Duplicated JavaScript (Est savings of 5 KiB)
- performance: `legacy-javascript-insight` Legacy JavaScript (Est savings of 57 KiB)
- performance: `network-dependency-tree-insight` Network dependency tree
- performance: `render-blocking-insight` Render-blocking requests (Est savings of 80 ms)
- performance: `interactive` Time to Interactive (4.7 s)
- performance: `max-potential-fid` Max Potential First Input Delay (480 ms)
- performance: `unused-javascript` Reduce unused JavaScript (Est savings of 136 KiB)
- performance: `bootup-time` Reduce JavaScript execution time (1.6 s)
- performance: `mainthread-work-breakdown` Minimize main-thread work (2.4 s)
- performance: `bf-cache` Page prevented back/forward cache restoration (4 failure reasons)
- accessibility: `link-in-text-block` Links rely on color to be distinguishable.

## desktop `/` (median run 2)

Host CPU benchmarkIndex 1775.5. Metrics: first-contentful-paint 0.6 s, largest-contentful-paint 1.0 s, total-blocking-time 10 ms, cumulative-layout-shift 0, speed-index 1.3 s, server-response-time Root document took 40 ms.

- performance: `speed-index` Speed Index (1.3 s)
- performance: `cache-insight` Use efficient cache lifetimes (Est savings of 1 KiB)
- performance: `duplicated-javascript-insight` Duplicated JavaScript (Est savings of 5 KiB)
- performance: `image-delivery-insight` Improve image delivery (Est savings of 7 KiB)
- performance: `legacy-javascript-insight` Legacy JavaScript (Est savings of 57 KiB)
- performance: `network-dependency-tree-insight` Network dependency tree
- performance: `render-blocking-insight` Render-blocking requests
- performance: `unused-javascript` Reduce unused JavaScript (Est savings of 101 KiB)
- performance: `bf-cache` Page prevented back/forward cache restoration (3 failure reasons)
- accessibility: `color-contrast` Background and foreground colors do not have a sufficient contrast ratio.
- accessibility: `link-in-text-block` Links rely on color to be distinguishable.
- seo: `link-text` Links do not have descriptive text (1 link found)

## desktop `/terms` (median run 2)

Host CPU benchmarkIndex 1727.5. Metrics: first-contentful-paint 0.3 s, largest-contentful-paint 0.3 s, total-blocking-time 30 ms, cumulative-layout-shift 0, speed-index 0.6 s, server-response-time Root document took 40 ms.

- performance: `cache-insight` Use efficient cache lifetimes (Est savings of 1 KiB)
- performance: `duplicated-javascript-insight` Duplicated JavaScript (Est savings of 5 KiB)
- performance: `legacy-javascript-insight` Legacy JavaScript (Est savings of 57 KiB)
- performance: `network-dependency-tree-insight` Network dependency tree
- performance: `render-blocking-insight` Render-blocking requests
- performance: `unused-javascript` Reduce unused JavaScript (Est savings of 131 KiB)
- performance: `bf-cache` Page prevented back/forward cache restoration (4 failure reasons)
- accessibility: `link-in-text-block` Links rely on color to be distinguishable.

## desktop `/privacy` (median run 1)

Host CPU benchmarkIndex 1242. Metrics: first-contentful-paint 0.3 s, largest-contentful-paint 0.3 s, total-blocking-time 60 ms, cumulative-layout-shift 0, speed-index 0.8 s, server-response-time Root document took 50 ms.

- performance: `cache-insight` Use efficient cache lifetimes (Est savings of 1 KiB)
- performance: `duplicated-javascript-insight` Duplicated JavaScript (Est savings of 5 KiB)
- performance: `legacy-javascript-insight` Legacy JavaScript (Est savings of 57 KiB)
- performance: `network-dependency-tree-insight` Network dependency tree
- performance: `render-blocking-insight` Render-blocking requests
- performance: `unused-javascript` Reduce unused JavaScript (Est savings of 128 KiB)
- performance: `bf-cache` Page prevented back/forward cache restoration (4 failure reasons)
- accessibility: `link-in-text-block` Links rely on color to be distinguishable.

## desktop `/refunds` (median run 4)

Host CPU benchmarkIndex 880. Metrics: first-contentful-paint 0.4 s, largest-contentful-paint 0.4 s, total-blocking-time 190 ms, cumulative-layout-shift 0, speed-index 0.9 s, server-response-time Root document took 50 ms.

- performance: `total-blocking-time` Total Blocking Time (190 ms)
- performance: `cache-insight` Use efficient cache lifetimes (Est savings of 1 KiB)
- performance: `duplicated-javascript-insight` Duplicated JavaScript (Est savings of 5 KiB)
- performance: `legacy-javascript-insight` Legacy JavaScript (Est savings of 57 KiB)
- performance: `network-dependency-tree-insight` Network dependency tree
- performance: `render-blocking-insight` Render-blocking requests
- performance: `unused-javascript` Reduce unused JavaScript (Est savings of 94 KiB)
- performance: `bf-cache` Page prevented back/forward cache restoration (4 failure reasons)
- accessibility: `link-in-text-block` Links rely on color to be distinguishable.
