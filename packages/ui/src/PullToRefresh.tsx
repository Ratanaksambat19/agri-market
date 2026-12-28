"use client";

import { useRef, useState, type ReactNode, type TouchEvent } from "react";
import { t } from "@agri/shared";
import { Spinner } from "./Spinner";

/** Letting go past this many px refreshes. */
const FAR = 64;

/** Pull down at the top of a screen to load it again. Put it around the content of a ScreenLayout. */
export function PullToRefresh({ onRefresh, children }: { onRefresh: () => Promise<unknown>; children: ReactNode }) {
  const start = useRef<{ x: number; y: number } | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  function onTouchStart(event: TouchEvent) {
    const atTop = (event.currentTarget.closest("main")?.scrollTop ?? 0) <= 0;
    const { clientX: x, clientY: y } = event.touches[0];
    start.current = atTop && event.touches.length === 1 && !refreshing ? { x, y } : null;
  }

  async function onTouchEnd(event: TouchEvent) {
    const from = start.current;
    start.current = null;
    if (!from) return;
    const { clientX, clientY } = event.changedTouches[0];
    const down = clientY - from.y;
    // Sideways is a swipe back.
    if (down < FAR || down < Math.abs(clientX - from.x) * 2) return;
    setRefreshing(true);
    try {
      await onRefresh();
    } catch {
      // The screen shows its own error.
    } finally {
      setRefreshing(false);
    }
  }

  return (
    <div onTouchStart={onTouchStart} onTouchEnd={onTouchEnd} onTouchCancel={() => (start.current = null)}>
      <div role="status" className="flex justify-center text-primary">
        {refreshing && (
          <span className="pb-3">
            <Spinner />
            <span className="sr-only">{t("common.loading")}</span>
          </span>
        )}
      </div>
      {children}
    </div>
  );
}
