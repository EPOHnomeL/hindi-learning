import { describe, expect, it } from "vitest";
import {
  inCourseTarget,
  openingLang,
  activeNavItem,
  applyProgress,
  cardIdFromHash,
  composeCardShare,
  completedKeys,
  courseIndexRedirect,
  editionToEdit,
  firstLessonKey,
  frontierKey,
  internalNavTarget,
  lessonEnds,
  lessonHeadTitle,
  nextLessonKey,
  resolveArtifactClick,
  renamedFilename,
  resourceOpenMode,
  resourceTarget,
  resumeLessonKey,
  welcomeStartLesson,
} from "./readerDerive";

describe("inCourseTarget", () => {
  const at = "https://x.app/courses/hindi/lessons/0001?lang=en";
  it.each([
    [at, "/courses/hindi/lessons/0002?lang=en", "/courses/hindi/lessons/0002?lang=en"],
    [at, "/courses/hindi/references/glossary#ram", "/courses/hindi/references/glossary#ram"],
    ["https://x.app/courses/hindi", "/courses/hindi/lessons/0001", "/courses/hindi/lessons/0001"],
  ])("from %s to %s stays in the course", (from, href, to) => expect(inCourseTarget(from, href)).toBe(to));

  it.each([
    ["another course", at, "/courses/dutch/lessons/0001"],
    ["the course index", at, "/courses/hindi"],
    ["the manage page", at, "/courses/hindi/manage"],
    ["leaving the manage page", "https://x.app/courses/hindi/manage", "/courses/hindi/lessons/0001"],
    ["home", at, "/"],
    ["another site", at, "https://y.app/courses/hindi/lessons/0002"],
    ["another Edition of the same lesson", at, "/courses/hindi/lessons/0001?lang=hi"],
    ["a card on the same page", at, "/courses/hindi/lessons/0001?lang=en#card"],
  ])("leaves %s to the router", (_, from, href) => expect(inCourseTarget(from, href)).toBeNull());
});

describe("openingLang", () => {
  const header = { editions: [{ lang: "en" }, { lang: "hi" }, { lang: "ur" }] };
  it("keeps the URL's own language, explicit English included", () =>
    expect(openingLang("en", "hi", header, () => "ur")).toBe("en"));
  it("prefers the UI language when the course has it", () => expect(openingLang(null, "hi", header, () => "ur")).toBe("hi"));
  it("then the last-used one, if still held", () => {
    expect(openingLang(null, "en", header, () => "ur")).toBe("ur");
    expect(openingLang(null, "fr", header, () => "af")).toBeNull();
    expect(openingLang(null, "en", header, () => "en")).toBeNull();
  });
  it("survives blocked storage", () =>
    expect(
      openingLang(null, "en", header, () => {
        throw new Error("denied");
      }),
    ).toBeNull());
});

describe("courseIndexRedirect", () => {
  it("carries purchase/mp through to the lesson URL — the payment-return banner depends on it", () => {
    expect(courseIndexRedirect("/courses/hindi/lessons/0001", "purchase=return&mp=tok1", null)).toBe(
      "/courses/hindi/lessons/0001?purchase=return&mp=tok1",
    );
  });

  it("sets lang from the resolved Edition, replacing any lang in the URL", () => {
    // The Edition can come from localStorage (no lang in the URL) — set fresh.
    expect(courseIndexRedirect("/courses/hindi/lessons/0001", "purchase=return&mp=t", "ur")).toBe(
      "/courses/hindi/lessons/0001?purchase=return&mp=t&lang=ur",
    );
    // A lang already in the URL is replaced, never duplicated.
    expect(courseIndexRedirect("/courses/hindi/lessons/0001", "lang=es&purchase=return&mp=t", "ur")).toBe(
      "/courses/hindi/lessons/0001?purchase=return&mp=t&lang=ur",
    );
  });

  it("no resolved Edition carries no lang param", () => {
    expect(courseIndexRedirect("/courses/hindi/lessons/0001", "", null)).toBe("/courses/hindi/lessons/0001");
  });

  it("an explicit English Edition is preserved, never stripped", () => {
    // Regression (prod bug): a buyer pinned to the paid English Edition
    // (`?lang=en` from the buy funnel or a catalogue card) must stay on it.
    // Stripping "en" here left the request implicit, and the resolver then fell
    // back to any free published Edition (the Finnish one) — no paygate, no buy.
    expect(courseIndexRedirect("/courses/hindi/lessons/0001", "lang=en", "en")).toBe(
      "/courses/hindi/lessons/0001?lang=en",
    );
    // …and alongside the other params the redirect carries. (This case read
    // `buy=1` until checkout became its own route and the marker was deleted.)
    expect(courseIndexRedirect("/courses/hindi/lessons/0001", "purchase=return&lang=en", "en")).toBe(
      "/courses/hindi/lessons/0001?purchase=return&lang=en",
    );
  });
});

