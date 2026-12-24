import { useRouter } from "next/navigation";
import { useCallback, useRef, type TouchEvent } from "react";
import { isTelegram } from "@/lib/telegram";
import { GO_BACK } from "./ScreenTransition";

const DISTANCE = 60;
/** Browsers use swipes from the edge for their own back and forward. Telegram does not. */
const EDGE = 24;

/** The screen the buyer last went back from, and where that took them. */
let left: { from: string; to: string } | null = null;

/** Call this when going back, so a swipe can return to the current screen. */
export function rememberScreen(back: string): void {
  left = { from: back, to: window.location.pathname + window.location.search };
}

/**
 * Swipe right to go back, and left to return. `next` is where a swipe to the left goes
 * when there is no screen to return to.
 */
export function useSwipe(back: string | undefined, next: string | undefined) {
  const router = useRouter();
  const start = useRef<{ x: number; y: number } | null>(null);

  const goBack = useCallback(() => {
    if (!back) return;
    rememberScreen(back);
    router.push(back, GO_BACK);
  }, [back, router]);

  const stop = () => {
    start.current = null;
  };

  const swipe = {
    onTouchStart: (event: TouchEvent) => {
      stop();
      const { clientX: x, clientY: y } = event.touches[0];
      const atEdge = !isTelegram() && (x < EDGE || x > window.innerWidth - EDGE);
      // Sheets lie on top of the screen, and a drag in a text field moves the cursor.
      const ignored = (event.target as Element).closest("dialog, input");
      if (event.touches.length === 1 && !atEdge && !ignored) start.current = { x, y };
    },
    onTouchMove: (event: TouchEvent) => {
      if (!start.current) return;
      const dx = event.touches[0].clientX - start.current.x;
      const dy = Math.abs(event.touches[0].clientY - start.current.y);
      if (event.touches.length > 1 || (dy > 10 && dy > Math.abs(dx) / 2)) return stop(); // Scrolling.
      if (Math.abs(dx) < DISTANCE) return;
      stop();
      if (dx > 0) return goBack();
      const here = window.location.pathname + window.location.search;
      const target = left?.from === here ? left.to : next;
      if (target) router.push(target);
    },
    onTouchEnd: stop,
    onTouchCancel: stop,
  };

  return { swipe, goBack };
}
