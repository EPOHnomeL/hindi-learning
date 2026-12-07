---
type: grilling
blocked_by: []
---

> `/wayfinder .plan/maps/technical-foundation/tickets/13-live-usd-zar-rate.md`
> (Updated 2026-12-07: repointed from the pre-2026-09-01 path `marketplace/tickets/05`.)

# Replace the committed USD→ZAR rate with a live one

## Question

[Donation functionality](../../marketplace/tickets/03-donation-link-and-prompt.md) put the USD→ZAR rate in a
**committed constant**, changed by deploy — consistent with the landing page it
serves, and accepting one named cost: **it goes stale if nobody watches it.** A
stale rate is not cosmetic here. The donor types dollars and is charged Rand, so a
drifted constant means the "$50" they agreed to and the Rand their bank shows have
quietly diverged — the exact anti-surprise problem the disclosure line exists to
prevent.

(Updated 2026-12-07: the constant has moved and gained a second consumer, which widens this
ticket. Since `35eb877` (2026-08-06) the rates live in `convex/rates.ts`, not the donation
rail: `USD_ZAR_RATE = 18.4` and a new `EUR_ZAR_RATE = 19.8`, read by `convex/donations.ts`
and by regional pricing (`convex/regions.ts` `chargeCents`, called from
`market.startCheckout`, ywampotch-launch ticket 11), where a seller's $10 or €10 Edition
price is charged in Rand. So a stale rate now mischarges buyers as well as donors, and any
live source must cover EUR too. Two of the questions below are partly settled in code:
the rounding is `Math.round` on integer cents, and both constants are set deliberately
slightly UNDER market so the Rand charge never exceeds the buyer's own conversion (comment
in `convex/rates.ts`). The donation `checkoutFields` and `config` are still queries, and
`startCheckout` is a mutation, so neither can fetch a rate. Verified by reading the code.)

Requested at grilling time (2026-08-01) as an explicit follow-up. What needs deciding:

- **Source.** Which FX feed, and is it free at this volume? What are its rate
  limits and its licence terms for commercial use? (This part is a `research`
  question and may want splitting out.)
- **Where the fetch happens.** A rate lookup is a network call, so in Convex it
  must be an **action**, not a query or mutation — and the signed-fields call is
  currently a pure unauthenticated *query* (decision 12 on ticket 03). Does that
  query become an action, or does a scheduled job cache the rate into a row the
  query reads? The cached-row shape keeps the checkout path synchronous and is
  probably the answer.
- **Failure mode.** The feed is down when a donor clicks Donate. Fall back to the
  last cached rate, fall back to the committed constant, or refuse the donation?
  Refusing is the only option that never mischarges and the only one that loses
  money.
- **Staleness bound.** How old may a cached rate be before it is not used? An hour,
  a day, never expires?
- **Rounding and direction.** Round the derived Rand up or down, and to what? A
  consistent direction is worth choosing deliberately rather than inheriting
  whatever `Math.round` does.
- **Whether it should exist at all.** Honest counter-case: at low donation volume a
  human editing one constant when the rand moves may beat a cache, a scheduler, a
  staleness rule and a failure path. If that is the conclusion, rule this out of
  scope and keep the constant.

## Done when

The Answer records: the chosen rate source (or a decision to keep the constant);
where the fetch runs and how the checkout path stays synchronous; the staleness
bound; the behaviour when the feed is unavailable; and the rounding rule — plus the
implementation ticket(s) that follow, or an out-of-scope ruling.

<!-- Moved 2026-09-01 from `marketplace/05` into the technical-foundation map, which groups this repo’s scalability, refactoring and code-architecture work. Renumbered to 13 because `blocked_by` is map-local and the old numbers collided. Inbound links across `.plan/` were repointed in the same commit. -->