describe("internalNavTarget", () => {
  it("passes an owner/viewer course link through unchanged", () => {
    expect(internalNavTarget("/courses/biz/lessons/0001-x", "/courses/biz/lessons/0004-y")).toBe(
      "/courses/biz/lessons/0001-x",
    );
  });

  it("remaps a cross-lesson link into the share context for a Guest", () => {
    expect(internalNavTarget("/courses/biz/lessons/0001-x", "/share/tok123/lessons/0004-y")).toBe(
      "/share/tok123/lessons/0001-x",
    );
  });

  it("remaps a reference link into the share context too", () => {
    expect(internalNavTarget("/courses/biz/references/ref-1", "/share/tok123/lessons/0004-y")).toBe(
      "/share/tok123/references/ref-1",
    );
  });

  it("leaves a non-artifact same-origin path alone even in a share context", () => {
    expect(internalNavTarget("/Handbook.pdf", "/share/tok123/lessons/0004-y")).toBe("/Handbook.pdf");
  });
});

describe("resolveArtifactClick", () => {
  it("classifies a Resource link into a resource action carrying the id", () => {
    expect(resolveArtifactClick("/courses/biz/resources/r7c2ab", "/courses/biz/lessons/0001-x")).toEqual({
      kind: "resource",
      id: "r7c2ab",
    });
  });

  it("resolves a Resource link the same way regardless of reader context (a Guest too)", () => {
    // The lesson authors the owner's /courses route; a Resource is opened by id,
    // not navigated, so the /share context never rewrites it.
    expect(resolveArtifactClick("/courses/biz/resources/r7c2ab", "/share/tok123/lessons/0004-y")).toEqual({
      kind: "resource",
      id: "r7c2ab",
    });
  });

  it("classifies a cross-lesson link into a navigate action, unchanged for the owner", () => {
    expect(resolveArtifactClick("/courses/biz/lessons/0001-x", "/courses/biz/lessons/0004-y")).toEqual({
      kind: "navigate",
      path: "/courses/biz/lessons/0001-x",
    });
  });

  it("navigate actions still carry the Guest share rewrite (lessons and references)", () => {
    expect(resolveArtifactClick("/courses/biz/lessons/0001-x", "/share/tok123/lessons/0004-y")).toEqual({
      kind: "navigate",
      path: "/share/tok123/lessons/0001-x",
    });
    expect(resolveArtifactClick("/courses/biz/references/ref-1", "/share/tok123/lessons/0004-y")).toEqual({
      kind: "navigate",
      path: "/share/tok123/references/ref-1",
    });
  });

  it("passes a non-artifact path through as a navigate action", () => {
    expect(resolveArtifactClick("/Handbook.pdf", "/share/tok123/lessons/0004-y")).toEqual({
      kind: "navigate",
      path: "/Handbook.pdf",
    });
  });
});

describe("resourceOpenMode", () => {
  it("opens an uploaded Markdown file in the in-app dialog", () => {
    expect(resourceOpenMode("notes.md", "file")).toBe("dialog");
    expect(resourceOpenMode("READ.markdown", "file")).toBe("dialog");
  });

  it("opens a PDF or any other file in a new tab", () => {
    expect(resourceOpenMode("Handbook.pdf", "file")).toBe("tab");
    expect(resourceOpenMode("poster.png", "file")).toBe("tab");
  });

  it("opens an external URL Resource in a new tab, even one ending .md", () => {
    // A `url` Resource is a link to open, never our Markdown dialog.
    expect(resourceOpenMode("https://example.com/readme.md", "url")).toBe("tab");
  });
});

