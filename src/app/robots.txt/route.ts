import { headers } from "next/headers";
import { publicOrigin, robotsTxt } from "~/lib/seo";

// A route handler, not app/robots.ts, for the manifest's reason (ADR 0030): the
// file names this host's own sitemap, so it must vary by Host (lighthouse 05).
export async function GET() {
  const origin = publicOrigin((await headers()).get("host"));
  return new Response(robotsTxt(origin), {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" },
  });
}
