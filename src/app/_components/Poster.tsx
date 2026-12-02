"use client";

import { useQuery } from "convex-helpers/react/cache";
import { useTranslations } from "next-intl";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type Ref } from "react";
import { flushSync } from "react-dom";
import { api } from "../../../convex/_generated/api";
import { posterModel, type PosterEdits } from "~/lib/poster";
import { publicCourseUrl } from "./editionUrl";
import { Icon } from "./icons";

// The anonymous `/poster/[token]` page (course-poster spec): the Edition's
// poster, painted from what the model returns, with the owner's render-local
// panel beside it. Three reads: the Guest course by token (the same bundle the
// share reader gets, so a leaked poster URL leaks nothing more), the COURSE's
// tenant theme (by the course's tenant slug, not the request host, so a poster
// opened on the apex still wears the right brand), and the owner check (the
// Editions query answers null for anyone but the signed-in owner).
//
// Owner edits live in this component's state and are written nowhere. The owner
// presses Edit (styled as the lesson's Edit button) and every line of text on the
// sheet becomes editable in place; each slot commits on blur. The title, tagline
// and points go through the model (they drive sizing and dropping); every other
// slot is a plain text override painted over its default. The PNG is
// a client-side rasterisation of the sheet's DOM at 2x, so the browser's own
// text layout, fonts and bidi are what get painted; the renderer is imported on
// the click, like the QR encoder. Print uses poster.css's print rules.
export function PosterPage({ token, fontClass }: { token: string; fontClass: string }) {
  const t = useTranslations("Poster");
  const course = useQuery(api.public.publicCourse, { token });
  const tenant = useQuery(api.tenantTheme.getTheme, course?.tenantSlug ? { slug: course.tenantSlug } : "skip");
  const owned = useQuery(api.translate.editions, course ? { topicSlug: course.slug } : "skip");

  const [points, setPoints] = useState<(string | null)[]>([null, null, null]);
  const [tagline, setTagline] = useState<string | null>(null);
  const [title, setTitle] = useState<string | null>(null);
  const [text, setText] = useState<Record<string, string>>({});
  const [emphasis, setEmphasis] = useState<PosterEdits["emphasis"]>(null);
  const [editing, setEditing] = useState(false);
  // Bumped on every commit so an edited element remounts from state: the user's
  // typing has already changed its DOM, and React must not reconcile against it.
  const [rev, setRev] = useState(0);
  const focusText = useRef("");
  const [qr, setQr] = useState<string | null>(null);
  const [scale, setScale] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);

  // The QR encodes the canonical public URL, the same one the Sharing tab's QR
  // download encodes, at 600 px with margin 2.
  const shareUrl = course ? publicCourseUrl(course.path, course.tenantSlug) : null;
  useEffect(() => {
    if (!shareUrl) return;
    let live = true;
    import("qrcode")
      .then((m) => m.default.toDataURL(shareUrl, { width: 600, margin: 2 }))
      .then((url) => live && setQr(url))
      .catch(() => {
        /* the sheet renders without its QR; the download will show the gap */
      });
    return () => {
      live = false;
    };
  }, [shareUrl]);

  // Fit the 1080 px canvas to the viewport on screen; print and PNG ignore this.
  useLayoutEffect(() => {
    const fit = () => setScale(Math.min(1, (window.innerWidth - 32) / 1080));
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);

  if (course === undefined || (course?.tenantSlug && tenant === undefined) || !shareUrl) {
    if (course === null) {
      return (
        <main className="flex min-h-dvh flex-col items-center justify-center gap-3 p-8 text-center">
          <h1 className="text-lg font-semibold text-accent">{t("notFound")}</h1>
          <p className="max-w-sm text-sm text-soft">{t("notFoundBody")}</p>
        </main>
      );
    }
    return <main className="flex min-h-dvh items-center justify-center p-8 text-sm text-soft">{t("loading")}</main>;
  }
  if (course === null) {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center gap-3 p-8 text-center">
        <h1 className="text-lg font-semibold text-accent">{t("notFound")}</h1>
        <p className="max-w-sm text-sm text-soft">{t("notFoundBody")}</p>
      </main>
    );
  }

  const m = posterModel(
    {
      course,
      tenant: course.tenantSlug ? (tenant ?? null) : null,
      edits: { points, emphasis, tagline, title },
      shareUrl,
    },
    (key, values) => t(key, values),
  );
  const isOwner = owned != null;

  // The owner selects a run of words in the poster's own title and presses the
  // button; the selection's offsets into the title text become the emphasis.
  const emphasise = () => {
    const h1 = titleRef.current;
    const sel = window.getSelection();
    if (!h1 || !sel || sel.rangeCount === 0 || sel.isCollapsed) return;
    const range = sel.getRangeAt(0);
    if (!h1.contains(range.startContainer) || !h1.contains(range.endContainer)) return;
    const lead = document.createRange();
    lead.selectNodeContents(h1);
    lead.setEnd(range.startContainer, range.startOffset);
    const start = lead.toString().length;
    setEmphasis({ start, end: start + range.toString().length });
    sel.removeAllRanges();
  };

  // Paint one editable slot. A render function, not a component, so the element
  // is not remounted on every render (only on `rev`). Enter ends the edit, and
  // nothing commits unless the text actually changed, so pressing a button beside
  // the title does not remount it and lose the owner's selection.
  const editable = (
    slot: string,
    Tag: EditableTag,
    content: ReactNode,
    commit: (value: string) => void,
    props: { className?: string; ref?: Ref<HTMLHeadingElement>; "data-len"?: string } = {},
  ) => {
    const El = Tag as "div";
    return (
      <El
        key={`${slot}-${rev}`}
        {...(props as object)}
        contentEditable={editing}
        suppressContentEditableWarning
        data-placeholder={editing ? t("emptySlot") : undefined}
        onFocus={(e) => (focusText.current = e.currentTarget.innerText)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            e.currentTarget.blur();
          }
        }}
        onBlur={(e) => {
          const value = squash(e.currentTarget.innerText);
          if (value === squash(focusText.current)) return;
          commit(value);
          setRev((r) => r + 1);
        }}
      >
        {content}
      </El>
    );
  };
  const over = (slot: string, Tag: EditableTag, fallback: ReactNode, className?: string) =>
    editable(slot, Tag, text[slot] ?? fallback, (v) => setText((x) => ({ ...x, [slot]: v })), { className });

  const edited = points.some((p) => p !== null) || tagline !== null || title !== null || emphasis !== null || Object.keys(text).length > 0;
  const resetAll = () => {
    setPoints([null, null, null]);
    setTagline(null);
    setTitle(null);
    setText({});
    setEmphasis(null);
    setRev((r) => r + 1);
  };

  // Printing and rasterising take the sheet as it reads, without edit chrome.
  const stopEditing = () => flushSync(() => setEditing(false));

  const download = async () => {
    const node = sheetRef.current;
    if (!node) return;
    stopEditing();
    setBusy(true);
    setError(null);
    try {
      const { toPng } = await import("html-to-image");
      const url = await toPng(node, { pixelRatio: 2, width: 1080, height: 1350 });
      const a = document.createElement("a");
      a.href = url;
      a.download = `${course.slug}-${course.lang}-poster.png`;
      a.click();
    } catch {
      setError(t("pngError"));
    } finally {
      setBusy(false);
    }
  };

  const sheetStyle = {
    "--cream": m.palette.cream,
    "--cream2": m.palette.cream2,
    "--navy": m.palette.navy,
    "--navy2": m.palette.navy2,
    "--gold": m.palette.gold,
    "--slate": m.palette.slate,
    "--card": m.palette.card,
  } as CSSProperties;

  const button = "inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold shadow-sm transition-colors disabled:opacity-60";

  return (
    <main className="poster-stage bg-paper">
      {isOwner && (
        <div className="no-print flex w-full max-w-[1080px] flex-col items-end gap-3">
          <button
            type="button"
            onClick={() => setEditing((v) => !v)}
            aria-pressed={editing}
            className="flex items-center gap-1.5 rounded-lg bg-accent px-2.5 py-1.5 text-sm font-medium text-white shadow-sm transition-colors hover:bg-accent/90"
          >
            <Icon name="edit" className="h-4 w-4" /> {editing ? t("done") : t("edit")}
          </button>
          {editing && (
            <section className="flex w-full flex-col gap-3 rounded-2xl border border-line bg-card p-4">
              <div>
                <h2 className="text-sm font-semibold text-ink">{t("panelTitle")}</h2>
                <p className="text-xs text-soft">{t("panelBody")}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" onClick={emphasise} className={`${button} border border-line bg-hi text-ink hover:bg-line/40`}>
                  {t("emphasise")}
                </button>
                {emphasis && (
                  <button type="button" onClick={() => setEmphasis(null)} className={`${button} border border-line bg-card text-soft hover:bg-hi`}>
                    {t("clearEmphasis")}
                  </button>
                )}
                {edited && (
                  <button type="button" onClick={resetAll} className={`${button} border border-line bg-card text-soft hover:bg-hi`}>
                    {t("resetAll")}
                  </button>
                )}
              </div>
              <span className="text-xs text-soft">{t("emphasiseHint")}</span>
            </section>
          )}
        </div>
      )}
      <div className="poster-scale" style={{ "--s": scale } as CSSProperties}>
        <div ref={sheetRef} className={`poster-sheet ${fontClass}`} data-editing={editing || undefined} lang={m.lang} dir={m.dir} data-script={m.script} style={sheetStyle}>
          <div className="poster-frame" />
          <div className="poster-page">
            {m.logoUrl ? (
              <img className="poster-logo" src={m.logoUrl} alt={m.tenantName} />
            ) : (
              over("tenantName", "div", m.tenantName, "poster-logo-fallback")
            )}
            {/* The body centres in whatever the logo and footer leave, so a sheet
                with no tagline and few points does not float up and leave a
                void above the footer; a full sheet lays out as the template. */}
            <div className="poster-body">
            {over("eyebrow", "div", m.eyebrow, "poster-eyebrow")}
            {editable(
              "title",
              "h1",
              <>
                {m.title.before}
                {m.title.em && <em>{m.title.em}</em>}
                {m.title.after}
              </>,
              (v) => {
                // The emphasis is offsets into the old words; new words drop it.
                setTitle(v || null);
                setEmphasis(null);
              },
              { ref: titleRef, "data-len": m.titleLen },
            )}
            {(m.tagline || editing) && editable("tagline", "p", m.tagline, setTagline, { className: "poster-sub" })}
            <div className="poster-rule" />
            <ul className="poster-points">
              {/* While editing, all three slots show (an emptied one with a
                  placeholder) so a dropped point can be typed back in place. */}
              {(editing ? m.pointSlots : m.points).map((p, i) =>
                editable(`point${i}`, "li", p, (v) => setPoints((ps) => ps.map((x, j) => (j === i ? v : x)))),
              )}
            </ul>
            <section className="poster-card">
              <div className="poster-qr">{qr && <img src={qr} alt={t("qrAlt")} />}</div>
              <div>
                {over("ctaKicker", "div", m.cta.kicker, "poster-cta-kicker")}
                {over("ctaTitle", "div", m.cta.title, "poster-cta-title")}
                {over("ctaOr", "p", m.cta.or, "poster-cta-or")}
                {over("host", "div", m.host, "poster-url")}
                {m.price && (
                  <p className="poster-price">
                    {over("price", "strong", m.price.label)} {over("priceSuffix", "span", m.price.suffix)}
                  </p>
                )}
              </div>
            </section>
            </div>
            <footer className="poster-footer">
              <div className="poster-langs">
                {m.langs && (
                  <>
                    {over("langs1", "span", t.rich("langsLine1", { count: m.langs.count, strong: (c) => <strong>{c}</strong> }))}
                    <br />
                    {over(
                      "langs2",
                      "span",
                      m.langs.more > 0
                        ? t("langsMore", { names: m.langs.named.join(" · "), more: m.langs.more })
                        : t("langsNames", { names: m.langs.named.join(" · ") }),
                    )}
                  </>
                )}
              </div>
              <div className="poster-brand">
                {over("tenantName", "b", m.tenantName)}
                {((text.tenantMotto ?? m.tenantMotto) || editing) && over("tenantMotto", "span", m.tenantMotto)}
              </div>
            </footer>
          </div>
        </div>
      </div>

      <div className="no-print flex w-full max-w-2xl flex-col gap-5">
        <div className="flex flex-wrap items-center justify-center gap-3">
          <button type="button" disabled={busy} onClick={() => void download()} className={`${button} bg-accent text-white hover:bg-accent/90`}>
            {busy ? t("downloading") : t("downloadPng")}
          </button>
          <button
            type="button"
            onClick={() => {
              stopEditing();
              window.print();
            }} className={`${button} border border-gold/50 bg-card text-accent hover:bg-hi`}>
            {t("print")}
          </button>
        </div>
        {error && <p className="text-center text-sm text-danger">{error}</p>}

      </div>
    </main>
  );
}

type EditableTag = "div" | "span" | "p" | "li" | "b" | "strong" | "h1";

const squash = (s: string) => s.replace(/\s+/g, " ").trim();