describe("renamedFilename", () => {
  it("keeps the original extension, which is what decides how the Resource opens", () => {
    expect(renamedFilename("DOC-20260921-WA0002.pdf", "From Refugee to Champion")).toBe(
      "From Refugee to Champion.pdf",
    );
    expect(renamedFilename("notes.md", "Handbook notes")).toBe("Handbook notes.md");
  });

  it("does not double the extension when the owner typed it", () => {
    expect(renamedFilename("a.pdf", "Handbook.pdf")).toBe("Handbook.pdf");
    expect(renamedFilename("a.pdf", "Handbook.PDF")).toBe("Handbook.PDF");
  });

  it("trims, and refuses a blank name", () => {
    expect(renamedFilename("a.pdf", "  Handbook  ")).toBe("Handbook.pdf");
    expect(renamedFilename("a.pdf", "   ")).toBe(null);
  });

  it("leaves an extensionless original alone", () => {
    expect(renamedFilename("Handbook", "Guide")).toBe("Guide");
  });

  it("is a no-op when the name is unchanged", () => {
    expect(renamedFilename("a.pdf", "a.pdf")).toBe(null);
    expect(renamedFilename("a.pdf", "a")).toBe(null);
  });
});

describe("resourceTarget", () => {
  const bundle = [
    { id: "r_md", filename: "notes.md", kind: "file" as const, url: "https://blob/notes" },
    { id: "r_pdf", filename: "Handbook.pdf", kind: "file" as const, url: "https://blob/handbook" },
    { id: "r_link", filename: "https://example.com/x", kind: "url" as const, url: "https://example.com/x" },
    { id: "r_pending", filename: "landing.pdf", kind: "file" as const, url: null },
  ];

  it("resolves an in-bundle Markdown Resource to its dialog target", () => {
    expect(resourceTarget(bundle, "r_md")).toEqual({
      mode: "dialog",
      filename: "notes.md",
      url: "https://blob/notes",
    });
  });

  it("resolves a PDF or external-URL Resource to a new-tab target — sidebar parity", () => {
    expect(resourceTarget(bundle, "r_pdf")).toMatchObject({ mode: "tab", url: "https://blob/handbook" });
    expect(resourceTarget(bundle, "r_link")).toMatchObject({ mode: "tab", url: "https://example.com/x" });
  });

  it("no-ops on an id absent from the bundle — a withheld paid Preview or deleted Resource", () => {
    expect(resourceTarget(bundle, "r_withheld")).toBeNull();
  });

  it("no-ops when the reader holds no Resource list at all", () => {
    expect(resourceTarget(undefined, "r_md")).toBeNull();
  });

  it("no-ops on a Resource whose blob URL hasn't landed yet", () => {
    expect(resourceTarget(bundle, "r_pending")).toBeNull();
  });
});

describe("firstLessonKey", () => {
  it("returns the first lesson's key (listLessons is seq-ascending)", () => {
    const lessons = [
      { key: "0001-alpha", seq: 1, title: "Alpha" },
      { key: "0002-beta", seq: 2, title: "Beta" },
    ];
    expect(firstLessonKey(lessons)).toBe("0001-alpha");
  });

  it("returns null when there are no lessons", () => {
    expect(firstLessonKey([])).toBe(null);
  });
});

describe("frontierKey", () => {
  it("returns the last lesson's key (the Frontier — highest seq)", () => {
    const lessons = [
      { key: "0001-alpha", seq: 1, title: "Alpha" },
      { key: "0002-beta", seq: 2, title: "Beta" },
    ];
    expect(frontierKey(lessons)).toBe("0002-beta");
  });

  it("returns null when there are no lessons", () => {
    expect(frontierKey([])).toBe(null);
  });
});

