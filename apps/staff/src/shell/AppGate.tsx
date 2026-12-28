"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import { startSession, useSession } from "@/auth";
import { startLocale, useLocale } from "@/lib/i18n";
import { Providers } from "./Providers";
import { ScreenSkeleton } from "./ScreenSkeleton";

// Nothing below reads window or storage until the page has mounted,
// so the server and the first client render always match.
let started = false;

function start(onChange: () => void) {
  if (!started) {
    startLocale();
    void startSession();
    started = true;
    onChange();
  }
  return () => {};
}

export function AppGate({ children }: { children: ReactNode }) {
  const ready = useSyncExternalStore(start, () => started, () => false);
  const locale = useLocale((state) => state.locale);
  const visit = useSession((state) => state.visit);
  // The key draws every screen again, with fresh data, when the language or the person changes.
  // Next.js keeps earlier screens in the page but hidden, and those must go too.
  return ready ? <Providers key={`${locale} ${visit}`}>{children}</Providers> : <ScreenSkeleton />;
}
