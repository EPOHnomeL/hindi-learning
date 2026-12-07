"use client";

import { useMutation } from "convex/react";
import { useQuery } from "convex-helpers/react/cache";
import { type FunctionReturnType } from "convex/server";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState, type ReactNode, type Ref } from "react";
import { api } from "../../../../convex/_generated/api";
import { refusalTag, useMutationRun } from "../mutationRun";
import { ConfirmDialog } from "../ui";
import {
  audience,
  blocker,
  decimalSep,
  errors,
  initialPlan,
  isLive,
  lowPrice,
  offlineArgs,
  parsePrice,
  priceGate,
  randsInput,
  refusalKey,
  reviewLines,
  startStep,
  steps,
  toArgs,
  type Audience,
  type Blocker,
  type Plan,
  type PriceGate,
  type PublishFacts,
  type Step,
} from "./publishDerive";
import { Sheet, type Edition } from "./shared";

// The guided "Publish course" sheet (ADR 0038): finish, access, price, review,
// then one call to `catalogue.publishEdition`, which writes everything or
// nothing. Every rule lives in publishDerive.ts; this file only lays it out.

type EditionsData = NonNullable<FunctionReturnType<typeof api.translate.editions>>;

const AUDIENCE_KEY: Record<Audience, string> = {
  private: "audPrivate",
  "private-paid": "audPrivatePaid",
  "link-free": "audLinkFree",
  "link-paid": "audLinkPaid",
  "members-free": "audMembersFree",
  "open-paid": "audOpenPaid",
  "open-free": "audOpenFree",
};

const BLOCKER_KEY: Record<Blocker, string> = {
  "not-started": "blockNotStarted",
  "no-lessons": "blockNoLessons",
  translating: "blockTranslating",
  failed: "blockFailed",
};

const GATE_KEY: Record<Exclude<PriceGate, "ok">, string> = {
  "needs-done": "gateNeedsDone",
  "selling-off": "gateSellingOff",
  "not-seller": "gateNotSeller",
  "no-payout-details": "gateNoPayout",
};

// errors() codes to catalogue keys. "needs-done" and "links-off" reuse the
// refusal copy, so the review says the same thing the server would.
const ERROR_KEY: Record<string, string> = {
  empty: "errEmpty",
  format: "errFormat",
  "too-low": "errTooLow",
  "too-high": "errTooHigh",
  "needs-done": "errNeedsDone",
  "links-off": "errLinksOff",
};
const PARSE_ERRORS = new Set(["empty", "format", "too-low", "too-high"]);

export function PublishSheet({
  topicSlug,
  data,
  edition,
  editionCount,
  notify,
  onClose,
  onGoToSharing,
}: {
  topicSlug: string;
  data: EditionsData;
  edition: Edition;
  editionCount: number;
  notify: (message: string) => void;
  onClose: () => void;
  onGoToSharing: () => void;
}) {
  const t = useTranslations("Publish");
  const pricing = useQuery(api.market.editionPricing, { topicSlug });
  const seller = useQuery(api.sellers.sellerStatus);
  const title = editionCount > 1 ? t("titleLanguage", { language: edition.name }) : t("title");

  // Rebuilt every render from reactive queries, so a change made in the Sharing
  // tab meanwhile is what toArgs sees at submit time.
  const row = pricing?.find((p) => p.lang === edition.lang);
  const facts: PublishFacts | null =
    pricing === undefined || seller === undefined
      ? null
      : {
          status: data.status,
          lessonCount: data.lessonCount,
          publicLinksAllowed: data.publicLinksAllowed,
          edition,
          listing: row ? { amount: row.amount, usdAmount: row.usdAmount, eurAmount: row.eurAmount } : null,
          seller,
        };

  const [confirmOffline, setConfirmOffline] = useState(false);
  const [stopSelling, setStopSelling] = useState(true);
  const offline = useMutationRun(useMutation(api.catalogue.publishEdition), (e) => t(refusalKey(refusalTag(e))));

  return (
    <>
      <Sheet title={title} onClose={onClose}>
        {facts === null ? (
          <p className="text-[0.78rem] text-soft">{t("loading")}</p>
        ) : (
          // Mounted only once the facts exist, so initialPlan seeds from real data.
          <PublishFlow
            topicSlug={topicSlug}
            facts={facts}
            multiEdition={editionCount > 1}
            notify={notify}
            onClose={onClose}
            onGoToSharing={onGoToSharing}
            onTakeOffline={() => {
              // "Also stop selling" is ticked by default every time the confirm opens,
              // not left as an earlier, cancelled confirm had it.
              setStopSelling(true);
              setConfirmOffline(true);
            }}
          />
        )}
      </Sheet>
      {/* A sibling of the Sheet, never inside it: React bubbles a dialog's
          synthetic `close` up the component tree, so a confirm nested in the
          Sheet would close the Sheet too when cancelled. */}
      {confirmOffline && facts && (
        <ConfirmDialog
          title={t("offlineTitle")}
          body={t("offlineBody")}
          extra={
            facts.listing || offline.error ? (
              <div className="flex flex-col gap-2">
                {facts.listing && (
                  <Choice
                    type="checkbox"
                    checked={stopSelling}
                    onChange={setStopSelling}
                    title={t("offlineStopSelling")}
                    sub={t("offlineStopSellingSub")}
                  />
                )}
                {offline.error && (
                  <p role="alert" className="text-xs text-danger">
                    {offline.error}
                  </p>
                )}
              </div>
            ) : undefined
          }
          confirmLabel={t("offlineConfirm")}
          confirmDisabled={offline.busy}
          onConfirm={() => {
            void offline.run(offlineArgs(topicSlug, facts, stopSelling)).then((ok) => {
              if (ok === undefined) return;
              notify(t("toastOffline"));
              onClose();
            });
          }}
          onClose={() => {
            offline.reset();
            setConfirmOffline(false);
          }}
        />
      )}
    </>
  );
}

