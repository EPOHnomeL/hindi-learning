---
type: task
blocked_by: [01]
claimed_by: claude-lighthouse-05-step4
claimed_at: 2026-12-07T12:27:51+02:00
---
# The public routes are crawlable, describable and shareable

## Question

Read on 2026-09-21, the four public URLs carry almost no crawl or share metadata:

- **No `robots.txt` and no sitemap.** Neither a static file under `public/` nor a
  `robots.ts` / `sitemap.ts` route exists anywhere in `src/app`.
- **No canonical URL and no Open Graph or Twitter card anywhere in the tree.** A shared
  link to the landing page or a legal page unfurls as a bare URL.
- **The three legal pages set a title and nothing else.** `(legal)/terms/page.tsx`,
  `privacy` and `refunds` each export `metadata` with only a `title`, so all three
  inherit the root layout's single generic `description`, "Your courses, lessons
  grounded in reading." Lighthouse's "Document has a meta description" passes on that
  technically; three pages sharing one description is still a duplicate-content signal.
- The root `generateMetadata` is otherwise in good shape: per-tenant title, manifest,
  icons, apple-web-app. `generateViewport` sets `width=device-width, initial-scale=1`.
  So the viewport and title audits should already pass, and 01 will confirm it.

**Tenancy is the thing that makes this more than five lines of boilerplate**, and it is
why this is a ticket rather than a chore. Every route is dynamic because the root layout
resolves the tenant from the `Host` header. So:

- there is no single canonical origin to hardcode. `SITE_URL` in the Convex deployment
  is "the ONE web-app origin", but a tenant is served from its own host
  (`ywampotch.my-course.app` and others), and a canonical pointing the tenant host at
  the bare domain would be wrong, not merely suboptimal.
- a sitemap and a `robots.txt` must therefore be **per-host**, generated from the
  request the way the title and favicon already are, not static files under `public/`.
- the Open Graph image is a per-tenant question too. `src/app/app-icon/route.tsx`
  already proves the repo can render an image route from tenant data, and `src/lib/pwa.ts`
  records that satori cannot decode webp, which is exactly the trap a tenant logo would
  walk into.

What must **not** change: `/share/[token]`, `/certificate/[token]` and
`/poster/[token]` each set `robots: { index: false, follow: false }` and
`referrer: "no-referrer"` deliberately (ADR 0013: the token is the credential). A
sitemap must not list them, and a broad `Allow:` must not undo them.

**Measured by 01 (2026-12-07), and it changes the first step.** SEO is 82 on `/` and 90
on the legal pages, and `meta-description` fails on all four, even though the root
`generateMetadata` does emit a description. The served HTML puts it, and the `<title>`,
in `<body>`: on `/terms` the description sits at character 11,738 while `</head>` ends
at 2,056, with a browser or a Googlebot user agent alike. The placement is measured; the
cause is inferred: Next 15 streams metadata from an async `generateMetadata` into the
body for any user agent not matched by `htmlLimitedBots`. Fix that first. `/robots.txt`
is a 404 on production. `/` also fails `link-text` on one link to `/join`.

**Partly built 2026-12-07, not yet resolved.** `e03cc70` sets `htmlLimitedBots: /.*/`,
so the title and description are in `<head>`. Measured on production `e35c7d9`
(`../assets/2026-12-07-after/`): SEO 100 on `/terms`, `/privacy`, `/refunds` (was 90) and
91 on `/` (was 82), identical on all 10 runs per URL. The one point left on `/` is
`link-text`: `joinPrompt` in `messages/*.json` reads "click here"; not changed because
another session had those files open. robots.txt, sitemap, canonical and Open Graph are
still owed.

## Done when

- The SEO category scores 100 on all four public URLs with the 01 harness, and the
  Answer quotes the before scores from 01's baseline.
- A `robots.txt` and a sitemap are served per host, listing exactly the indexable
  routes, and the Answer names what is listed and what is excluded.
- Each of the four public URLs has its own description, and the three legal pages no
  longer share one.
- A canonical URL is emitted that is correct on a tenant host as well as the bare
  domain, and the Answer states what it resolves to on each and how that was checked.
- A shared link to `/` unfurls with a title, description and image. Verified against a
  real unfurl, not from the emitted tags alone.
- The three token-gated routes are still `noindex`, still `no-referrer`, and absent from
  the sitemap. Verified, not assumed.
