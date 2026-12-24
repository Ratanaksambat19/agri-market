"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import { startTelegram } from "@/lib/telegram";
import { ScreenSkeleton } from "./Screen";

// Nothing below reads window, storage or Telegram until the page has mounted,
// so the server and the first client render always match.
let started = false;

function start(onChange: () => void) {
  if (!started) {
    startTelegram();
    started = true;
    onChange();
  }
  return () => {};
}

export function AppGate({ children }: { children: ReactNode }) {
  const ready = useSyncExternalStore(start, () => started, () => false);
  return ready ? children : <ScreenSkeleton />;
}
