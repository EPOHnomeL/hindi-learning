"use client";

import { useMutation } from "convex/react";
import { useQuery } from "convex-helpers/react/cache";
import { useTranslations } from "next-intl";
import { Fragment, useEffect, useRef, useState } from "react";
import { api } from "../../../../convex/_generated/api";
import { Icon } from "../icons";
import { useMutationRun } from "../mutationRun";
import { formatPrice } from "../Paygate";
import { barPercent, type EditorRow } from "./dashboardDerive";
import { EmptyPanel, type Edition } from "./shared";

// The Translators peer of the manage route (translator-sheet 02): a per-Edition
// data sheet the owner reads live, then the list where they paste each
// Edition's ad and poster links. The owner picked this shape from a four-layout
// prototype on 2026-12-03 (layout A's table, plus C's per-asset linking); the
// other layouts are on the throwaway branch `prototype/manage-translators`.
//
// "Translator" is the Edition's editors, accepted and invited, by the owner's
// ruling: no roster, no new data. Audio counts what is uploaded only.

type Sheet = NonNullable<ReturnType<typeof useSheet>>;
const useSheet = (topicSlug: string) => useQuery(api.translatorSheet.sheet, { topicSlug });

export function TranslatorsTab({ topicSlug, editions }: { topicSlug: string; editions: Edition[] }) {
  const t = useTranslations("ManageTranslators");
  const sheet = useSheet(topicSlug);
  const stats = useQuery(api.dashboard.courseStats, { topicSlug });
  const prices = useQuery(api.market.editionPricing, { topicSlug });
  const [open, setOpen] = useState<string | null>(null);

  if (sheet === undefined || stats === undefined || prices === undefined) {
    return <div className="h-64 animate-pulse rounded-xl border border-line bg-soft/10" />;
  }
  if (sheet === null || stats === null) return <EmptyPanel icon="x" tone="bad" message={t("loadError")} />;

  const rows = editions.flatMap((edition) => {
    const row = sheet.editions.find((e) => e.lang === edition.lang);
    if (!row) return [];
    return [
      {
        edition,
        row,
        editors: stats.editorRows.filter((r) => r.lang === edition.lang),
        price: prices.find((p) => p.lang === edition.lang) ?? null,
      },
    ];
  });

  return (
    <div className="flex flex-col gap-7">
      <p className="text-xs text-soft">{t("intro")}</p>

      {/* Below md (2026-12-03) each Edition is a card: seven columns do not fit a
          phone, and a sideways-scrolling table hid Ad, Poster and Status behind a
          swipe nobody makes. From md the table has the room. */}
      <ul className="flex flex-col gap-2 md:hidden">
        {rows.map(({ edition, row, editors, price }) => {
          const isOpen = open === edition.lang;
          return (
            <li key={edition.lang} className="rounded-xl border border-line bg-card">
              <button
                type="button"
                onClick={() => setOpen(isOpen ? null : edition.lang)}
                aria-expanded={isOpen}
                className="flex w-full flex-col gap-2 px-3 py-2.5 text-start"
              >
                <span className="flex items-center gap-2">
                  <Icon
                    name="chevron"
                    className={`h-3 w-3 shrink-0 text-soft transition-transform ${isOpen ? "rotate-180" : ""}`}
                  />
                  <span className="min-w-0 flex-1 truncate text-[13.5px] font-semibold text-ink">{edition.name}</span>
                  <Status published={edition.published} price={price} />
                </span>
                <span className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-[12.5px]">
                  <span className="text-soft">{t("colText")}</span>
                  <TextCell lang={edition.lang} edited={row.edited} lessonCount={sheet.lessonCount} />
                  <span className="text-soft">{t("colTranslator")}</span>
                  <Translator editors={editors} />
                  <span className="text-soft">{t("colAudio")}</span>
                  <AudioCell voices={row.voices} lessonCount={sheet.lessonCount} />
                </span>
              </button>
              <div className="flex gap-5 border-t border-line px-3 py-2 text-[12.5px]">
                <span className="flex items-center gap-1.5">
                  <span className="text-soft">{t("colAd")}</span>
                  <LinkOut url={row.adUrl} />
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="text-soft">{t("colPoster")}</span>
                  <LinkOut url={row.posterUrl} />
                </span>
              </div>
              {isOpen && (
                <div className="border-t border-line bg-paper/60 px-3 py-3">
                  <Detail row={row} editors={editors} lessonCount={sheet.lessonCount} prices={price ? priceList(price) : []} />
                </div>
              )}
            </li>
          );
        })}
      </ul>

      <div className="hidden overflow-x-auto rounded-xl border border-line bg-card md:block">
        <table className="w-full border-collapse text-[12.5px]">
          <thead>
            <tr className="text-start text-[11px] font-semibold text-soft">
              {(["colEdition", "colText", "colTranslator", "colAudio", "colAd", "colPoster", "colStatus"] as const).map(
                (key, i) => (
                  <th
                    key={key}
                    className={`whitespace-nowrap border-b border-line px-2.5 py-2 text-start ${i === 0 ? "sticky start-0 bg-card" : ""}`}
                  >
                    {t(key)}
                  </th>
                ),
              )}
            </tr>
          </thead>
          <tbody>
            {rows.map(({ edition, row, editors, price }) => {
              const isOpen = open === edition.lang;
              return (
                <Fragment key={edition.lang}>
                  <tr
                    onClick={() => setOpen(isOpen ? null : edition.lang)}
                    aria-expanded={isOpen}
                    className="cursor-pointer align-middle hover:bg-hi/50"
                  >
                    <td className="sticky start-0 whitespace-nowrap border-b border-line bg-card px-2.5 py-2.5 font-semibold text-ink">
                      <span className="inline-flex items-center gap-1">
                        <Icon
                          name="chevron"
                          className={`h-3 w-3 shrink-0 text-soft transition-transform ${isOpen ? "rotate-180" : ""}`}
                        />
                        {edition.name}
                      </span>
                    </td>
                    <td className="whitespace-nowrap border-b border-line px-2.5 py-2.5 tabular-nums">
                      <TextCell lang={edition.lang} edited={row.edited} lessonCount={sheet.lessonCount} />
                    </td>
                    <td className="max-w-[12rem] border-b border-line px-2.5 py-2.5 xl:max-w-[20rem]">
                      <Translator editors={editors} />
                    </td>
                    <td className="whitespace-nowrap border-b border-line px-2.5 py-2.5 tabular-nums">
                      <AudioCell voices={row.voices} lessonCount={sheet.lessonCount} />
                    </td>
                    <td className="whitespace-nowrap border-b border-line px-2.5 py-2.5">
                      <LinkOut url={row.adUrl} />
                    </td>
                    <td className="whitespace-nowrap border-b border-line px-2.5 py-2.5">
                      <LinkOut url={row.posterUrl} />
                    </td>
                    <td className="whitespace-nowrap border-b border-line px-2.5 py-2.5">
                      <Status published={edition.published} price={price} />
                    </td>
                  </tr>
                  {isOpen && (
                    <tr>
                      <td colSpan={7} className="border-b border-line bg-paper/60 px-3 py-3">
                        <Detail row={row} editors={editors} lessonCount={sheet.lessonCount} prices={price ? priceList(price) : []} />
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>

      <section className="flex flex-col gap-3">
        <div className="flex flex-col gap-0.5">
          <h3 className="text-[11px] font-bold uppercase tracking-wider text-soft">{t("linksTitle")}</h3>
          <p className="text-xs text-soft">{t("linksHint")}</p>
        </div>
        <ul className="grid gap-2 lg:grid-cols-2 xl:grid-cols-3">
          {rows.map(({ edition, row }) => (
            <li key={edition.lang} className="flex flex-col gap-2 rounded-xl border border-line bg-card px-3 py-2.5">
              <span className="text-[13px] font-semibold text-ink">{edition.name}</span>
              <LinkField topicSlug={topicSlug} lang={edition.lang} kind="ad" saved={row.adUrl} label={t("adLink")} />
              <LinkField topicSlug={topicSlug} lang={edition.lang} kind="poster" saved={row.posterUrl} label={t("posterLink")} />
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

type Price = { amount: number; currency: string; usdAmount?: number; eurAmount?: number };
function priceList(p: Price): string[] {
  return [
    formatPrice(p.amount, p.currency),
    ...(p.usdAmount != null ? [formatPrice(p.usdAmount, "usd")] : []),
    ...(p.eurAmount != null ? [formatPrice(p.eurAmount, "eur")] : []),
  ];
}

// The cells the table and the phone cards share.
function TextCell({ lang, edited, lessonCount }: { lang: string; edited: number; lessonCount: number }) {
  const t = useTranslations("ManageTranslators");
  if (lang === "en") return <span className="text-soft">{t("source")}</span>;
  return (
    <span className="inline-flex items-center gap-1.5 tabular-nums">
      {edited}/{lessonCount}
      <Meter value={edited} max={lessonCount} />
    </span>
  );
}

function AudioCell({ voices, lessonCount }: { voices: { uploaded: number }[]; lessonCount: number }) {
  const t = useTranslations("ManageTranslators");
  if (voices.length === 0) return <span className="text-soft">{t("notNarrated")}</span>;
  const uploaded = voices.reduce((n, v) => n + v.uploaded, 0);
  return <span className="tabular-nums">{`${uploaded}/${voices.length * lessonCount}`}</span>;
}

function Status({ published, price }: { published: boolean; price: Price | null }) {
  const t = useTranslations("ManageTranslators");
  const list = price ? priceList(price) : [];
  return (
    <span className="inline-flex shrink-0 items-center whitespace-nowrap">
      <span
        className={`rounded-full px-2 py-px text-[11px] font-semibold ${
          published ? "bg-good text-good-b" : "bg-soft/15 text-soft"
        }`}
      >
        {published ? t("live") : t("draft")}
      </span>
      {list.length > 0 && (
        <span className="ms-1.5 text-[11.5px] text-soft" title={list.join(", ")}>
          {list[0]}
          {list.length > 1 && ` +${list.length - 1}`}
        </span>
      )}
    </span>
  );
}

function Meter({ value, max }: { value: number; max: number }) {
  return (
    <span
      className="inline-block h-1.5 w-12 rounded-[3px]"
      style={{ background: "color-mix(in srgb, var(--color-accent2) 16%, transparent)" }}
      aria-hidden
    >
      <span className="block h-full rounded-[3px] bg-accent2" style={{ width: `${barPercent(value, max)}%` }} />
    </span>
  );
}

function Translator({ editors }: { editors: EditorRow[] }) {
  const t = useTranslations("ManageTranslators");
  const first = editors[0];
  if (!first) return <span className="text-soft">{t("nobody")}</span>;
  return (
    <span className="flex min-w-0 items-center gap-1" title={editors.map((e) => e.person).join(", ")}>
      <span className={`min-w-0 truncate ${first.pending ? "text-soft" : "text-ink"}`}>{first.person}</span>
      {editors.length > 1 && <span className="shrink-0 text-soft">+{editors.length - 1}</span>}
    </span>
  );
}

function LinkOut({ url }: { url: string | null }) {
  const t = useTranslations("ManageTranslators");
  if (!url) return <span className="text-soft">{t("notLinked")}</span>;
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      onClick={(e) => e.stopPropagation()}
      className="inline-flex items-center gap-1 font-semibold text-accent hover:underline"
    >
      {t("open")}
      <Icon name="ext" className="h-3 w-3" />
    </a>
  );
}

// A row opened: each voice with its uploaded count and a play button for its
// first recording, then the full list of the Edition's editors and prices.
function Detail({
  row,
  editors,
  lessonCount,
  prices,
}: {
  row: Sheet["editions"][number];
  editors: EditorRow[];
  lessonCount: number;
  prices: string[];
}) {
  const t = useTranslations("ManageTranslators");
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState<string | null>(null);
  const toggle = (voiceId: string, url: string) => {
    const el = audio.current;
    if (!el) return;
    if (playing === voiceId) {
      el.pause();
      setPlaying(null);
      return;
    }
    el.src = url;
    void el.play().catch(() => setPlaying(null));
    setPlaying(voiceId);
  };

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="flex flex-col gap-2">
        <h4 className="text-[11px] font-semibold text-soft">{t("voicesTitle")}</h4>
        {row.voices.length === 0 ? (
          <p className="text-xs text-soft">{t("noVoices")}</p>
        ) : (
          row.voices.map((voice) => (
            <div key={voice.voiceId} className="flex items-center gap-2.5">
              <button
                type="button"
                disabled={!voice.sampleUrl}
                onClick={() => voice.sampleUrl && toggle(voice.voiceId, voice.sampleUrl)}
                aria-label={playing === voice.voiceId ? t("pause") : t("play", { voice: voice.voiceId })}
                className={`grid h-7 w-7 shrink-0 place-items-center rounded-full border transition-colors disabled:opacity-40 ${
                  playing === voice.voiceId ? "border-accent bg-accent text-paper" : "border-line bg-card text-ink hover:bg-hi"
                }`}
              >
                <Icon name={playing === voice.voiceId ? "pause" : "play"} className="h-3.5 w-3.5" />
              </button>
              <div className="min-w-0 flex-1">
                <div className="text-[12.5px] font-semibold text-ink">{voice.voiceId}</div>
                <div className="flex items-center gap-2 text-[11.5px] text-soft">
                  <Meter value={voice.uploaded} max={lessonCount} />
                  {t("voiceUploaded", { uploaded: voice.uploaded, total: lessonCount })}
                </div>
              </div>
            </div>
          ))
        )}
        <audio ref={audio} onEnded={() => setPlaying(null)} preload="none" />
      </div>
      <div className="flex flex-col gap-2">
        <h4 className="text-[11px] font-semibold text-soft">{t("translatorsTitle")}</h4>
        {editors.length === 0 ? (
          <p className="text-xs text-soft">{t("nobody")}</p>
        ) : (
          <ul className="flex flex-col gap-1 text-[12.5px]">
            {editors.map((e) => (
              <li key={`${e.pending ? "p" : "a"}:${e.person}`} className="truncate">
                {e.person}
                {e.pending && <span className="text-soft"> ({t("invited")})</span>}
              </li>
            ))}
          </ul>
        )}
        {prices.length > 0 && <p className="text-[12px] text-soft">{prices.join(", ")}</p>}
      </div>
    </div>
  );
}

// One pasted link: an input that starts on the saved value and saves on its own.
function LinkField({
  topicSlug,
  lang,
  kind,
  saved,
  label,
}: {
  topicSlug: string;
  lang: string;
  kind: "ad" | "poster";
  saved: string | null;
  label: string;
}) {
  const t = useTranslations("ManageTranslators");
  const [value, setValue] = useState(saved ?? "");
  // Follow the live value when it changes elsewhere, unless the owner is mid-edit.
  const [base, setBase] = useState(saved);
  useEffect(() => {
    if (saved !== base) {
      setBase(saved);
      setValue(saved ?? "");
    }
  }, [saved, base]);
  const { run, busy, error } = useMutationRun(useMutation(api.translatorSheet.setLink), t("linkError"));
  const dirty = value.trim() !== (saved ?? "");

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void run({ topicSlug, lang, kind, url: value });
      }}
      className="flex flex-col gap-1"
    >
      <label className="flex items-center gap-2">
        <span className="w-20 shrink-0 text-[12px] text-soft">{label}</span>
        <input
          type="url"
          inputMode="url"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="https://"
          className="min-w-0 flex-1 rounded-lg border border-line bg-paper px-2.5 py-1.5 text-[16px] text-ink focus:border-gold focus:outline-none sm:text-sm"
        />
        <button
          type="submit"
          disabled={busy || !dirty}
          className="shrink-0 rounded-lg border border-line bg-card px-2.5 py-1.5 text-[12px] font-semibold text-ink transition-colors hover:bg-hi hover:text-accent disabled:opacity-50"
        >
          {t("save")}
        </button>
      </label>
      {error && <p className="text-xs text-danger">{error}</p>}
    </form>
  );
}
