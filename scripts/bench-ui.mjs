// UI performance A/B: `node scripts/bench-ui.mjs <baseUrlA> [<baseUrlB>] [--runs 5] [--paths /,/terms]`
//
// Cold loads each path signed out in a fresh Chromium context on a throttled phone
// (4x CPU, 150 ms RTT, 1.6 Mbps), interleaving the two servers run by run so
// machine noise lands on both. Prints the medians. Only reads: analytics hosts
// are blocked, so a benchmark never shows up as traffic.
import { chromium } from "playwright";

const args = process.argv.slice(2);
const flag = (name, dflt) => (args.includes(`--${name}`) ? args[args.indexOf(`--${name}`) + 1] : dflt);
const bases = args.filter((a) => /^https?:\/\//.test(a)).map((u) => u.replace(/\/$/, ""));
const runs = Number(flag("runs", "5"));
const paths = flag("paths", "/,/terms,/sign-in").split(",");
if (!bases.length) {
  console.error("usage: node scripts/bench-ui.mjs <baseUrl> [<baseUrl>] [--runs 5] [--paths /,/terms]");
  process.exit(2);
}

const browser = await chromium.launch();

async function load(base, path) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: flag("locale", "en-US"),
    serviceWorkers: "block",
  });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.setBlockedURLs", { urls: ["*posthog*", "*://t.my-course.app/*"] });
  await cdp.send("Network.emulateNetworkConditions", {
    offline: false,
    latency: 150,
    downloadThroughput: (1.6 * 1024 * 1024) / 8,
    uploadThroughput: (750 * 1024) / 8,
  });
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  const types = new Map();
  const kb = { Script: 0, Document: 0, total: 0 };
  cdp.on("Network.responseReceived", (e) => types.set(e.requestId, e.type));
  cdp.on("Network.loadingFinished", (e) => {
    const type = types.get(e.requestId);
    kb.total += e.encodedDataLength / 1024;
    if (type in kb) kb[type] += e.encodedDataLength / 1024;
  });
  await page.addInitScript(() => {
    window.__b = { lcp: 0, tbt: 0, cls: 0 };
    new PerformanceObserver((l) => l.getEntries().forEach((e) => (window.__b.lcp = e.startTime))).observe({
      type: "largest-contentful-paint",
      buffered: true,
    });
    new PerformanceObserver((l) =>
      l.getEntries().forEach((e) => (window.__b.tbt += Math.max(0, e.duration - 50))),
    ).observe({ type: "longtask", buffered: true });
    new PerformanceObserver((l) =>
      l.getEntries().forEach((e) => !e.hadRecentInput && (window.__b.cls += e.value)),
    ).observe({ type: "layout-shift", buffered: true });
  });
  await page.goto(base + path, { waitUntil: "load", timeout: 60_000 });
  await page.waitForTimeout(2500);
  const m = await page.evaluate(() => ({
    ...window.__b,
    fcp: performance.getEntriesByName("first-contentful-paint")[0]?.startTime ?? 0,
  }));
  await context.close();
  return { fcp: m.fcp, lcp: m.lcp, tbt: m.tbt, cls: m.cls, jsKB: kb.Script, htmlKB: kb.Document, totalKB: kb.total };
}

const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
for (const path of paths) {
  const samples = bases.map(() => []);
  for (let r = 0; r < runs; r++) for (const [i, b] of bases.entries()) samples[i].push(await load(b, path));
  const table = {};
  for (const key of Object.keys(samples[0][0])) {
    const digits = key === "cls" ? 3 : key.endsWith("KB") ? 1 : 0;
    const row = samples.map((s) => median(s.map((x) => x[key])));
    table[key] = Object.fromEntries(bases.map((b, i) => [b, Number(row[i].toFixed(digits))]));
    if (row.length === 2) table[key].change = row[0] ? `${Math.round((row[1] / row[0] - 1) * 100)}%` : "-";
  }
  console.log(`\n${path} (median of ${runs})`);
  console.table(table);
}
await browser.close();
