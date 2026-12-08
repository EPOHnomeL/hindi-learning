---
type: task
blocked_by: [01]
---
# The public images weigh what they render

## Question

`public/images/founder.png` is **2.2 MB** (measured 2026-09-21). It is the only raster
on the landing page, it renders into a box capped at `max-w-[16rem]`, and its `sizes` is
`(min-width: 1024px) 16rem, 60vw`. It is roughly two orders of magnitude larger than the
pixels it draws.

It does go through `next/image` with `fill` and a correct `sizes`
(`src/app/_components/Landing.tsx:338`), and `next.config.js` sets no `images` config, so
the Vercel optimizer is on and will serve a resized modern format. So the wire cost on a
deploy is probably not 2.2 MB, and this ticket must not assume it is. What the
source weight does cost regardless:

- the **first** request for each variant pays an optimizer cold miss on a 2.2 MB decode;
- every clone, every CI checkout and the repo itself carries it;
- the same photo already went stale once as a crop (the comment at that call site
  records a centred square cutting the face in half), so it will be re-exported again,
  and re-exporting from a right-sized source is cheaper than from this one.

01 will say whether Lighthouse actually fires "Properly size images", "Serve images in
modern formats" or "Efficiently encode images" on `/`. **Start from that list, not from
this ticket's suspicion.**

The other public rasters, for completeness: `public/ywampotch-logo-mark.jpg` (68 KB),
`public/ywampotch-logo-banner.webp` (6.9 KB), `public/favicon.ico` (14.7 KB).
`public/icon.svg` is 587 B and fine.

What to get right rather than guess:

- **Tenant logos are not static assets and are not this ticket.** `Brand.tsx` and
  `SignIn.tsx` render `tenant.logoUrl` through a plain `<img>` with an explicit
  eslint-disable, because it is a Convex storage URL at an arbitrary aspect. Whether
  those want optimizing is a different question with a different answer, and the
  `object-contain` logo-slot reasoning in `Brand.tsx` is load-bearing. Leave it.
- **The `onError` fallback must survive.** The portrait is conditional on
  `portrait !== false` and falls back to no aside at all, which is how the section
  behaves for a tenant with no photograph. Do not lose that.
- **The crop is anchored `object-left` on purpose.** A re-export must not re-centre the
  face. The comment at the call site says why.

## Done when

- No "properly size images", "modern image formats" or "efficiently encode images"
  finding fires on any of the four public URLs, checked with the 01 harness.
- `public/images/founder.png` is replaced by a source sized for the box it renders into,
  with the before and after byte counts in the Answer.
- The founder section still renders correctly at both breakpoints with the face
  correctly framed, and still degrades to no aside when the image is missing. Walked,
  not inferred.
- The Answer lists every public raster it touched and what it left alone, so the next
  session does not re-audit the same files.

## Answer

Built and shipped 2026-12-08 in `c96c57a` (`perf(landing): size the founder photo for its box
and encode at q60`), pushed to production with Jonathan's go-ahead and re-scored there.

**What the 01 harness actually fired.** One image finding, on one URL and preset:
`image-delivery-insight` on desktop `/`, "Increasing the image compression factor could
improve this image's download size", 7303 of 21154 bytes, on the optimizer's
`/_next/image?url=/images/founder.png&w=384&q=75` WebP. Never on mobile (the portrait is lazy
and below the fold, so the mobile runs never fetch it) and never on `/terms`, `/privacy` or
`/refunds`. "Properly size images" and "modern formats" did not fire anywhere: the optimizer
already served a resized WebP. So the 2.2 MB source was never the wire cost, as the Question
suspected.

**Why a smaller source alone would not have cleared it.** The insight
(`@paulirish/trace_engine` `ImageDelivery.js`) fires when bytes exceed one sixth of a byte
per *visible* source pixel plus 4 KiB. The 384x288 variant shows a 288x288 crop under
`object-cover object-left`, so the line is 82944/6 + 4096 = 17920 bytes. sharp (the
optimizer's own encoder) reproduces production byte for byte: 21154 at q75. So the fix is
the encode, not only the source:

- `public/images/founder.png` (1448x1086 PNG, **2,346,006 bytes**) is deleted and replaced by
  `public/images/founder.jpg` (1024x768 progressive JPEG q85, **148,823 bytes**, 94% smaller).
  768 tall is 3x the 16rem (256px) box height, and `object-cover` scales to height. Same 4:3
  aspect, so the `object-left` crop frames the face exactly as before (crop unchanged in code).
- The portrait passes `quality={60}`: the desktop w=384 variant is now **17,178 bytes**, 742
  under the line. Every variant up to the 1024 source passes the same check (w=640 39918 vs
  42496; w=828 57354 vs 68370; full size 75780 vs 102400), measured locally with sharp.
- `next.config.js` gains `images: { qualities: [60, 75] }`: Next 15.5 warns on an unlisted
  quality and Next 16 refuses it. 75 stays for any future `next/image` (there is no other
  today, verified by grep).

**Evidence, and which kind.**

- Re-scored on production with the 01 harness after deploy, 3 runs per URL per preset:
  `image-delivery-insight` scores 1 with no items in all six `/` runs, and the desktop runs
  loaded `founder.jpg&w=384&q=60` at 17178 bytes. No image finding on any of the four URLs.
  Medians: mobile `/` 71/100/100/100, desktop `/` 100/100/100/100 (summary in
  `assets/2026-12-08-03/`). Measured.
- Face framing: Jonathan saw an old vs new crop comparison at desktop and 390px mobile
  (rendered from the actual optimizer bytes, since his dev server was not running) and said
  it is framed right, 2026-12-08. Then walked on production in a signed-out browser at
  1280px and 412px: a 256px square box, `object-position: 0% 50%`, face in frame. Walked.
- Missing image: on production, pointing the live founder `img` at a 404 fired `onError`,
  the aside left the grid (2 children to 1) and the quote stayed. Walked.

**Public rasters, so nobody re-audits them.**

- Touched: `public/images/founder.png` (deleted), `public/images/founder.jpg` (new).
- Left alone, no finding fired on them: `public/ywampotch-logo-mark.jpg` (70,039 B),
  `public/ywampotch-logo-banner.webp` (7,090 B), `public/favicon.ico` (15,086 B),
  `public/icon.svg`. The two YWAM Potch files render only on that tenant's bespoke landing,
  which no score of record covers (see the map's tenant fog patch).
- Left alone by ruling: tenant logos (`tenant.logoUrl` in `Brand.tsx` and `SignIn.tsx`).

**Noticed, not changed.** `sizes="(min-width: 1024px) 16rem, 60vw"` overstates the box from
640 to 1023px wide (60vw there is up to 614px for a 256px box), so a tablet at DPR 2 asks
for w=1920; the optimizer caps it at the 1024 source now, so the cost is bounded at ~76 KB.
Lighthouse scores neither tablet nor that range, so no audit moves; a re-export of the photo
should not go taller than 768 without revisiting it. Also: the 742-byte margin holds for this
exact source; any re-export must re-run the check (encode w=384 at q60, compare to 17920).
