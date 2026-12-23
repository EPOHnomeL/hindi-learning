"use client";

import { useMutation } from "convex/react";
import { useQuery } from "convex-helpers/react/cache";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api } from "../../../convex/_generated/api";
import { EmblemSection } from "./Certificate";
import { Icon, type IconName } from "./icons";
import { useMutationRun } from "./mutationRun";
import { lessonHeadTitle } from "./readerDerive";
import { ConfirmDialog, IconButton, Switch } from "./ui";

// "Course settings" (UI redesign): Details, the certificate emblem, and the
// completion lifecycle. Details follows a target Edition (`lang`): on a
// translated Edition it edits that Edition's title & mission (replacing the old
// title pencil); on the English source it edits the source. It self-resolves the
// served Edition from `lang` via `courseHeader`, so a caller just passes a
// language.
//
// It has ONE home as of 2026-09-08: the manage route's Course settings tab. The
// dashboard card's kebab was the other door, and both it and the dialog wrapper
// this file used to export went with it, so there is no longer a second place to
// change a course from.
//
// The `owner={false}` branch below, an Editor's Details-only view, is DEAD CODE:
// nothing renders it. Commit e228ba5 (2026-08-23) removed the reader's door when
// it trimmed the reader drawer to lessons, references and resources, and that
// commit message records the cost in its own words, "a translated Edition Editor
// loses the Details door". The branch is kept rather than deleted because
// ui-overhaul 17 decided the door returns in the reader, Details only, gated on
// the per-Edition `canEdit` that `courseHeader` already computes server side (ADR
// 0020). Ticket 20 revives it.
export function CourseSettingsBody({
  topicSlug,
  status,
  owner = true,
  lang = null,
}: {
  topicSlug: string;
  status: "seeded" | "active" | "completed";
  owner?: boolean;
  lang?: string | null;
}) {
  const t = useTranslations("CourseSettings");
  const translated = lang != null && lang !== "en";
  // Self-resolve the served Edition (owner-deduped: the reader already holds this
  // exact query). Skipped entirely on the English source.
  const header = useQuery(api.content.reader.courseHeader, translated ? { topicSlug, lang } : "skip");
  const edition =
    translated && header
      ? {
          lang: header.lang,
          native: header.editions.find((e) => e.lang === header.lang)?.native ?? header.lang,
          title: header.title,
          mission: header.mission,
        }
      : null;

  return (
    // From lg (2026-12-03) the title and mission editor take the wider left
    // column and stay in view while the settings beside them scroll. An editor
    // has no settings column, so their editor keeps the full width.
    <div
      className={`grid gap-x-12 ${owner ? "lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:items-start" : ""}`}
    >
      <div className={owner ? "pb-5 lg:sticky lg:top-0" : ""}>
        {translated ? (
          edition ? (
            <EditionDetailsSection topicSlug={topicSlug} edition={edition} />
          ) : (
            <p className="text-[0.78rem] text-soft">{t("loading")}</p>
          )
        ) : (
          <DetailsSection topicSlug={topicSlug} />
        )}
      </div>
      {owner && (
        <div className="flex flex-col">
          <div className="border-t border-line py-5 lg:border-t-0 lg:pt-0">
            <TeacherQaSection topicSlug={topicSlug} />
          </div>
          <div className="border-t border-line py-5">
            <CertificatesSection topicSlug={topicSlug} />
          </div>
          <div className="border-t border-line py-5">
            <FullCourseSection topicSlug={topicSlug} />
          </div>
          <div className="border-t border-line py-5">
            <LessonsSection topicSlug={topicSlug} />
          </div>
          <div className="border-t border-line py-5">
            <EmblemSection topicSlug={topicSlug} />
          </div>
          <div className="border-t border-line py-5">
            <CompletionSection topicSlug={topicSlug} status={status} />
          </div>
          <div className="border-t border-line pt-5">
            <DeleteSection topicSlug={topicSlug} />
          </div>
        </div>
      )}
    </div>
  );
}