describe("nextLessonKey", () => {
  const lessons = [
    { key: "0001-alpha", seq: 1, title: "Alpha" },
    { key: "0002-beta", seq: 2, title: "Beta" },
    { key: "0003-gamma", seq: 3, title: "Gamma" },
  ];

  it("returns the following lesson's key", () => {
    expect(nextLessonKey(lessons, "0001-alpha")).toBe("0002-beta");
    expect(nextLessonKey(lessons, "0002-beta")).toBe("0003-gamma");
  });

  it("returns null on the last lesson (the Frontier)", () => {
    expect(nextLessonKey(lessons, "0003-gamma")).toBe(null);
  });

  it("returns null when the key isn't found or the list is empty", () => {
    expect(nextLessonKey(lessons, "nope")).toBe(null);
    expect(nextLessonKey([], "0001-alpha")).toBe(null);
  });
});

describe("completedKeys", () => {
  it("collects only the lessonKeys marked completed (not merely opened)", () => {
    const progress = [
      { lessonKey: "0001-alpha", status: "completed" as const },
      { lessonKey: "0002-beta", status: "opened" as const },
      { lessonKey: "0003-gamma", status: "completed" as const },
    ];
    const done = completedKeys(progress);
    expect(done.has("0001-alpha")).toBe(true);
    expect(done.has("0003-gamma")).toBe(true);
    expect(done.has("0002-beta")).toBe(false);
    expect(done.size).toBe(2);
  });
});

describe("resumeLessonKey", () => {
  const lessons = [
    { key: "0001-alpha", seq: 1, title: "Alpha" },
    { key: "0002-beta", seq: 2, title: "Beta" },
    { key: "0003-gamma", seq: 3, title: "Gamma" },
  ];

  it("opens the lesson after the last completed one (resume where they left off)", () => {
    const progress = [{ lessonKey: "0001-alpha", status: "completed" as const }];
    expect(resumeLessonKey(lessons, progress)).toBe("0002-beta");
  });

  it("uses the highest-seq completed lesson, not merely the first found", () => {
    // Completions arrive in any order; the *last* one in seq order is what matters.
    const progress = [
      { lessonKey: "0002-beta", status: "completed" as const },
      { lessonKey: "0001-alpha", status: "completed" as const },
    ];
    expect(resumeLessonKey(lessons, progress)).toBe("0003-gamma");
  });

  it("starts over at lesson 1 once the final lesson is completed (course finished)", () => {
    const progress = [
      { lessonKey: "0001-alpha", status: "completed" as const },
      { lessonKey: "0002-beta", status: "completed" as const },
      { lessonKey: "0003-gamma", status: "completed" as const },
    ];
    expect(resumeLessonKey(lessons, progress)).toBe("0001-alpha");
  });

  it("starts over at lesson 1 when the final lesson is done even with gaps behind it", () => {
    const progress = [{ lessonKey: "0003-gamma", status: "completed" as const }];
    expect(resumeLessonKey(lessons, progress)).toBe("0001-alpha");
  });

  it("falls back to lesson 1 when nothing is completed yet", () => {
    expect(resumeLessonKey(lessons, [])).toBe("0001-alpha");
    expect(resumeLessonKey(lessons, [{ lessonKey: "0001-alpha", status: "opened" as const }])).toBe("0001-alpha");
  });

  it("ignores completed keys that aren't among the current lessons", () => {
    // A completion for a superseded/other-edition lesson key must not derail resume.
    const progress = [{ lessonKey: "9999-ghost", status: "completed" as const }];
    expect(resumeLessonKey(lessons, progress)).toBe("0001-alpha");
  });

  it("returns null when there are no lessons", () => {
    expect(resumeLessonKey([], [])).toBe(null);
  });
});

describe("cardIdFromHash", () => {
  it("returns the card id from a hash, stripping the leading #", () => {
    expect(cardIdFromHash("#dhanya")).toBe("dhanya");
    expect(cardIdFromHash("#perfective-aspect")).toBe("perfective-aspect");
  });

  it("returns null for an empty or bare-# hash (no fragment → no-op)", () => {
    expect(cardIdFromHash("")).toBeNull();
    expect(cardIdFromHash("#")).toBeNull();
    expect(cardIdFromHash("   ")).toBeNull();
  });

  it("decodes percent-encoding, falling back to the raw value on a malformed escape", () => {
    expect(cardIdFromHash("#is%20karan")).toBe("is karan");
    expect(cardIdFromHash("#bad%")).toBe("bad%");
  });
});

