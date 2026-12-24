"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import { startDemo } from "@/features/demo/reset";
import { startLocale, useLocale } from "@/lib/i18n";
import { startTelegram } from "@/lib/telegram";
import { Providers } from "./Providers";
import { ScreenSkeleton } from "./Screen";

// Nothing below reads window, storage or Telegram until the page has mounted,
// so the server and the first client render always match.
let started = false;

function start(onChange: () => void) {
  if (!started) {
    startTelegram();
    startLocale();
    startDemo();
    started = true;
    onChange();
  }
  return () => {};
}

export function AppGate({ children }: { children: ReactNode }) {
  const ready = useSyncExternalStore(start, () => started, () => false);
  const locale = useLocale((state) => state.locale);
  // The key draws every screen again, with fresh data, when the language changes.
  return ready ? <Providers key={locale}>{children}</Providers> : <ScreenSkeleton />;
}
