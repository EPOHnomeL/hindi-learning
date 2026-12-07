---
type: grilling
blocked_by: [02]
---
# Design foundation: tokens, components, tenant theming

> `/wayfinder .plan/maps/ui-overhaul/tickets/03-design-foundation.md`

## Question

The root cause of "looks amateur" is hand-rolled Tailwind with no shared system.
`src/design/tokens.ts` carries colour only, which is why radii are typed by hand
(`rounded-[10px]`, `rounded-[11px]`, `rounded-xl`) with no rule. Decide the
foundation every surface redesign consumes:

- **Library or own it.** shadcn/ui is the obvious candidate on this stack, against
  formalising the hand-rolled `ui.tsx` set. Pick one.
- **The token set**: typography scale, spacing, colour roles, radii, elevation.
- **Whitelabel**: how per-tenant branding maps onto those tokens. The foundation must
  keep tenant theming expressible rather than fight it.
- **The direction**, chosen against Mobbin references for learning apps.

(Updated 2026-12-07: the premise still holds for tokens, but part of the foundation has
since landed elsewhere. `src/design/tokens.ts` still carries the 14 colour tokens only,
there is no shadcn (`components.json` absent) and hand-typed radii remain
(`rounded-[10px]` in 11 places, `rounded-[11px]` in one). What changed, all from the
[fluid-interface](../../fluid-interface/map.md) map on 2026-09-18: a tracking and
leading scale in `@theme` in `src/styles/globals.css` (`8b81361`, type), one
translucent `.chrome` material with size-matched shadows (`25072c3`), and one shared
enter and exit motion path for dialogs, sheets, menus and toasts (`b0a2533`).
`ConfirmDialog` in `ui.tsx` is the confirm primitive the manage route already uses.
They are existing input to this grilling, alongside the technical-foundation 03 shadcn
overlap the map's Notes already flag.)

## Done when

The foundation is named precisely enough that a per-surface redesign ticket can be
written and worked without reopening any of these four.