describe("composeCardShare (reference-cards/03)", () => {
  const base = { courseTitle: "Hindi", brand: "Y-Knot", url: "https://app.example.com/share/tok1" };

  it("builds the branded snippet: term, definition, CTA line, link", () => {
    expect(
      composeCardShare({ ...base, term: "Perfective aspect", definition: "An action viewed as a complete whole." }),
    ).toBe(
      "📖 Perfective aspect\nAn action viewed as a complete whole.\n\nLearn Hindi on Y-Knot →\nhttps://app.example.com/share/tok1",
    );
  });

  it("collapses the authored whitespace/newlines the iframe hands back as textContent", () => {
    expect(
      composeCardShare({ ...base, term: "  dhanya \n (dhanya)", definition: "blessed,\n  fortunate,   happy" }),
    ).toBe("📖 dhanya (dhanya)\nblessed, fortunate, happy\n\nLearn Hindi on Y-Knot →\nhttps://app.example.com/share/tok1");
  });

  it("omits the definition line when a card has no definition text", () => {
    expect(composeCardShare({ ...base, term: "जो", definition: "" })).toBe(
      "📖 जो\n\nLearn Hindi on Y-Knot →\nhttps://app.example.com/share/tok1",
    );
  });
});

describe("resolveArtifactClick — card deep-link hash preservation (reference-cards/02)", () => {
  it("preserves the #card fragment on a reference cross-link for an authed reader", () => {
    // The Frame handler appends url.hash after resolving; the resolver navigates the
    // reference path unchanged, so the fragment survives to the router.
    const action = resolveArtifactClick("/courses/hindi/references/glossary", "/courses/hindi/lessons/0003");
    expect(action).toEqual({ kind: "navigate", path: "/courses/hindi/references/glossary" });
  });

  it("rewrites a reference card link into the Guest share context, ready for the #card fragment", () => {
    expect(internalNavTarget("/courses/hindi/references/glossary", "/share/tok1/lessons/0003")).toBe(
      "/share/tok1/references/glossary",
    );
  });
});

describe("editionToEdit", () => {
  // The reason this is not `urlLang ?? "en"`: a Dutch Editor's first visit has no
  // `?lang` (nl is not an app locale, and nothing is stored yet), and the server
  // serves + authorises the nl Edition regardless.
  it("takes the served Edition when the URL carries no lang", () => {
    expect(editionToEdit("nl", null)).toBe("nl");
  });

  it("still takes the served Edition when the URL disagrees", () => {
    // The server honours ?lang only if the caller holds it, so the header wins.
    expect(editionToEdit("en", "nl")).toBe("en");
  });

  it("falls back to the URL while the header query is in flight", () => {
    expect(editionToEdit(undefined, "nl")).toBe("nl");
  });

  it("falls back to English when neither is known", () => {
    expect(editionToEdit(undefined, null)).toBe("en");
  });
});

describe("applyProgress", () => {
  it("adds a row for a lesson with no progress yet", () => {
    expect(applyProgress([], "0001", "opened")).toEqual([{ lessonKey: "0001", status: "opened" }]);
  });

  it("promotes opened to completed", () => {
    expect(applyProgress([{ lessonKey: "0001", status: "opened" }], "0001", "completed")).toEqual([
      { lessonKey: "0001", status: "completed" },
    ]);
  });

  // The rule this whole function exists for. The reader writes "opened" on every
  // mount, so without it, re-opening a finished lesson would un-tick it in the
  // sidebar on the click and re-tick it a round trip later.
  it("never downgrades completed back to opened, mirroring the server", () => {
    expect(applyProgress([{ lessonKey: "0001", status: "completed" }], "0001", "opened")).toEqual([
      { lessonKey: "0001", status: "completed" },
    ]);
  });

  it("leaves every other lesson untouched", () => {
    const current = [
      { lessonKey: "0001", status: "completed" as const },
      { lessonKey: "0002", status: "opened" as const },
      { lessonKey: "0003", status: "opened" as const },
    ];
    expect(applyProgress(current, "0002", "completed")).toEqual([
      { lessonKey: "0001", status: "completed" },
      { lessonKey: "0002", status: "completed" },
      { lessonKey: "0003", status: "opened" },
    ]);
  });

  it("does not mutate the list it was given", () => {
    const current = [{ lessonKey: "0001", status: "opened" as const }];
    applyProgress(current, "0001", "completed");
    expect(current).toEqual([{ lessonKey: "0001", status: "opened" }]);
  });
});