function PublishFlow({
  topicSlug,
  facts: f,
  multiEdition,
  notify,
  onClose,
  onGoToSharing,
  onTakeOffline,
}: {
  topicSlug: string;
  facts: PublishFacts;
  multiEdition: boolean;
  notify: (message: string) => void;
  onClose: () => void;
  onGoToSharing: () => void;
  onTakeOffline: () => void;
}) {
  const t = useTranslations("Publish");
  const sep = decimalSep(useLocale());
  const [plan, setPlan] = useState<Plan>(() => initialPlan(f, sep));
  const [start] = useState<Step>(() => startStep(f));
  const [stepState, setStep] = useState<Step>(start);
  const publish = useMutationRun(useMutation(api.catalogue.publishEdition), (e) => t(refusalKey(refusalTag(e))));
  const uid = useId();
  const titleId = `${uid}-title`;
  const priceId = `${uid}-price`;

  // A step change replaces the whole body, so the button just pressed (Change,
  // Go back) is gone, and Next/Back stay put while the step changes silently.
  // Moving focus to the new step's heading fixes both. Skipped on open (compared
  // with the last step shown, so StrictMode's double effect run is a no-op).
  const heading = useRef<HTMLHeadingElement>(null);
  const shownStep = useRef(stepState);
  useEffect(() => {
    if (shownStep.current !== stepState) heading.current?.focus();
    shownStep.current = stepState;
  }, [stepState]);

  const live = isLive(f);
  const block = blocker(f);
  const list = steps(f);
  // The course can turn completed under us (Course settings), dropping "finish".
  const step = list.includes(stepState) ? stepState : list[0]!;
  const index = list.indexOf(step);
  const update = (patch: Partial<Plan>) => {
    publish.reset();
    setPlan((p) => ({ ...p, ...patch }));
  };

  const offlineButton = live && (
    <button
      type="button"
      onClick={onTakeOffline}
      disabled={publish.busy}
      className="mt-4 min-h-11 w-full rounded-lg px-3 py-2 text-center text-sm font-medium text-danger transition-colors hover:bg-bad disabled:opacity-60"
    >
      {t("takeOffline")}
    </button>
  );

  // A blocked Edition can't go live, but a live one can still go offline
  // (publishDerive.blocker's comment), so Take offline sits under the card.
  if (block) {
    return (
      <>
        <div className="rounded-xl border border-line bg-card p-4">
          <p className="text-sm font-semibold text-ink">{t(`${BLOCKER_KEY[block]}Title`)}</p>
          <p className="mt-1 text-[0.8rem] leading-relaxed text-soft">{t(`${BLOCKER_KEY[block]}Body`)}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="mt-5 min-h-11 w-full rounded-lg bg-accent px-3 py-2 text-sm font-medium text-white transition-colors hover:bg-accent/90"
        >
          {t("close")}
        </button>
        {offlineButton}
      </>
    );
  }

  const errs = errors(f, plan);
  const priceErrs = errs.filter((e) => PARSE_ERRORS.has(e));
  const gate = priceGate(f, plan);
  const args = toArgs(topicSlug, f, plan);
  const audienceLine = <p className="text-[0.8rem] leading-relaxed text-soft">{t(AUDIENCE_KEY[audience(plan)])}</p>;

  const submit = () => {
    if (!args) return onClose();
    const first = !live;
    void publish.run(args).then((ok) => {
      if (ok === undefined) return;
      notify(first ? t("toastPublished") : t("toastSaved"));
      onClose();
    });
  };

  let body: ReactNode;
  let primary: { label: string; disabled: boolean; onClick: () => void };
  const next = () => setStep(list[index + 1]!);

  if (step === "finish") {
    body = (
      <>
        <StepTitle id={titleId} ref={heading}>{t("finishTitle")}</StepTitle>
        <div role="radiogroup" aria-labelledby={titleId} className="flex flex-col gap-2">
          <Choice
            type="radio"
            name="finish"
            checked={!plan.markDone}
            onChange={() => update({ markDone: false })}
            title={t("finishNo")}
            sub={t("finishNoSub")}
          />
          <Choice
            type="radio"
            name="finish"
            checked={plan.markDone}
            onChange={() => update({ markDone: true })}
            title={t("finishYes")}
            sub={t("finishYesSub")}
          />
        </div>
        {(multiEdition || !f.edition.source) && <p className="mt-3 text-xs text-soft">{t("finishAllLanguages")}</p>}
      </>
    );
    primary = { label: t("next"), disabled: false, onClick: next };
  } else if (step === "access") {
    const linkLocked = !f.publicLinksAllowed && f.edition.publicToken === null;
    body = (
      <>
        <StepTitle id={titleId} ref={heading}>{t("accessTitle")}</StepTitle>
        <div role="group" aria-labelledby={titleId} className="flex flex-col gap-2">
          <Choice
            type="checkbox"
            checked={plan.listed}
            onChange={(v) => update({ listed: v })}
            title={t("accessListed")}
            sub={t("accessListedSub")}
          />
          <Choice
            type="checkbox"
            checked={plan.publicLink}
            disabled={linkLocked}
            onChange={(v) => update({ publicLink: v })}
            title={t("accessLink")}
            sub={linkLocked ? t("accessLinksOff") : t("accessLinkSub")}
          />
        </div>
        <div className="mt-3">{audienceLine}</div>
      </>
    );
    primary = { label: t("next"), disabled: false, onClick: next };
  } else if (step === "price") {
    // Gated: Paid is disabled, unless a listing exists, which then shows as kept.
    const kept = gate !== "ok" && f.listing !== null;
    const paidDisabled = gate !== "ok" && f.listing === null;
    const parsed = parsePrice(plan.rands);
    const low = parsed.ok && lowPrice(parsed.cents);
    const describedBy = [...priceErrs.map((e) => `${priceId}-${e}`), ...(low ? [`${priceId}-low`] : [])].join(" ");
    body = (
      <>
        <StepTitle id={titleId} ref={heading}>{t("priceTitle")}</StepTitle>
        <div role="radiogroup" aria-labelledby={titleId} className="flex flex-col gap-2">
          <Choice
            type="radio"
            name="price"
            checked={!plan.paid}
            onChange={() => update({ paid: false })}
            title={t("priceFree")}
            sub={t("priceFreeSub")}
          />
          <Choice
            type="radio"
            name="price"
            checked={plan.paid}
            disabled={paidDisabled}
            onChange={() => update({ paid: true })}
            title={kept ? t("priceKept", { price: randsInput(f.listing!.amount, sep) }) : t("pricePaid")}
            sub={kept ? t("priceKeptHint") : t("pricePaidSub")}
          />
        </div>
        {gate !== "ok" && (
          <p className="mt-3 text-xs text-soft">
            {t(GATE_KEY[gate])}
            {gate === "needs-done" && <TextAction onClick={() => setStep("finish")}>{t("gateGoBack")}</TextAction>}
            {gate === "no-payout-details" && <TextAction onClick={onGoToSharing}>{t("gateOpenSharing")}</TextAction>}
          </p>
        )}
        {plan.paid && !kept && (
          <div className="mt-4">
            <label htmlFor="publish-price" className="text-xs font-medium text-ink">
              {t("priceLabel")}
            </label>
            <div className="mt-1 flex items-center rounded-lg border border-line bg-card focus-within:border-gold">
              <span className="ps-3 text-sm text-soft">R</span>
              <input
                id="publish-price"
                inputMode="decimal"
                aria-invalid={priceErrs.length > 0}
                aria-describedby={describedBy || undefined}
                autoComplete="off"
                placeholder="150"
                value={plan.rands}
                onChange={(e) => update({ rands: e.target.value })}
                className="min-h-11 w-full min-w-0 bg-transparent px-2 text-base focus:outline-none"
              />
            </div>
            {priceErrs.map((e) => (
              <p key={e} id={`${priceId}-${e}`} className="mt-1.5 text-xs text-danger">
                {t(ERROR_KEY[e]!)}
              </p>
            ))}
            {low && (
              // text-soft, not text-gold: gold on paper is 2.9:1, under AA for small text.
              <p id={`${priceId}-low`} className="mt-1.5 border-s-2 border-gold ps-2 text-xs text-soft">
                {t("warnLow")}
              </p>
            )}
          </div>
        )}
        {plan.paid && (f.listing?.usdAmount !== undefined || f.listing?.eurAmount !== undefined) && (
          <p className="mt-3 text-xs text-soft">{t("priceRegional")}</p>
        )}
      </>
    );
    primary = { label: t("next"), disabled: priceErrs.length > 0, onClick: next };
  } else {
    const lines = reviewLines(f, plan, sep);
    body = (
      <>
        <StepTitle id={titleId} ref={heading}>
          {live ? t("reviewTitleLive") : t("reviewTitleFirst")}
        </StepTitle>
        <p className="text-sm leading-relaxed text-ink">{t(AUDIENCE_KEY[audience(plan)])}</p>
        <ul className="mt-4 flex flex-col gap-2 border-t border-line pt-3">
          {lines.length === 0 ? (
            <li className="text-[0.8rem] text-soft">{t("lineNoChanges")}</li>
          ) : (
            lines.map((line) => (
              <li key={line.key} className="flex items-start gap-3">
                <span
                  id={`${uid}-${line.key}`}
                  className={`min-w-0 flex-1 text-[0.8rem] leading-relaxed ${line.tone === "danger" ? "text-danger" : "text-ink"}`}>
                  {t(line.key, line.values)}
                </span>
                <button
                  type="button"
                  aria-describedby={`${uid}-${line.key}`}
                  disabled={publish.busy}
                  onClick={() => setStep(line.step)}
                  className="shrink-0 text-xs font-medium text-accent underline-offset-2 hover:underline disabled:opacity-60"
                >
                  {t("change")}
                </button>
              </li>
            ))
          )}
        </ul>
        {errs.map((e) => (
          <p key={e} className="mt-2 text-xs text-danger">
            {t(ERROR_KEY[e] ?? "errorGeneric")}
          </p>
        ))}
      </>
    );
    primary = {
      label: !args ? t("close") : live ? t("save") : t("publish"),
      disabled: args !== null && (publish.busy || errs.length > 0),
      onClick: submit,
    };
  }

  // A live Edition opens on review, which then carries no counter.
  const counter = !(step === "review" && start === "review");

  return (
    <>
      {counter && (
        <p className="mb-2 text-[0.7rem] font-medium uppercase tracking-wide text-soft">
          {t("stepOf", { n: index + 1, total: list.length })}
        </p>
      )}
      {body}
      {publish.error && (
        <p role="alert" className="mt-4 text-xs text-danger">
          {publish.error}
        </p>
      )}
      <div className="mt-5 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => (index > 0 ? setStep(list[index - 1]!) : onClose())}
          disabled={publish.busy}
          className="min-h-11 rounded-lg px-3 py-2 text-sm font-medium text-soft transition-colors hover:bg-hi hover:text-ink disabled:opacity-60"
        >
          {index > 0 ? t("back") : t("close")}
        </button>
        <button
          type="button"
          onClick={primary.onClick}
          disabled={primary.disabled}
          className="min-h-11 rounded-lg bg-accent px-3 py-2 text-sm font-medium text-white transition-colors hover:bg-accent/90 disabled:opacity-60"
        >
          {primary.label}
        </button>
      </div>
      {step === "review" && offlineButton}
    </>
  );
}

