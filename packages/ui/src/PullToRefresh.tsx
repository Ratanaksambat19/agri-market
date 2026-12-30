"use client";

import { useEffect, useEffectEvent, useRef, useState, type ReactNode } from "react";
import { t } from "@agri/shared";
import { Spinner } from "./Spinner";

/** Letting go past this many px refreshes. */
const FAR = 64;
/** Smaller moves are taps, or too short to know the direction. */
const SLOP = 8;
/** The content never comes further down than this. It gets heavier on the way. */
const LIMIT = 110;
/** The room for the spinner while it loads. The same as h-11 below. */
const ROOM = 44;
/** After a quick scroll up the next one often starts at the top. It only counts after this rest, in ms. */
const REST = 400;
const SHORTEST = 500;
/** A refresh without a connection can wait for hours. Then the person can pull again. Longer than the API's own limit of 30 s. */
const LONGEST = 35_000;

/** Fields use a drag for the cursor, and sheets lie on top of the screen. */
const NOT_HERE = "dialog, input, select, textarea";

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

interface Pull {
  x: number;
  y: number;
  /** Where the finger was when the content began to move. Null before that. */
  from: number | null;
  far: boolean;
}

/** Pull down at the top of a screen to load it again. Put it around the content of a ScreenLayout. */
export function PullToRefresh({ onRefresh, children }: { onRefresh: () => Promise<unknown>; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const busy = useRef(false);
  const [refreshing, setRefreshing] = useState(false);
  const load = useEffectEvent(async () => onRefresh());

  useEffect(() => {
    const content = ref.current;
    const area = content?.closest("main");
    if (!content || !area) return;
    let pull: Pull | null = null;
    let scrolled = -Infinity;

    /** Moves the content down. `part` of the way to FAR shows on the ring above it. */
    function move(down: number, part: number, slide: boolean) {
      if (!content) return;
      content.style.transition = slide ? "transform 200ms ease-out" : "";
      content.style.transform = down > 0 ? `translateY(${down}px)` : "";
      content.style.setProperty("--pulled", String(part));
    }

    function stop() {
      if (pull?.from != null) move(0, 0, true);
      pull = null;
    }

    async function refresh() {
      if (!area) return;
      busy.current = true;
      setRefreshing(true);
      move(ROOM, 0, true);
      // The screen shows its own error.
      const loaded = load().catch(() => {});
      await Promise.all([wait(SHORTEST), Promise.race([loaded, wait(LONGEST)])]);
      busy.current = false;
      setRefreshing(false);
      // Someone who scrolled on in the meantime keeps the same lines in the same place.
      const passed = Math.min(Math.max(area.scrollTop, 0), ROOM);
      if (passed > 0) {
        move(ROOM - passed, 0, false);
        area.scrollTop -= passed;
        area.getBoundingClientRect(); // Draws this step, so only the rest slides.
      }
      move(0, 0, true);
    }

    function onScroll(event: Event) {
      scrolled = event.timeStamp;
    }

    function onStart(event: TouchEvent) {
      if (pull) return stop(); // A second finger.
      if (busy.current || event.touches.length > 1 || area!.scrollTop > 0 || event.timeStamp - scrolled < REST) return;
      if ((event.target as Element).closest(NOT_HERE)) return;
      const { clientX: x, clientY: y } = event.touches[0];
      pull = { x, y, from: null, far: false };
    }

    function onMove(event: TouchEvent) {
      if (!pull) return;
      const { clientX, clientY } = event.touches[0];
      const down = clientY - pull.y;
      const aside = Math.abs(clientX - pull.x);
      // The browser already scrolls, and cannot be stopped any more.
      if (!event.cancelable) return stop();
      if (pull.from === null) {
        if (Math.max(Math.abs(down), aside) < SLOP) {
          // iPhones only ask at the first small move whether they may bounce the page.
          if (down > 0) event.preventDefault();
          return;
        }
        if (down < aside * 2) return stop(); // Up, or a swipe back.
        pull.from = clientY;
      } else if (down <= 0 || aside > down) return stop();
      event.preventDefault();
      pull.far = down >= FAR;
      move(LIMIT * (1 - Math.exp((pull.from - clientY) / LIMIT)), Math.min(down / FAR, 1), false);
    }

    function onEnd() {
      if (!pull?.far) return stop();
      pull = null;
      void refresh();
    }

    area.addEventListener("scroll", onScroll, { passive: true });
    area.addEventListener("touchstart", onStart, { passive: true });
    // Not passive, and always there: phones ignore preventDefault in one that is added during the touch.
    area.addEventListener("touchmove", onMove, { passive: false });
    area.addEventListener("touchend", onEnd);
    area.addEventListener("touchcancel", stop);
    return () => {
      stop();
      area.removeEventListener("scroll", onScroll);
      area.removeEventListener("touchstart", onStart);
      area.removeEventListener("touchmove", onMove);
      area.removeEventListener("touchend", onEnd);
      area.removeEventListener("touchcancel", stop);
    };
  }, []);

  return (
    <div ref={ref} className="relative">
      <div role="status" className="absolute inset-x-0 bottom-full flex h-11 items-center justify-center text-primary">
        {refreshing ? (
          <>
            <Spinner />
            <span className="sr-only">{t("common.loading")}</span>
          </>
        ) : (
          // Fades in and turns with the finger. It is complete when letting go refreshes.
          <span
            aria-hidden="true"
            className="size-5 rotate-[calc(var(--pulled,0)*270deg)] rounded-full border-2 border-current border-r-transparent opacity-(--pulled,0)"
          />
        )}
      </div>
      {children}
    </div>
  );
}
