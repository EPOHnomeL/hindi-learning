---
type: grilling
blocked_by: []
---

# Direct (manual) course editing

## Question

**Where it stands:** needs-triage (to-scope — captured 2026-07-08; not built)

**Updated 2026-12-07** (verified by reading the code; the "not built" above and
parts of the 2026-07-10 comment are stale). Read this before grilling, so the
session does not re-decide shipped things:

- **Already shipped:** in-place prose editing of source Lessons (`editLesson`) and
  References (`editReference`); a translated Edition's title and mission in place
  (`translate.editEditionText`, commit `a2cb844`, 2026-07-13), its Lessons
  (`editTranslatedLesson`) and its References (`editTranslatedReference`, commit
  `f3ab514`, 2026-08-31), so the two Example fixes below no longer need a full
  re-translate; renaming a Lesson or Reference in the editor view (same commit);
  renaming a Resource from the reader sidebar (`resources.renameResource`, commit
  `023580c`, 2026-09-21); deleting a Lesson (`deleteLesson`) and a whole course
  (`deleteTopic`, ticket 03). The AI-assisted counterpart this ticket links as
  "issue 01" is now the deferred note
  `../assets/deferred/ai-assisted-course-editing.md`.
- **Course settings moved.** `CourseSettings.tsx` is rendered only by the manage
  route's Course settings tab (`/courses/<slug>/manage`, since 2026-09-08), not
  from a dashboard kebab.
- **Still not built, from the 2026-07-10 list:** reordering Lessons (no resequence
  mutation in `convex/`); changing a quiz's structure (`editLesson` still refuses
  a save that changes quiz-marker counts, `convex/content/authoring.ts`); an
  owner removing a Resource (only the operator's PUBLISH_SECRET-guarded
  `removeResourceAdmin` exists).
- **The review/approve gate** is partly answered elsewhere: publishing now exists
  per Edition (`publishedEditions`, ADR 0024), but Lessons still go live to
  holders as authored. See ticket 04.

Vocabulary: [`CONTEXT.md`](../../../../CONTEXT.md) (Topic, Lesson, Reference, Mission, Resource, Frontier). Relates to [ADR 0003](../../../../docs/adr/0003-immutable-lessons-mutable-references.md) (immutable Lessons, mutable References). The **AI-assisted** counterpart is [issue 01](01-ai-assisted-course-editing.md) — this is the hands-on, direct-manipulation path.

## Want

Let a course owner **edit their course directly** in the app — by hand, not by instructing the AI (that's [issue 01](01-ai-assisted-course-editing.md)). Extend the editing that already exists into a real course-editing surface.

## What exists today

[`CourseSettings.tsx`](../../../../src/app/_components/CourseSettings.tsx) already lets the owner: **rename** the Topic, **edit the Mission**, set the **Emblem**, and manage the **Completion** lifecycle. The gaps below are what "edit the course" still lacks.

## Example fixes (real cases)

Two real defects found while reviewing the **Afrikaans Edition** of a course. The **root cause** was fixed in the `translate` skill's fidelity rules ([`.agents/skills/translate/SKILL.md`](../../../../.agents/skills/translate/SKILL.md), commit `9b9fdcb`) so *future* translations get it right — but the **already-published Editions still carry the errors**, and today the only remedy is a **full re-translate** of the whole Edition (the panel's retry). These are exactly the small, targeted corrections a direct editor should let an owner make **in place**:

1. **Untranslated concept terms.** The Afrikaans Edition left the English study-science terms *storage strength*, *spacing*, and *interleaving* untranslated — in an `<h2>` heading and in running prose — even though sibling terms were translated (*retrieval* → *herwinning*). The owner wants to fix just those items, not re-run the translation.
2. **Scripture back-translated instead of quoted.** Bible verses in a non-English Edition were re-translated from the English source rather than quoting the target language's commonly-used **published** Bible translation (e.g. the Afrikaanse Bybel). The owner wants to paste the correct published wording into the affected verses.

Both are edits to a **translated Edition item** (a `translations` row keyed `(topicId, lang, kind, key)`), **not** to the English source — a scope the acceptance below must cover, since direct editing today stops at the source course. See the course-translation feature ([`docs/translation.md`](../../../../docs/translation.md)).

## Acceptance (to refine at triage)

- **Reorder Lessons**, and **retire / hide** a Lesson from the course view. Lessons stay **immutable** (ADR 0003): "delete a Lesson" = retire/hide it; "edit a Lesson" = supersede it with a revised one — never mutate in place.
- **Edit References** in place (References are mutable per ADR 0003).
- **Manage Resources post-seed** — add/remove the sources a course is grounded in after the initial Seed.
- Edit **quiz Questions** inside a Lesson (delete/rewrite) — respecting Lesson immutability (supersede, not mutate).
- **Edit a translated Edition item in place** — correct an individual translated title / Lesson / Reference of an Edition without a full re-translate (see [Example fixes](#example-fixes-real-cases)). The English source and each Edition are edited independently; an edit to a Lesson's translated HTML must still pass the positional quiz-structure guard (`publishTranslation`), same as a routine-published translation.
- All edits are **owner-only**; a **review/approve gate** applies before shared / company-wide readers see changes (shared with [issue 01](01-ai-assisted-course-editing.md) — the gate does not exist today; Lessons auto-publish).
- An owner edit never silently changes content a reader has already completed without a visible version bump.

## Depends on

- The **review/approve gate** (new — Lessons auto-publish today), shared with [issue 01](01-ai-assisted-course-editing.md).

## Notes

- Distinct from [issue 01](01-ai-assisted-course-editing.md) (AI-assisted "direct and build"). This ticket is the manual editor: buttons and forms, no agent.
- To-scope only; not built.

## Comments

### EPOHnomeL — 2026-07-10

**Verified 2026-07-10 (main @ 1b2db94) — partially stale since the 2026-07-08 audit.**

Already shipped: in-place prose editing via hover pencil for source lessons (content.ts:234-343), references (content.ts:426-449), and translated Editions (content.ts:457-550); lesson delete with full cascade (`deleteLesson`, content.ts:357, commit bce05ab + 7e9ddc1); rename/Mission editing; resource add.

**Actual remaining scope:** reorder lessons (no resequence mutation; `seq` fixed at publish), edit quiz questions (`editLesson` refuses quiz-structure changes, content.ts:322-332), remove a resource (no mutation exists), and the review/approve gate (shared with #16).

## Done when

The direct-editing surface is specced — which fields and entities are hand-editable, how an in-place Edition correction avoids a full re-translate, and how ADR 0003 immutability is respected.

<!-- Migrated 2026-07-30 from GitHub issue #60 (filed 2026-07-24), when this repo retired
     its remote tracker; see docs/agents/issue-tracker.md. -->

<!-- Moved 2026-09-01 from `course-authoring/02` during the .plan consolidation (33 map dirs to 7 active maps).
     Renumbered because `blocked_by` is map-local; the old number stays that ticket's identity in the donor map's history. -->
