"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { clearCarry, readCarry } from "./guestCarry";

// The signed-in end of the Guest sign-up (guest-signup, 2026-12-01): the lessons
// a Guest finished on this device, written into the account they just made, and a
// one-line confirmation that they came along. Runs in the authed lesson pane, so
// it fires on the first lesson the new member lands on (the one they signed up
// from). A note for another course is left alone for that course to pick up.
export function GuestCarryLanding({
  topicSlug,
  lessonKeys,
  save,
}: {
  topicSlug: string;
  lessonKeys: string[];
  save: (lessonKey: string) => void;
}) {
  const t = useTranslations("Invite");
  const [count, setCount] = useState<number | null>(null);
  const ran = useRef(false);
  useEffect(() => {
    if (ran.current) return;
    ran.current = true;
    const carry = readCarry();
    if (!carry || carry.slug !== topicSlug) return;
    clearCarry();
    const keys = carry.done.filter((k) => lessonKeys.includes(k));
    for (const k of keys) save(k);
    setCount(keys.length);
    // Once per mount, on purpose: the note is consumed the first time.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (count === null) return;
    const id = setTimeout(() => setCount(null), 6000);
    return () => clearTimeout(id);
  }, [count]);
  if (count === null) return null;
  return (
    <div
      role="status"
      className="fixed inset-x-3 top-[max(0.75rem,env(safe-area-inset-top))] z-50 flex items-center gap-2.5 rounded-2xl bg-ink px-4 py-3 text-sm text-paper shadow-lg md:inset-x-auto md:end-4 md:w-96"
    >
      <svg aria-hidden className="shrink-0 text-gold" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
        <polyline points="20 6 9 17 4 12" />
      </svg>
      <span>{count > 0 ? t("carried", { count }) : t("saved")}</span>
    </div>
  );
}
