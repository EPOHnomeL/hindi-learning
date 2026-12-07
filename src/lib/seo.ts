// Crawl metadata for the public pages (lighthouse ticket 05). Everything is per
// host, because a tenant is served from its own subdomain and must be its own
// canonical origin, never the bare domain (ADR 0030). The host is used as
// served: production 308s the bare domain to `www` (2026-12-07), so `www` is canonical.

// The pages a stranger can read without signing in. Everything else is the app
// (behind sign-in) or token-gated (`/share`, `/certificate`, `/poster`, ADR 0013).
export const INDEXABLE_PATHS = ["/", "/terms", "/privacy", "/refunds"] as const;

export function publicOrigin(host: string | null): string {
  const h = (host ?? "www.my-course.app").toLowerCase();
  const local = /^(localhost|127\.0\.0\.1)(:|$)/.test(h);
  return `${local ? "http" : "https"}://${h}`;
}

// Nothing is disallowed on purpose: the token-gated routes say `noindex` in their
// own <head>, and a crawler barred by robots.txt never fetches the page to read it.
export function robotsTxt(origin: string): string {
  return `User-agent: *\nAllow: /\n\nSitemap: ${origin}/sitemap.xml\n`;
}

export function sitemapXml(origin: string): string {
  const urls = INDEXABLE_PATHS.map((p) => `  <url><loc>${origin}${p}</loc></url>`);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`;
}