// One on/off setting: its heading, a line saying what the current state means, and
// the switch. A refused change is said in place of nothing, under that line.
function ToggleSetting({
  heading,
  icon,
  on,
  hint,
  error,
  disabled,
  onChange,
}: {
  heading: string;
  icon: IconName;
  on: boolean;
  hint: string;
  error: string | null;
  disabled: boolean;
  onChange: (on: boolean) => void;
}) {
  return (
    <div>
      <h4 className="text-[0.8125rem] font-bold text-ink">{heading}</h4>
      <div className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-line bg-card px-3 py-2.5">
        <div className="flex min-w-0 items-center gap-3">
          <span
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] transition-colors ${
              on ? "bg-accent2/15 text-accent2" : "bg-hi text-soft"
            }`}
          >
            <Icon name={icon} className="h-4.5 w-4.5" />
          </span>
          <span className="text-[0.72rem] text-soft">
            {hint}
            {error && <span className="block text-danger">{error}</span>}
          </span>
        </div>
        <Switch checked={on} disabled={disabled} onChange={onChange} />
      </div>
    </div>
  );
}

// Teacher Q&A (teacher-qa): whether this COURSE offers a question channel at
// all, as an on/off toggle. Per Topic and pedagogical, which is why ui-overhaul
// 17 moved it here from the per-Edition sharing panel: in a course-scoped
// surface it needs no guard and no "applies to the whole course" disclaimer.
// Owner-only server-side (capture.setTeacherQa).
//
// Reads its current value from the reader's own course bundle
// (content.reader.courseHeader), where an absent field resolves to ON. Distinct
// from the `qa` TENANT feature flag, which is the admin portal's.
function TeacherQaSection({ topicSlug }: { topicSlug: string }) {
  const t = useTranslations("CourseSettings");
  const header = useQuery(api.content.reader.courseHeader, { topicSlug });
  // Was a `finally` with no `catch`: a refused toggle (the tenant's `qa` flag
  // off, not the owner) snapped back with nothing said. Ticket 32.
  const { run, busy, error } = useMutationRun(useMutation(api.capture.setTeacherQa), t("updateError"));
  // Absence means ON, and so does a header still loading: the toggle must never
  // flash "off" on a course whose Q&A is open.
  const on = header?.teacherQa ?? true;

  return (
    <ToggleSetting
      heading={t("teacherQa")}
      icon="chat"
      on={on}
      hint={on ? t("teacherQaOn") : t("teacherQaOff")}
      error={error}
      disabled={busy || header === undefined}
      onChange={(enabled) => void run({ topicSlug, enabled })}
    />
  );
}

// Certificates (2026-12-02): whether finishing this course earns one. Per Topic,
// owner-only server-side (certificates.setCourseCertificates); absent reads as on.
// Off hides every claim prompt and refuses the claim, but an earned Certificate
// keeps resolving. Distinct from the tenant's `certificates` feature flag.
function CertificatesSection({ topicSlug }: { topicSlug: string }) {
  const t = useTranslations("CourseSettings");
  const header = useQuery(api.content.reader.courseHeader, { topicSlug });
  const { run, busy, error } = useMutationRun(useMutation(api.certificates.setCourseCertificates), t("updateError"));
  const on = header?.certificates ?? true;

  return (
    <ToggleSetting
      heading={t("certificates")}
      icon="certificate"
      on={on}
      hint={on ? t("certificatesOn") : t("certificatesOff")}
      error={error}
      disabled={busy || header === undefined}
      onChange={(enabled) => void run({ topicSlug, enabled })}
    />
  );
}

// The Full course (guest-signup, 2026-12-01): the paid course this one introduces,
// offered at the foot of its first and last Lesson to Guests and to members who
// don't hold it yet. Owner-only server-side (catalogue.setFullCourse), and only
// the owner's own courses are offered. The card itself appears only while the
// chosen course is published and priced, which the help line says.
function FullCourseSection({ topicSlug }: { topicSlug: string }) {
  const t = useTranslations("CourseSettings");
  const data = useQuery(api.catalogue.fullCourseChoices, { topicSlug });
  const { run, busy, error } = useMutationRun(useMutation(api.catalogue.setFullCourse), t("updateError"));
  if (!data || data.choices.length === 0) return null;
  return (
    <div>
      <h4 className="text-[0.8125rem] font-bold text-ink">{t("fullCourse")}</h4>
      <p className="mt-1 text-[0.78rem] text-soft">{t("fullCourseBody")}</p>
      <select
        value={data.current ?? ""}
        disabled={busy}
        onChange={(e) => void run({ topicSlug, fullCourseSlug: e.target.value || null })}
        className="mt-3 w-full rounded-lg border border-line bg-card px-3 py-2 text-base focus:border-gold focus:outline-none md:text-sm"
      >
        <option value="">{t("fullCourseNone")}</option>
        {data.choices.map((c) => (
          <option key={c.slug} value={c.slug}>
            {c.title}
          </option>
        ))}
      </select>
      {error && <p className="mt-1.5 text-[0.72rem] text-danger">{error}</p>}
    </div>
  );
}

// The title and mission editor, for the source and for a translated Edition alike.
// `served` is what the reader shows now: undefined while it loads, and a null
// mission hides that field. The fields are seeded from it once, so a live query
// answering again never overwrites what somebody is typing. `save` gets both
// values trimmed and writes whichever changed.
function TitleMissionForm({
  heading,
  body,
  served,
  titleRequired = false,
  missionPlaceholder,
  save,
}: {
  heading: string;
  body: string;
  served: { title: string; mission: string | null } | undefined;
  titleRequired?: boolean;
  missionPlaceholder?: string;
  save: (next: { title: string; mission: string }) => Promise<void>;
}) {
  const t = useTranslations("CourseSettings");
  const [draft, setDraft] = useState(served && { title: served.title, mission: served.mission ?? "" });
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  useEffect(() => {
    if (!draft && served) setDraft({ title: served.title, mission: served.mission ?? "" });
  }, [draft, served]);

  const loading = !draft;
  const incomplete = loading || (titleRequired && !draft.title.trim());
  const type = (change: Partial<{ title: string; mission: string }>) => {
    setDraft((d) => d && { ...d, ...change });
    setSaved(false);
  };

  return (
    <div>
      <h4 className="text-[0.8125rem] font-bold text-ink">{heading}</h4>
      <p className="mt-1 text-[0.78rem] text-soft">{body}</p>
      <form
        className="mt-4 flex flex-col gap-4"
        onSubmit={async (e) => {
          e.preventDefault();
          if (incomplete || !served) return;
          setBusy(true);
          setSaved(false);
          try {
            await save({ title: draft.title.trim(), mission: draft.mission.trim() });
            setSaved(true);
          } finally {
            setBusy(false);
          }
        }}
      >
        <div className="flex flex-col gap-1.5">
          <label className="text-[0.6875rem] font-bold uppercase tracking-label text-accent2">{t("titleLabel")}</label>
          <input
            value={draft?.title ?? ""}
            disabled={loading}
            onChange={(e) => type({ title: e.target.value })}
            className="rounded-lg border border-line bg-card px-3 py-2 text-sm focus:border-gold focus:outline-none disabled:opacity-60"
          />
        </div>
        {served?.mission !== null && (
          <div className="flex flex-col gap-1.5">
            <label className="text-[0.6875rem] font-bold uppercase tracking-label text-accent2">{t("missionLabel")}</label>
            <textarea
              value={draft?.mission ?? ""}
              disabled={loading}
              onChange={(e) => type({ mission: e.target.value })}
              rows={14}
              spellCheck
              placeholder={missionPlaceholder}
              className="min-h-[16rem] resize-y rounded-lg border border-line bg-card px-3 py-2.5 font-mono text-[13px] leading-relaxed focus:border-gold focus:outline-none disabled:opacity-60 lg:min-h-[28rem]"
            />
          </div>
        )}
        <div className="flex items-center gap-3">
          <button
            type="submit"
            disabled={busy || incomplete}
            className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-accent/90 disabled:opacity-60"
          >
            {busy ? t("saving") : t("save")}
          </button>
          {saved && <span className="text-xs font-medium text-accent2">{t("saved")}</span>}
        </div>
      </form>
    </div>
  );
}

// Details for a translated Edition (edition-title-edit 02): edit its title &
// mission in place. Rendered as the Details section of Course settings when the
// target is a translated Edition, gated by the server-computed per-Edition
// `canEdit` (owner or that Edition's Editor, ADR 0020). Clearing a field reverts
// it to auto: the translated row is dropped, the reader falls back to the
// English text, and the next re-translate fills it again.
function EditionDetailsSection({
  topicSlug,
  edition: { lang, native, title: servedTitle, mission: servedMission },
}: {
  topicSlug: string;
  edition: { lang: string; native: string; title: string; mission: string | null };
}) {
  const t = useTranslations("CourseSettings");
  const edit = useMutation(api.translate.editEditionText);

  return (
    <TitleMissionForm
      heading={t("editionDetailsHeading", { native })}
      body={t("editionDetailsBody")}
      served={{ title: servedTitle, mission: servedMission }}
      save={async (next) => {
        if (next.title !== servedTitle) await edit({ topicSlug, lang, kind: "title", text: next.title });
        if (servedMission !== null && next.mission !== servedMission)
          await edit({ topicSlug, lang, kind: "mission", text: next.mission });
      }}
    />
  );
}

// Rename + mission. Prefills from `listTopics` (owner-scoped, so it's available
// from both entry points without threading the mission through props).
function DetailsSection({ topicSlug }: { topicSlug: string }) {
  const t = useTranslations("CourseSettings");
  const topics = useQuery(api.content.reader.listTopics);
  const renameTopic = useMutation(api.content.authoring.renameTopic);
  const editMission = useMutation(api.content.authoring.editMission);
  const topic = topics?.find((t) => t.slug === topicSlug) ?? null;

  return (
    <TitleMissionForm
      heading={t("detailsHeading")}
      body={t("detailsBody")}
      served={topic ? { title: topic.title, mission: topic.mission ?? "" } : undefined}
      titleRequired
      missionPlaceholder={t("missionPlaceholder")}
      save={async (next) => {
        if (!topic) return;
        if (next.title !== topic.title) await renameTopic({ topicSlug, title: next.title });
        if (next.mission !== (topic.mission ?? "")) await editMission({ topicSlug, mission: next.mission });
      }}
    />
  );
}

// Manage the course's lessons — currently just deletion, behind a confirm. Lets
// the owner drop a bad lesson (e.g. one a runaway fire-and-pray run produced); the
// server cascade removes its body, learning record, and learner capture, and
// deleting the last lesson moves the Frontier back so authoring can resume there.
function LessonsSection({ topicSlug }: { topicSlug: string }) {
  const t = useTranslations("CourseSettings");
  const lessons = useQuery(api.content.reader.listLessons, { topicSlug });
  // Was a `finally` with no `catch`: a refused delete closed the confirm as if
  // the lesson had gone. The confirm now stays up and says why.
  const del = useMutationRun(useMutation(api.content.authoring.deleteLesson), t("updateError"));
  const [pending, setPending] = useState<{ key: string; title: string } | null>(null);
  const pendingName = pending ? lessonHeadTitle(pending.title) : "";

  return (
    <div>
      <h4 className="text-[0.8125rem] font-bold text-ink">{t("lessonsHeading")}</h4>
      <p className="mt-1 text-[0.78rem] text-soft">{t("lessonsBody")}</p>

      {lessons === undefined ? (
        <p className="mt-4 text-[0.78rem] text-soft">{t("loading")}</p>
      ) : lessons.length === 0 ? (
        <p className="mt-4 text-[0.78rem] text-soft">{t("noLessons")}</p>
      ) : (
        <ul className="mt-4 flex flex-col divide-y divide-line overflow-hidden rounded-xl border border-line">
          {lessons.map((l) => (
            <li key={l.key} className="flex items-center justify-between gap-3 px-3 py-2.5">
              <span className="min-w-0 truncate text-sm text-ink">
                <span className="tabular-nums text-soft">{l.seq}.</span> {lessonHeadTitle(l.title)}
              </span>
              <IconButton
                icon="trash"
                variant="ghost"
                label={t("deleteLessonLabel", { title: l.title })}
                title={t("deleteLessonTitle")}
                onClick={() => setPending({ key: l.key, title: l.title })}
              />
            </li>
          ))}
        </ul>
      )}

      {pending && (
        <ConfirmDialog
          title={t("deleteConfirmTitle")}
          body={t("deleteConfirmBody", { title: pendingName })}
          confirmLabel={del.busy ? t("deleting") : t("deleteLessonTitle")}
          confirmDisabled={del.busy}
          extra={del.error ? <p className="text-xs text-danger">{del.error}</p> : undefined}
          onConfirm={() => {
            void del.run({ topicSlug, key: pending.key }).then((r) => {
              if (r !== undefined) setPending(null);
            });
          }}
          onClose={() => {
            del.reset();
            setPending(null);
          }}
        />
      )}
    </div>
  );
}

// Course lifecycle (ADR 0015). "Mark complete" ends authoring behind a confirm
// (it stops the Routine); "Reopen" returns a completed course to active.
function CompletionSection({ topicSlug, status }: { topicSlug: string; status: "seeded" | "active" | "completed" }) {
  const t = useTranslations("CourseSettings");
  // Ending was a `finally` with no `catch` too: a refused "mark complete" closed
  // the confirm as if the course had ended. The confirm now stays up and says why.
  const end = useMutationRun(useMutation(api.content.authoring.endCourse), t("updateError"));
  const [confirming, setConfirming] = useState(false);
  // Reopening was a `finally` with no `catch`. Ticket 32.
  const reopen = useMutationRun(useMutation(api.content.authoring.reopenCourse), t("updateError"));

  if (status === "completed") {
    return (
      <div>
        <h4 className="text-[0.8125rem] font-bold text-ink">{t("completionHeading")}</h4>
        <p className="mt-1 text-[0.78rem] text-soft">{t("completionDoneBody")}</p>
        <button
          type="button"
          disabled={reopen.busy}
          onClick={() => void reopen.run({ topicSlug })}
          className="mt-4 inline-flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-sm text-soft transition-colors hover:border-transparent hover:bg-hi hover:text-accent disabled:opacity-60"
        >
          <Icon name="refresh" className="h-4 w-4" /> {reopen.busy ? t("reopening") : t("reopen")}
        </button>
        {reopen.error && <p className="mt-2 text-xs text-danger">{reopen.error}</p>}
      </div>
    );
  }

  return (
    <div>
      <h4 className="text-[0.8125rem] font-bold text-ink">{t("completionHeading")}</h4>
      <p className="mt-1 text-[0.78rem] text-soft">{t("completionActiveBody")}</p>
      <div className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-danger/30 bg-danger/5 px-4 py-3">
        <span className="text-sm text-ink">{t("markCompleteRow")}</span>
        <button
          type="button"
          onClick={() => setConfirming(true)}
          className="inline-flex shrink-0 items-center gap-2 rounded-lg border border-danger/40 px-3 py-2 text-sm font-medium text-danger transition-colors hover:bg-danger/10"
        >
          <Icon name="check" className="h-4 w-4" /> {t("markComplete")}
        </button>
      </div>
      {confirming && (
        <ConfirmDialog
          title={t("markCompleteConfirmTitle")}
          body={t("markCompleteConfirmBody")}
          confirmLabel={end.busy ? t("ending") : t("markComplete")}
          confirmDisabled={end.busy}
          extra={end.error ? <p className="text-xs text-danger">{end.error}</p> : undefined}
          onConfirm={() => {
            void end.run({ topicSlug }).then((r) => {
              if (r !== undefined) setConfirming(false);
            });
          }}
          onClose={() => {
            end.reset();
            setConfirming(false);
          }}
        />
      )}
    </div>
  );
}

// Delete this course (authoring/03, decided 2026-09-21). The last thing in
// Course settings, because it is the one control here that cannot be undone.
//
// Two states, both driven by the server's own guard (`courseDeleteHolders`, the
// same counts `deleteTopic` re-derives before it deletes anything): the button is
// live only for a course nobody else holds, and otherwise it is disabled with the
// holders named, so "why can't I delete this" is answered on the page rather than
// in an error. The server refusal is the real boundary; this only saves a trip.
function DeleteSection({ topicSlug }: { topicSlug: string }) {
  const t = useTranslations("CourseSettings");
  const router = useRouter();
  const holders = useQuery(api.content.authoring.courseDeleteHolders, { topicSlug });
  const title = useQuery(api.content.reader.courseHeader, { topicSlug })?.title ?? "";
  const del = useMutationRun(useMutation(api.content.authoring.deleteTopic), t("updateError"));
  const [confirming, setConfirming] = useState(false);
  // Type-to-confirm. Every other confirm in this file guards something reversible
  // (a lesson can be re-authored, a completed course reopened); this one ends a
  // course and its whole history, so it asks for the name rather than a click.
  const [typed, setTyped] = useState("");

  // The holders that are actually non-zero, as the label the owner must act on.
  const blocking = Object.entries(holders ?? {}).filter(([, n]) => n > 0);

  return (
    <div>
      <h4 className="text-[0.8125rem] font-bold text-ink">{t("deleteHeading")}</h4>
      <p className="mt-1 text-[0.78rem] text-soft">{t("deleteBody")}</p>
      <div className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-danger/30 bg-danger/5 px-4 py-3">
        <span className="text-sm text-ink">{t("deleteRow")}</span>
        <button
          type="button"
          disabled={holders === undefined || blocking.length > 0}
          onClick={() => setConfirming(true)}
          className="inline-flex shrink-0 items-center gap-2 rounded-lg border border-danger/40 px-3 py-2 text-sm font-medium text-danger transition-colors hover:bg-danger/10 disabled:opacity-50"
        >
          <Icon name="trash" className="h-4 w-4" /> {t("deleteCourse")}
        </button>
      </div>
      {blocking.length > 0 && (
        <p className="mt-2 text-xs text-soft">
          {t("deleteBlocked")}{" "}
          {blocking.map(([k, n]) => t(`deleteHolder_${k}` as "deleteHolder_buyers", { count: n })).join(", ")}
        </p>
      )}
      {del.error && <p className="mt-2 text-xs text-danger">{del.error}</p>}
      {confirming && (
        <ConfirmDialog
          title={t("deleteConfirmCourseTitle")}
          body={t("deleteConfirmCourseBody", { title })}
          confirmLabel={del.busy ? t("deleting") : t("deleteCourse")}
          confirmDisabled={del.busy || typed.trim() !== title.trim()}
          extra={
            <>
              <label className="block text-xs text-soft">{t("deleteTypeToConfirm", { title })}</label>
              <input
                autoFocus
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                className="mt-1 w-full rounded-lg border border-line bg-card px-3 py-2 text-sm focus:border-danger focus:outline-none"
              />
              {del.error && <p className="mt-2 text-xs text-danger">{del.error}</p>}
            </>
          }
          onConfirm={() => {
            void del.run({ topicSlug }).then((r) => {
              // The course is gone, and so is every query this page is built on,
              // so leave before the subscriptions resolve to nothing.
              if (r !== undefined) router.replace("/");
            });
          }}
          onClose={() => {
            del.reset();
            setTyped("");
            setConfirming(false);
          }}
        />
      )}
    </div>
  );
}
