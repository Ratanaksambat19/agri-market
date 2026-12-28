import { useSyncExternalStore } from "react";

/** The browser's own bars also change the height, but by less than this many px. */
const SMALLEST = 150;

function subscribe(onChange: () => void) {
  const viewport = window.visualViewport;
  viewport?.addEventListener("resize", onChange);
  viewport?.addEventListener("scroll", onChange);
  return () => {
    viewport?.removeEventListener("resize", onChange);
    viewport?.removeEventListener("scroll", onChange);
  };
}

/** How much of the page is covered at the bottom, in px. */
function covered(): number {
  const viewport = window.visualViewport;
  return viewport ? Math.max(0, Math.round(window.innerHeight - viewport.height - viewport.offsetTop)) : 0;
}

/** The phone's keyboard on the screen. */
export function useKeyboard(): { open: boolean; height: number } {
  const height = useSyncExternalStore(subscribe, covered, () => 0);
  const open = height > SMALLEST;
  return { open, height: open ? height : 0 };
}
