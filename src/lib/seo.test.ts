import { describe, expect, it } from "vitest";
import { publicOrigin, robotsTxt, sitemapXml } from "./seo";

describe("publicOrigin", () => {
  it("keeps a tenant host as its own origin", () => {
    expect(publicOrigin("ywampotch.my-course.app")).toBe("https://ywampotch.my-course.app");
  });
  it("folds www onto the bare domain", () => {
    expect(publicOrigin("www.my-course.app")).toBe("https://my-course.app");
    expect(publicOrigin("my-course.app")).toBe("https://my-course.app");
  });
  it("is plain http on localhost", () => {
    expect(publicOrigin("localhost:3000")).toBe("http://localhost:3000");
  });
});

describe("sitemapXml", () => {
  const xml = sitemapXml("https://upf.my-course.app");
  it("lists exactly the four public pages on the host it was asked for", () => {
    expect([...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1])).toEqual([
      "https://upf.my-course.app/",
      "https://upf.my-course.app/terms",
      "https://upf.my-course.app/privacy",
      "https://upf.my-course.app/refunds",
    ]);
  });
  it("never lists a token-gated route (ADR 0013)", () => {
    expect(xml).not.toMatch(/share|certificate|poster/);
  });
});

describe("robotsTxt", () => {
  it("points at this host's sitemap and blocks nothing", () => {
    expect(robotsTxt("https://yknot.my-course.app")).toBe(
      "User-agent: *\nAllow: /\n\nSitemap: https://yknot.my-course.app/sitemap.xml\n",
    );
  });
});
