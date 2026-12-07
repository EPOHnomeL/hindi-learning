import { headers } from "next/headers";
import { publicOrigin, sitemapXml } from "~/lib/seo";

// Per host, like robots.txt beside it: a tenant's sitemap lists its own URLs.
export async function GET() {
  const origin = publicOrigin((await headers()).get("host"));
  return new Response(sitemapXml(origin), {
    headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=3600" },
  });
}
