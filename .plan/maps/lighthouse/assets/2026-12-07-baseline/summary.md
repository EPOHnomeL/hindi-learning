# Lighthouse 13.6.0: https://www.my-course.app

Measured 2026-12-07T08:03:14.212Z, 5 runs per URL per preset, Playwright Chromium.
Scores are the median run; brackets are min-max across runs.

| preset | path | performance | accessibility | best-practices | seo |
| --- | --- | --- | --- | --- | --- |
| mobile | `/` | 50 (46-59) | 93 (93-93) | 100 (100-100) | 82 (82-82) |
| mobile | `/terms` | 84 (74-88) | 95 (95-95) | 100 (100-100) | 90 (90-90) |
| mobile | `/privacy` | 92 (76-93) | 95 (95-95) | 100 (100-100) | 90 (90-90) |
| mobile | `/refunds` | 92 (77-95) | 95 (95-95) | 100 (100-100) | 90 (90-90) |
| desktop | `/` | 78 (43-99) | 93 (93-93) | 100 (100-100) | 82 (82-82) |
| desktop | `/terms` | 92 (85-97) | 95 (95-95) | 100 (100-100) | 90 (90-90) |
| desktop | `/privacy` | 99 (99-100) | 95 (95-95) | 100 (100-100) | 90 (90-90) |
| desktop | `/refunds` | 90 (87-95) | 95 (95-95) | 100 (100-100) | 90 (90-90) |

## mobile `/` (median run 1)

Host CPU benchmarkIndex 804. Metrics: first-contentful-paint 1.4 s, largest-contentful-paint 4.5 s, total-blocking-time 4,630 ms, cumulative-layout-shift 0, speed-index 5.4 s, server-response-time Root document took 40 ms.

- performance: `largest-contentful-paint` Largest Contentful Paint (4.5 s)
- performance: `total-blocking-time` Total Blocking Time (4,630 ms)
- performance: `speed-index` Speed Index (5.4 s)
- performance: `cache-insight` Use efficient cache lifetimes (Est savings of 1 KiB)
- performance: `duplicated-javascript-insight` Duplicated JavaScript (Est savings of 5 KiB)
- performance: `forced-reflow-insight` Forced reflow
- performance: `lcp-breakdown-insight` LCP breakdown
- performance: `legacy-javascript-insight` Legacy JavaScript (Est savings of 57 KiB)
- performance: `network-dependency-tree-insight` Network dependency tree
- performance: `render-blocking-insight` Render-blocking requests
- performance: `interactive` Time to Interactive (7.9 s)
- performance: `max-potential-fid` Max Potential First Input Delay (1,370 ms)
- performance: `unused-javascript` Reduce unused JavaScript (Est savings of 28 KiB)
- performance: `bootup-time` Reduce JavaScript execution time (5.0 s)
- performance: `mainthread-work-breakdown` Minimize main-thread work (13.0 s)
- performance: `bf-cache` Page prevented back/forward cache restoration (3 failure reasons)
- accessibility: `color-contrast` Background and foreground colors do not have a sufficient contrast ratio.
- accessibility: `link-in-text-block` Links rely on color to be distinguishable.
- seo: `meta-description` Document does not have a meta description
- seo: `link-text` Links do not have descriptive text (1 link found)

## mobile `/terms` (median run 3)

Host CPU benchmarkIndex 1938. Metrics: first-contentful-paint 1.1 s, largest-contentful-paint 1.1 s, total-blocking-time 640 ms, cumulative-layout-shift 0, speed-index 1.6 s, server-response-time Root document took 50 ms.

