"use client";

import { type AbstractIntlMessages, NextIntlClientProvider, useLocale, useMessages } from "next-intl";
import { type ReactNode, useMemo } from "react";

// A nested provider REPLACES its parent's messages, so merge them here on the
// client rather than sending the shared namespaces a second time.
export function MergeMessages({ messages, children }: { messages: Record<string, unknown>; children: ReactNode }) {
  const shared = useMessages();
  const locale = useLocale();
  const merged = useMemo(() => ({ ...shared, ...messages }) as AbstractIntlMessages, [shared, messages]);
  return (
    <NextIntlClientProvider locale={locale} messages={merged}>
      {children}
    </NextIntlClientProvider>
  );
}