describe("lessonHeadTitle", () => {
  const DASH = String.fromCharCode(8212);

  it("returns a title with no separator unchanged, trimmed", () => {
    expect(lessonHeadTitle("  Greetings  ")).toBe("Greetings");
  });

  it("keeps the head before a spaced separator", () => {
    expect(lessonHeadTitle(`Greetings ${DASH} saying hello`)).toBe("Greetings");
  });

  it("keeps only the head when the title has several separators", () => {
    expect(lessonHeadTitle(`Numbers ${DASH} one ${DASH} ten`)).toBe("Numbers");
  });
});

describe("welcomeStartLesson", () => {
  const L = (key: string, seq: number, locked = false) => ({ key, seq, title: key, locked });

  it("starts at the resume point when it is open", () => {
    const lessons = [L("a", 1), L("b", 2), L("c", 3)];
    const start = welcomeStartLesson(lessons, [{ lessonKey: "a", status: "completed" }]);
    expect(start?.key).toBe("b");
  });

  it("a locked resume point falls back to the first open lesson", () => {
    const lessons = [L("a", 1), L("b", 2, true), L("c", 3, true)];
    const start = welcomeStartLesson(lessons, [{ lessonKey: "a", status: "completed" }]);
    expect(start?.key).toBe("a");
  });

  it("returns the lesson itself, not just its key", () => {
    const lessons = [L("a", 1)];
    expect(welcomeStartLesson(lessons, [])).toBe(lessons[0]);
  });

  it("no lessons, or none open, is null", () => {
    expect(welcomeStartLesson([], [])).toBeNull();
    expect(welcomeStartLesson([L("a", 1, true)], [])).toBeNull();
  });
});

describe("activeNavItem", () => {
  it("a lesson path is not a reference, keyed by its last segment", () => {
    expect(activeNavItem("/courses/hindi/lessons/0002")).toEqual({ onReference: false, key: "0002" });
  });

  it("a reference path is a reference", () => {
    expect(activeNavItem("/share/tok/references/glossary")).toEqual({ onReference: true, key: "glossary" });
  });

  it("decodes the key and ignores a query string", () => {
    expect(activeNavItem("/share/tok/lessons/a%20b?lang=hi")).toEqual({ onReference: false, key: "a b" });
  });
});

describe("lessonEnds", () => {
  const lessons = [
    { key: "a", seq: 1, title: "A" },
    { key: "b", seq: 2, title: "B" },
    { key: "c", seq: 3, title: "C" },
  ];

  it("the first lesson of several is the opening", () => {
    expect(lessonEnds(lessons, "a")).toEqual({ opening: true, closing: false });
  });

  it("a middle lesson is neither", () => {
    expect(lessonEnds(lessons, "b")).toEqual({ opening: false, closing: false });
  });

  it("the last lesson is the closing", () => {
    expect(lessonEnds(lessons, "c")).toEqual({ opening: false, closing: true });
  });

  it("a one-lesson course is closing, not opening", () => {
    expect(lessonEnds([lessons[0]!], "a")).toEqual({ opening: false, closing: true });
  });

  it("an explicit next key decides closing in place of the list", () => {
    expect(lessonEnds(lessons, "a", null)).toEqual({ opening: false, closing: true });
    expect(lessonEnds(lessons, "c", "d")).toEqual({ opening: false, closing: false });
  });
});