- performance: `total-blocking-time` Total Blocking Time (640 ms)
- performance: `cache-insight` Use efficient cache lifetimes (Est savings of 1 KiB)
- performance: `duplicated-javascript-insight` Duplicated JavaScript (Est savings of 5 KiB)
- performance: `legacy-javascript-insight` Legacy JavaScript (Est savings of 57 KiB)
- performance: `network-dependency-tree-insight` Network dependency tree
- performance: `render-blocking-insight` Render-blocking requests (Est savings of 70 ms)
- performance: `interactive` Time to Interactive (4.6 s)
- performance: `max-potential-fid` Max Potential First Input Delay (280 ms)
- performance: `unused-javascript` Reduce unused JavaScript (Est savings of 106 KiB)
- performance: `bf-cache` Page prevented back/forward cache restoration (4 failure reasons)
- accessibility: `link-in-text-block` Links rely on color to be distinguishable.
- seo: `meta-description` Document does not have a meta description

## mobile `/privacy` (median run 2)

Host CPU benchmarkIndex 1451. Metrics: first-contentful-paint 1.1 s, largest-contentful-paint 1.1 s, total-blocking-time 340 ms, cumulative-layout-shift 0, speed-index 1.5 s, server-response-time Root document took 40 ms.

- performance: `total-blocking-time` Total Blocking Time (340 ms)
- performance: `cache-insight` Use efficient cache lifetimes (Est savings of 1 KiB)
- performance: `duplicated-javascript-insight` Duplicated JavaScript (Est savings of 5 KiB)
- performance: `legacy-javascript-insight` Legacy JavaScript (Est savings of 57 KiB)
- performance: `network-dependency-tree-insight` Network dependency tree
- performance: `render-blocking-insight` Render-blocking requests (Est savings of 90 ms)
- performance: `interactive` Time to Interactive (4.4 s)
- performance: `max-potential-fid` Max Potential First Input Delay (240 ms)
- performance: `unused-javascript` Reduce unused JavaScript (Est savings of 107 KiB)
- performance: `bf-cache` Page prevented back/forward cache restoration (4 failure reasons)
- accessibility: `link-in-text-block` Links rely on color to be distinguishable.
- seo: `meta-description` Document does not have a meta description

## mobile `/refunds` (median run 1)

Host CPU benchmarkIndex 2498. Metrics: first-contentful-paint 1.1 s, largest-contentful-paint 1.1 s, total-blocking-time 340 ms, cumulative-layout-shift 0, speed-index 1.8 s, server-response-time Root document took 40 ms.

- performance: `total-blocking-time` Total Blocking Time (340 ms)
- performance: `cache-insight` Use efficient cache lifetimes (Est savings of 1 KiB)
- performance: `duplicated-javascript-insight` Duplicated JavaScript (Est savings of 5 KiB)
- performance: `legacy-javascript-insight` Legacy JavaScript (Est savings of 57 KiB)
- performance: `network-dependency-tree-insight` Network dependency tree
- performance: `render-blocking-insight` Render-blocking requests (Est savings of 100 ms)
- performance: `interactive` Time to Interactive (4.3 s)
- performance: `max-potential-fid` Max Potential First Input Delay (180 ms)
- performance: `unused-javascript` Reduce unused JavaScript (Est savings of 112 KiB)
- performance: `bf-cache` Page prevented back/forward cache restoration (4 failure reasons)
- accessibility: `link-in-text-block` Links rely on color to be distinguishable.
- seo: `meta-description` Document does not have a meta description

## desktop `/` (median run 4)

Host CPU benchmarkIndex 945.5. Metrics: first-contentful-paint 0.3 s, largest-contentful-paint 1.4 s, total-blocking-time 410 ms, cumulative-layout-shift 0, speed-index 1.0 s, server-response-time Root document took 50 ms.

