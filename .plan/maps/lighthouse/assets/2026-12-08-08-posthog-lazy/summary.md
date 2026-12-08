# Lighthouse 13.6.0: https://www.my-course.app

Measured 2026-12-08T18:27:36.146Z, 3 runs per URL per preset, Playwright Chromium.
Scores are the median run; brackets are min-max across runs.

| preset | path | performance | accessibility | best-practices | seo |
| --- | --- | --- | --- | --- | --- |
| mobile | `/` | 97 (92-98) | 100 (100-100) | 100 (100-100) | 100 (100-100) |
| mobile | `/terms` | 99 (99-100) | 100 (100-100) | 100 (100-100) | 100 (100-100) |
| mobile | `/privacy` | 99 (99-100) | 100 (100-100) | 100 (100-100) | 100 (100-100) |
| mobile | `/refunds` | 100 (100-100) | 100 (100-100) | 100 (100-100) | 100 (100-100) |

## mobile `/` (median run 2)

Host CPU benchmarkIndex 2453. Metrics: first-contentful-paint 1.1 s, largest-contentful-paint 1.1 s, total-blocking-time 200 ms, cumulative-layout-shift 0, speed-index 1.2 s, server-response-time Root document took 20 ms.

Transfer bytes (median): total 458695, script 216751, font 188817, document 28723, image 0, third-party 0.

- performance: `total-blocking-time` Total Blocking Time (200 ms)
- performance: `legacy-javascript-insight` Legacy JavaScript (Est savings of 11 KiB)
- performance: `network-dependency-tree-insight` Network dependency tree
- performance: `render-blocking-insight` Render-blocking requests (Est savings of 30 ms)
- performance: `max-potential-fid` Max Potential First Input Delay (220 ms)
- performance: `unused-javascript` Reduce unused JavaScript (Est savings of 20 KiB)
- performance: `bf-cache` Page prevented back/forward cache restoration (3 failure reasons)

## mobile `/terms` (median run 1)

Host CPU benchmarkIndex 2466. Metrics: first-contentful-paint 1.1 s, largest-contentful-paint 1.1 s, total-blocking-time 110 ms, cumulative-layout-shift 0, speed-index 1.1 s, server-response-time Root document took 20 ms.

Transfer bytes (median): total 293079, script 179678, font 61255, document 26964, image 0, third-party 0.

- performance: `legacy-javascript-insight` Legacy JavaScript (Est savings of 11 KiB)
- performance: `network-dependency-tree-insight` Network dependency tree
- performance: `render-blocking-insight` Render-blocking requests (Est savings of 140 ms)
- performance: `max-potential-fid` Max Potential First Input Delay (170 ms)
- performance: `bf-cache` Page prevented back/forward cache restoration (4 failure reasons)

## mobile `/privacy` (median run 1)

Host CPU benchmarkIndex 2468.5. Metrics: first-contentful-paint 1.1 s, largest-contentful-paint 1.1 s, total-blocking-time 110 ms, cumulative-layout-shift 0, speed-index 1.1 s, server-response-time Root document took 20 ms.

Transfer bytes (median): total 293367, script 179656, font 61256, document 27223, image 0, third-party 0.

- performance: `legacy-javascript-insight` Legacy JavaScript (Est savings of 11 KiB)
- performance: `network-dependency-tree-insight` Network dependency tree
- performance: `render-blocking-insight` Render-blocking requests (Est savings of 140 ms)
- performance: `max-potential-fid` Max Potential First Input Delay (170 ms)
- performance: `bf-cache` Page prevented back/forward cache restoration (4 failure reasons)

## mobile `/refunds` (median run 1)

Host CPU benchmarkIndex 2456. Metrics: first-contentful-paint 1.1 s, largest-contentful-paint 1.1 s, total-blocking-time 80 ms, cumulative-layout-shift 0, speed-index 1.1 s, server-response-time Root document took 20 ms.

Transfer bytes (median): total 290621, script 179677, font 61257, document 24502, image 0, third-party 0.

- performance: `legacy-javascript-insight` Legacy JavaScript (Est savings of 11 KiB)
- performance: `network-dependency-tree-insight` Network dependency tree
- performance: `render-blocking-insight` Render-blocking requests (Est savings of 120 ms)
- performance: `max-potential-fid` Max Potential First Input Delay (130 ms)
- performance: `bf-cache` Page prevented back/forward cache restoration (3 failure reasons)
