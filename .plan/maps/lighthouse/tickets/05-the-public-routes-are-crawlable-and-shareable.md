---
type: task
blocked_by: [01]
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

**Built 2026-12-07, verified by tests and typecheck only, not yet deployed.**
`d1c3e25` rewrites `joinPrompt` in all six catalogues so the link names its target ("Join
as a guest or with your organisation"), and `messages/link-text.test.ts` fails any
rich-text link label that is a generic phrase in a shipped locale. `64259b5` adds
`src/lib/seo.ts` (tested in `seo.test.ts`) and route handlers `/robots.txt` and
`/sitemap.xml` that read the request's Host: the sitemap lists `/`, `/terms`,
`/privacy`, `/refunds` on that host and nothing else; robots.txt allows everything and
names that host's sitemap, so crawlers still fetch and obey the `noindex` on the three
token-gated routes (their layouts are untouched). The root layout sets `metadataBase` from
the Host (`www` folded onto the bare domain, a tenant kept on its own subdomain) and Open
Graph plus a `summary` card using `/app-icon?size=512`; `/` and each legal page set their
own canonical, and the legal pages their own description. Still owed, all needing a
deploy: the 01 harness re-run for SEO 100 on all four URLs, `curl` of robots, sitemap and
canonical on the bare domain and one tenant host, a real unfurl of `/`, and a check that
the token routes still emit `noindex` and `no-referrer`. No local server was running, so
nothing was checked in a browser.

**Measured on production 2026-12-07, 5687ffc (`../assets/2026-12-07-05-seo/`).**
The first deploy showed the apex is not a serving origin: `my-course.app` answers every
path with a Vercel 308 to `www`, so folding `www` onto the apex put a redirecting URL in
every canonical. `c157b05` keeps the host as served. After it:

- **SEO 100 on all four URLs, mobile and desktop, every one of 5 runs** (the 01 harness).
  Before, from the 01 baseline: 82 on `/` and 90 on `/terms`, `/privacy`, `/refunds`.
- **robots and sitemap, by `curl`:** on `www.my-course.app` the sitemap lists
  `https://www.my-course.app/`, `/terms`, `/privacy`, `/refunds` and robots.txt names
  that sitemap; on `ywampotch.my-course.app` both name the ywampotch host. Excluded: every
  app route and `/share`, `/certificate`, `/poster`. Nothing is disallowed.
- **Canonical, by `curl`:** `https://www.my-course.app` and `.../terms` on www;
  `https://ywampotch.my-course.app` and `.../terms` on the tenant. Inside `<head>` on both.
- **Descriptions:** each legal page now emits its own; `/` keeps the root one.
- **Open Graph, by `curl`:** og:title is the tenant's name ("YWAM Potch" on ywampotch, "My
  Course" on www), og:image is that host's `/app-icon?size=512`, which returns a 200 PNG on
  both. A twitter `summary` card is emitted.
- **Token routes, by `curl`** of `/share`, `/certificate`, `/poster` with a dummy token:
  each still emits `robots: noindex, nofollow` and `referrer: no-referrer`.

**Still open on one item: the real unfurl.** LinkedIn's Post Inspector needs a sign-in, so
no real unfurl was run; the tags above are emitted but not yet seen rendered by a platform.
To close: paste `https://www.my-course.app/` into WhatsApp, Slack or the Post Inspector,
confirm a title, description and image, then write the `## Answer` from this note.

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

## Answer

Built and verified on production 2026-12-07 (5687ffc, then 796b346). Evidence is measured,
not inferred, for every line below.

- **SEO 100 on all four URLs**, mobile and desktop, every one of 5 runs with the 01 harness
  (`../assets/2026-12-07-05-seo/summary.md`). Before, from 01's baseline: 82 on `/`, 90 on
  `/terms`, `/privacy` and `/refunds`. The steps: `htmlLimitedBots` puts the metadata in
  `<head>` (e03cc70), and `joinPrompt` names its link in all six locales (d1c3e25).
- **robots.txt and sitemap per host** (64259b5, route handlers over `src/lib/seo.ts`). The
  sitemap lists `/`, `/terms`, `/privacy` and `/refunds` on the requesting host and nothing
  else: every app route and `/share`, `/certificate`, `/poster` are excluded. robots.txt
  allows everything and names that host's sitemap, so a crawler still fetches the token
  routes and reads their `noindex`. Checked by `curl` on `www` and on `ywampotch`.
- **Own descriptions:** each legal page has its own; `/` keeps the root one.
- **Canonical:** the host as served. `https://www.my-course.app` (and `/terms` etc.) on www,
  `https://ywampotch.my-course.app` on the tenant, checked by `curl`, inside `<head>`. The
  bare domain never serves a page (Vercel 308s it to `www`), which is why c157b05 stopped
  folding `www` onto it.
- **Unfurl:** a real WhatsApp unfurl of `https://www.my-course.app/` shows "My Course", the
  description and the app icon (`../assets/2026-12-07-05-seo/whatsapp-unfurl.png`, Jonathan,
  2026-12-07). og:title and og:image follow the tenant ("YWAM Potch" and its own icon on
  ywampotch, by `curl`; not unfurled there).
- **Token routes unchanged:** `curl` of `/share`, `/certificate` and `/poster` with a dummy
  token still returns `robots: noindex, nofollow` and `referrer: no-referrer`; none is in a
  sitemap.