- performance: `largest-contentful-paint` Largest Contentful Paint (1.4 s)
- performance: `total-blocking-time` Total Blocking Time (410 ms)
- performance: `cache-insight` Use efficient cache lifetimes (Est savings of 1 KiB)
- performance: `duplicated-javascript-insight` Duplicated JavaScript (Est savings of 5 KiB)
- performance: `image-delivery-insight` Improve image delivery (Est savings of 7 KiB)
- performance: `legacy-javascript-insight` Legacy JavaScript (Est savings of 57 KiB)
- performance: `network-dependency-tree-insight` Network dependency tree
- performance: `render-blocking-insight` Render-blocking requests
- performance: `max-potential-fid` Max Potential First Input Delay (220 ms)
- performance: `unused-javascript` Reduce unused JavaScript (Est savings of 63 KiB)
- performance: `bf-cache` Page prevented back/forward cache restoration (3 failure reasons)
- accessibility: `color-contrast` Background and foreground colors do not have a sufficient contrast ratio.
- accessibility: `link-in-text-block` Links rely on color to be distinguishable.
- seo: `meta-description` Document does not have a meta description
- seo: `link-text` Links do not have descriptive text (1 link found)

## desktop `/terms` (median run 1)

Host CPU benchmarkIndex 829.5. Metrics: first-contentful-paint 0.3 s, largest-contentful-paint 0.3 s, total-blocking-time 240 ms, cumulative-layout-shift 0, speed-index 0.9 s, server-response-time Root document took 50 ms.

- performance: `total-blocking-time` Total Blocking Time (240 ms)
- performance: `cache-insight` Use efficient cache lifetimes (Est savings of 1 KiB)
- performance: `duplicated-javascript-insight` Duplicated JavaScript (Est savings of 5 KiB)
- performance: `legacy-javascript-insight` Legacy JavaScript (Est savings of 57 KiB)
- performance: `network-dependency-tree-insight` Network dependency tree
- performance: `render-blocking-insight` Render-blocking requests
- performance: `max-potential-fid` Max Potential First Input Delay (180 ms)
- performance: `unused-javascript` Reduce unused JavaScript (Est savings of 113 KiB)
- performance: `bf-cache` Page prevented back/forward cache restoration (4 failure reasons)
- accessibility: `link-in-text-block` Links rely on color to be distinguishable.
- seo: `meta-description` Document does not have a meta description

## desktop `/privacy` (median run 1)

Host CPU benchmarkIndex 903.5. Metrics: first-contentful-paint 0.3 s, largest-contentful-paint 0.3 s, total-blocking-time 90 ms, cumulative-layout-shift 0, speed-index 0.7 s, server-response-time Root document took 50 ms.

- performance: `cache-insight` Use efficient cache lifetimes (Est savings of 1 KiB)
- performance: `duplicated-javascript-insight` Duplicated JavaScript (Est savings of 5 KiB)
- performance: `legacy-javascript-insight` Legacy JavaScript (Est savings of 57 KiB)
- performance: `network-dependency-tree-insight` Network dependency tree
- performance: `render-blocking-insight` Render-blocking requests
- performance: `unused-javascript` Reduce unused JavaScript (Est savings of 103 KiB)
- performance: `bf-cache` Page prevented back/forward cache restoration (4 failure reasons)
- accessibility: `link-in-text-block` Links rely on color to be distinguishable.
- seo: `meta-description` Document does not have a meta description

## desktop `/refunds` (median run 1)

Host CPU benchmarkIndex 392.5. Metrics: first-contentful-paint 0.5 s, largest-contentful-paint 0.5 s, total-blocking-time 260 ms, cumulative-layout-shift 0, speed-index 1.2 s, server-response-time Root document took 40 ms.

- performance: `total-blocking-time` Total Blocking Time (260 ms)
- performance: `cache-insight` Use efficient cache lifetimes (Est savings of 1 KiB)
- performance: `duplicated-javascript-insight` Duplicated JavaScript (Est savings of 5 KiB)
- performance: `legacy-javascript-insight` Legacy JavaScript (Est savings of 57 KiB)
- performance: `network-dependency-tree-insight` Network dependency tree
- performance: `render-blocking-insight` Render-blocking requests
- performance: `max-potential-fid` Max Potential First Input Delay (140 ms)
- performance: `bf-cache` Page prevented back/forward cache restoration (4 failure reasons)
- accessibility: `link-in-text-block` Links rely on color to be distinguishable.
- seo: `meta-description` Document does not have a meta description
