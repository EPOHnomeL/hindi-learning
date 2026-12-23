// Validate the Next.js app's env vars at build/startup (fails the build on a
// missing/invalid var). Convex's own env vars are validated in convex/env.ts.
import "./env.js";
import createNextIntlPlugin from "next-intl/plugin";
import { withPostHogConfig } from "@posthog/nextjs-config";

// next-intl "without i18n routing" (ticket 04): the plugin wires the request
// config at ./src/i18n/request.ts (auto-detected) — no locale routing, no
// middleware. The locale comes from a cookie, resolved server-side.
//
// `precompile` parses the ICU messages at build (2026-12-23), so the browser gets
// a small formatter instead of the whole intl-messageformat parser, whose first
// use alone blocked a throttled phone for about 290 ms. The plugin refuses it
// under Turbopack before Next 16, so `pnpm dev` still parses at runtime;
// messages/precompile.test.ts holds the two to the same output.
const withNextIntl = createNextIntlPlugin(
  process.env.TURBOPACK
    ? {}
    : { experimental: { messages: { path: "./messages", format: "json", locales: "infer", precompile: true } } },
);

/** @type {import("next").NextConfig} */
const config = {
  // Pin the workspace root — there is another pnpm-lock.yaml in the home dir,
  // and Next otherwise infers the wrong root for output file tracing.
  outputFileTracingRoot: import.meta.dirname,
  // Resolve metadata before the <head> ships, for every user agent (lighthouse
  // ticket 05, 2026-12-07). Next 15 otherwise streams an async generateMetadata
  // into <body> for any UA not on its bot list, so the title and description sat
  // at char ~11,700 of /terms, after </head>, and Lighthouse scored "no meta
  // description" on all four public URLs. The root generateMetadata only awaits
  // the tenant lookup the layout already awaits, so this costs no extra trip.
  htmlLimitedBots: /.*/,
  // The qualities next/image may request (lighthouse 03, 2026-12-08). The
  // founder portrait asks for 60; 75 is the default every other Image gets.
  // Next 15 warns on an unlisted quality and Next 16 refuses it.
  images: { qualities: [60, 75] },
  experimental: {
    // Reuse a visited page's RSC payload for five minutes (2026-09-21). Every
    // route here is dynamic (the root layout reads headers() for the tenant), and
    // Next 15 caches dynamic pages in the client router for zero seconds by
    // default, so going back to a lesson read a minute ago re-ran the server
    // round trip and flashed loading.tsx over it. The payloads carry no data (the
    // pages render client components that read Convex), so staleness is harmless.
    staleTimes: { dynamic: 300 },
  },
};

// Generate browser source maps at build and upload them to PostHog, so client
// exceptions symbolicate to real call sites instead of minified frames.
//
// withPostHogConfig must stay the OUTERMOST wrapper: wrapped by withNextIntl it
// would receive a plain object and its build hooks would be dropped.
//
// The wrapper throws at config load when source maps are enabled without a
// personal API key, so gate `enabled` on the two build-time secrets. This keeps
// the build green wherever they are absent (local dev, and Vercel before they
// are set); set POSTHOG_API_KEY and POSTHOG_PROJECT_ID in the Vercel project to
// turn upload on. Host is the EU app (project 264778), not the ingestion proxy.
export default withPostHogConfig(withNextIntl(config), {
  personalApiKey: process.env.POSTHOG_API_KEY ?? "",
  projectId: process.env.POSTHOG_PROJECT_ID,
  host: "https://eu.posthog.com",
  sourcemaps: {
    enabled: Boolean(process.env.POSTHOG_API_KEY && process.env.POSTHOG_PROJECT_ID),
  },
});
