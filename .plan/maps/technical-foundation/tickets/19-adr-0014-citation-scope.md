---
type: grilling
blocked_by: []
---
# ADR 0014 is cited far more narrowly than its own scope

## Question

`convex/routine.ts` cites
[ADR 0014](../../../../docs/adr/0014-provider-agnostic-teaching-runtime-two-lines.md) three
times (lines 32, 540 and 660, verified 2026-09-01) as the rationale for the shipped per-course
authoring Provider field. (Updated 2026-12-07: the three `routine.ts` citations now sit at
lines 36, 727 and 882, and the citation has spread well beyond `routine.ts`. `grep -rn 0014
convex src` finds it in `convex/authoring.ts:1`, `convex/content/authoring.ts:31`,
`convex/geminiClient.ts:4`, `convex/modelCall.ts:24`, `convex/openrouter.ts:25`,
`convex/openrouterClient.ts:2`, `convex/schema.ts:145` and `:402`, and
`src/app/_components/Dashboard.tsx:834`, twelve sites in all. ADR 0014 itself is unchanged
since `9344ec1` on 2026-06-30 and still reads `Status: proposed (not yet built ...)`, so the
question below is still open; option 1 now means narrowing twelve citations, not three.)
But the ADR's real scope is much larger: a BYOK line, an Agent-SDK
port, and per-customer metering. It is still `status: proposed (not yet built)`.

So the code cites a proposed ADR as the authority for one small piece of it, and a reader who
follows the citation lands on a document mostly describing things that do not exist.

`architecture-deepening/05` found this, deliberately left the ADR untouched, and recorded it as
**awaiting the user's sign-off**. It has been waiting since that map closed, which is why it is
now a ticket here.

**This needs a human decision, which is why it is a grilling and not a task.** Two options were
named:

1. **Narrow the citation** so `routine.ts` points at only the part of 0014 that shipped.
2. **Split the ADR** into the decision that shipped (per-course authoring Provider) and the
   ones that did not (BYOK, Agent-SDK port, metering).

Constraint from this repo's conventions: **never rewrite an ADR to correct it.** A stale ADR
gets a superseding ADR, and the original stands as the record of what was decided and when.
Option 2 therefore means a new ADR plus a status change on 0014, not an edit to its body. Note
also that [12](12-cost-instrumentation.md) explicitly defers full per-run accounting to 0014's
runtime, so whatever this decides should leave that pointer valid.

## Done when

The Answer picks 1 or 2, and either the citation is narrowed or the superseding ADR is written.
`docs/adr/` and `convex/routine.ts` agree afterwards.