// tabIndex -1 so a step change can move focus here (see PublishFlow).
function StepTitle({ id, ref, children }: { id: string; ref: Ref<HTMLHeadingElement>; children: ReactNode }) {
  return (
    <h3 id={id} ref={ref} tabIndex={-1} className="mb-3 text-base font-semibold text-ink focus:outline-none">
      {children}
    </h3>
  );
}

function TextAction({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} className="ms-1.5 font-medium text-accent underline underline-offset-2">
      {children}
    </button>
  );
}

// One full-width tappable option card: a native radio or checkbox inside a
// label, so the whole card toggles it and keyboard and screen readers get the
// real control.
function Choice({
  type,
  name,
  checked,
  disabled = false,
  onChange,
  title,
  sub,
}: {
  type: "radio" | "checkbox";
  name?: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
  title: string;
  sub: string;
}) {
  return (
    <label
      className={`flex min-h-11 items-start gap-3 rounded-xl border px-3 py-2.5 transition-colors ${
        disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer hover:bg-hi/40"
      } ${checked ? "border-accent bg-hi/30" : "border-line bg-card"}`}
    >
      <input
        type={type}
        name={name}
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-0.5 h-4 w-4 shrink-0 accent-accent"
      />
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium text-ink">{title}</span>
        <span className="mt-0.5 block text-xs leading-relaxed text-soft">{sub}</span>
      </span>
    </label>
  );
}
