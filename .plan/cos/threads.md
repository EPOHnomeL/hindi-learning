# Thread registry

Numbered in queue order on 2026-12-07. No new threads were created: the three existing ones already covered the work, so they were renamed with their queue number (fewer threads, per [user-preferences.md](user-preferences.md)).

| # | Thread (renamed 2026-12-07) | Was | Thread id | Waiting on Jonathan |
|---|---|---|---|---|
| 1 | 1. Deploy: Skew Protection, then push main | PostHog and Convex MCP Connections | `4bb92b1a-cd27-4117-b850-7c98eb15c66c` | Vercel Skew Protection toggle, then a yes to push 5 commits |
| 2 | 2. Lighthouse: measure production | Lighthouse harness and baseline | `mcp:launch:0cddf87828bddb0bbe80d0fcf230e8e46ae9d89cdc98f210f5691a324a4cbd04` | after deploy: one signed-in check of `/`, then the PostHog-deferral call if `/` is under 90 |
| 3 | 3. English voices: Andrew render, then upload | Open English Speech Model Alternatives | `173dce3b-9ade-4821-b463-180d95e664b5` | Andrew wait vs `en-US-AndrewNeural`; a second push yes for the voice switch |

Chief of staff thread: `6dde7d27-f00e-4bf7-a85d-a2dd96799015`.

## State log

- 2026-12-07: TTS status widget thread (`mcp:launch:bdfd2c09...`, Work project) done and settled by thread 3: `C:\Code\tools\tts-monitor\scan.py` now matches edge-tts renders.
- 2026-12-07: thread 1 found no Convex MCP configured anywhere; Jonathan then added the PostHog source-map env vars on Vercel ("okay added"). Thread 1 is waiting on Skew Protection and a push decision. `main` is 5 ahead of origin: `9908b4f`, `1a4d2d9` (thread 1) and `e03cc70`, `6ce470d`, `bbf1197` (thread 2). One push ships both.
- 2026-12-07: thread 2 committed SEO `<head>` fix, server-rendered Landing and a still backdrop. Local runs: SEO 82 to 91 on `/`, mobile `/` performance 80 to 84 (was 58 to 72). Expects production `/` in the low to mid 80s because of about 150 KB PostHog scripts. Tickets 02 and 05 stay claimed until production is measured and the signed-in path is checked.
- 2026-12-07: thread 3: Ava done, 72 lessons, no failures. Andrew 23/56 on prophetic-school with the paragraph-split renderer. Voice switch code is the uncommitted `convex/narrationVoices.ts` and its tests.
- 2026-12-07 (thread 1 report): done and settled. `main` level with origin at `e35c7d9`; production `dpl_9yoCbw14SgCve1pGjBhhKH45JY2r` (`82d3149`) READY. Source maps upload ("57 chunk(s) uploaded"; 187 symbol sets in PostHog). Skew Protection dropped: needs Vercel Pro, team is on Hobby, upgrade declined; the 5-minute chunk-reload cooldown (`9908b4f`) covers old tabs, recorded in `docs/agents/project-context.md` (`82d3149`). Both AuthTokenRefreshFailed issues resolved; the two ChunkLoadError issues stay active about a week to watch the fix.
- 2026-12-07: thread 2 is now current. CoS told it production is live so it can rerun its harness against production (no PageSpeed Insights without Jonathan's yes).
- 2026-12-07 (thread 2 report): production `e35c7d9`, mobile medians of 5. SEO 100 on the legal pages and 91 on `/` (were 90 and 82). `/` performance 65 (range 62 to 81, was 50), LCP 3.5 to 3.7 s (was up to 6.0 s); not yet 90. Committed `185149d`; 02 and 05 stay claimed. Waiting on Jonathan, about 10 min: the signed-in walk of `/` (sign in, reload, expect skeleton then Dashboard) and the call on deferring PostHog replay, surveys and chat on the public pages. Output `.plan/maps/lighthouse/assets/2026-12-07-after/summary.md`.
- 2026-12-07 12:03: queue brought in line with the changed `/work-queue` skill. Sidebar: 3 unsettled threads (CoS, 2, 3), inside the budget. Flow page cut to two rows (deploy gate row and cards removed). Board row written: live, 2 steps left, 15 min (step 2 about 10, step 3 about 5), 3 threads. Step 3 keeps its thread as the next step; it is agent-busy until Andrew's render finishes.
