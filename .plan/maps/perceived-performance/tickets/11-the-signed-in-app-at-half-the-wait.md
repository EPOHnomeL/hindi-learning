---
type: task
blocked_by: []
---
# The signed-in app at half the wait

## Question

Filed and resolved 2026-12-23. The operator asked for the signed-in app to be at least
50% faster than it was after ticket [08](08-should-the-first-paint-come-from-the-server.md)
shipped, and reported courses not loading.

## Answer

Built 2026-12-23. **Every move measured inside the app takes at least 63% less time.
Opening a page from scratch does not reach 50%**, and only improves with the server move.

Measured in a real browser, signed in, on production builds of `55d03a8c` and of this
work, against a throwaway local Convex with 8 courses of 40 Lessons. Median of 6 runs
each, interleaved. Milliseconds until the Lesson or Reference body was on screen, or
the course card for the dashboard. The pointer rested on a link for 100 ms before each
click; that rest is not counted.

| Step | Before | After | After, server in Dublin |
| --- | --- | --- | --- |
| Course card to its Lesson | 2037 | 707 | 695 |
| Jump to an unvisited Lesson | 907 | 78 | 81 |
| Open a Reference | 1265 | 463 | 452 |
| Open the dashboard from scratch | 550 | 552 | 406 |
| Open a Lesson link from scratch | 807 | 869 | 640 |

The network was simulated: browser to Convex 224 ms there and back (measured to
production at 234 to 256 ms), page requests 280 ms to the current Virginia server and
214 ms to Dublin, server to Convex 76 ms from Virginia and 2 ms from Dublin. Those
server distances are estimates, so **the Dublin column is a forecast until it is
deployed and measured**. The 807 to 869 difference is within the spread of the runs.

What was built:

- Moves inside a course stay in the browser ([ADR 0039](../../../../docs/adr/0039-moves-inside-a-course-stay-in-the-browser.md)).
- A course, Lesson or Reference starts loading when the reader reaches for its link.
- `vercel.json` moves the server functions from `iad1` to `dub1`, beside Convex.
- The tenant lookup runs once per request and alongside the page's other reads.
- **Courses not loading:** a phone returning from the background can hold a Convex
  connection that is dead but not closed, and Convex waits up to 60 s before replacing
  it. `src/lib/liveSocket.ts` replaces it on return. With the connection silenced on
  purpose, a Lesson took 33.7 s on production and 0.9 s on the new build. Analytics from
  the operator's phone fit this cause but do not prove it.

Walked in a browser on the new build and compared with the old: card to Lesson, Lesson
to Lesson, Reference, Glossary card link, back and forward, refresh, manage and back,
Next, `?lang`, ctrl-click, Home and back, an unknown Lesson, and the Guest reader. Both
behaved the same. **Not walked:** a real phone, or an Edition with a second language.
