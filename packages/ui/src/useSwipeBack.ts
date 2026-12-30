import { useRouter } from "next/navigation";
import { useLayoutEffect, useRef, type TouchEvent } from "react";
import { NO_SLIDE } from "./ScreenTransition";

/** Moves smaller than this are taps or the start of a scroll. */
const SLOP = 16;
/** Letting go past this part of the width goes back. */
const FAR = 0.4;
/** So does a quick flick, in px per ms, of at least FLICK_DISTANCE px. */
const FLICK_SPEED = 0.6;
const FLICK_DISTANCE = 80;
/** How close to the left side of the screen counts as the edge. */
const EDGE = 24;

/** The last screen drawn for each path. Next.js keeps recent ones in the page, but hidden. */
const screens = new Map<string, HTMLElement>();

interface Drag {
  startX: number;
  startY: number;
  /** Where the finger was when the screen began to move. Null before that. */
  fromX: number | null;
  x: number;
  time: number;
  speed: number;
}

/** A still picture of the screen below. Empty when that screen is no longer in the page. */
function drawBelow(path: string): HTMLElement {
  const below = document.createElement("div");
  below.className = "fixed inset-0 bg-page";
  below.inert = true;
  const screen = screens.get(path);
  if (screen?.isConnected) {
    const copy = screen.cloneNode(true) as HTMLElement;
    copy.style.removeProperty("display");
    // A copied radio button would join the real group and clear its choice.
    copy.querySelectorAll("input").forEach((input) => input.removeAttribute("name"));
    below.append(copy);
  }
  document.body.append(below);
  const main = below.querySelector("main");
  if (main) main.scrollTop = Number(main.dataset.scroll ?? 0);
  return below;
}

/**
 * The screen follows the finger to the right, and goes back when it is let go far enough.
 * `ignoreEdge` leaves swipes from the edge to the browser, which uses them for its own back.
 * Turn it off where there is no such swipe, as in Telegram.
 * `onBack` is asked when the finger lets go. After false the screen returns to its place.
 */
export function useSwipeBack(back: string | undefined, ignoreEdge = true, onBack?: () => boolean) {
  const router = useRouter();
  const ref = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  const below = useRef<HTMLElement | null>(null);

  useLayoutEffect(() => {
    const screen = ref.current;
    if (!screen) return;
    screens.set(window.location.pathname, screen);
    // Runs when the next screen has replaced this one.
    return () => reset(screen);
  }, []);

  function reset(screen: HTMLElement) {
    screen.getAnimations().forEach((animation) => animation.cancel());
    screen.style.transform = screen.style.zIndex = screen.style.position = screen.style.boxShadow = "";
    below.current?.remove();
    below.current = null;
    drag.current = null;
  }

  function place(x: number) {
    if (!ref.current || !below.current) return;
    ref.current.style.transform = `translateX(${x}px)`;
    // The screen below moves a quarter as far, like the slide after a tap.
    below.current.style.transform = `translateX(${(x / window.innerWidth - 1) * 25}%)`;
  }

  function onTouchStart(event: TouchEvent) {
    // One finger at a time, and none while a screen is still settling.
    if (!back || below.current || event.touches.length > 1) return;
    const { clientX: x, clientY: y } = event.touches[0];
    // Sheets lie on top of the screen, and a drag in a text field moves the cursor.
    if ((event.target as Element).closest("dialog, input, textarea") || (x < EDGE && ignoreEdge)) return;
    drag.current = { startX: x, startY: y, fromX: null, x, time: event.timeStamp, speed: 0 };
  }

  function onTouchMove(event: TouchEvent) {
    const current = drag.current;
    const screen = ref.current;
    if (!current || !screen || !back) return;
    const { clientX: x, clientY: y } = event.touches[0];
    if (current.fromX === null) {
      const dx = x - current.startX;
      const dy = Math.abs(y - current.startY);
      if (Math.max(Math.abs(dx), dy) < SLOP) return;
      if (dx < dy * 2) {
        drag.current = null; // Scrolling, or to the left.
        return;
      }
      current.fromX = x;
      below.current = drawBelow(back);
      screen.style.position = "relative";
      screen.style.zIndex = "1";
      screen.style.boxShadow = "0 0 24px rgb(0 0 0 / 0.2)";
    }
    const elapsed = event.timeStamp - current.time;
    if (elapsed > 0) current.speed = (x - current.x) / elapsed;
    current.x = x;
    current.time = event.timeStamp;
    place(Math.max(0, x - current.fromX));
  }

  async function letGo(event: TouchEvent) {
    const current = drag.current;
    const screen = ref.current;
    drag.current = null;
    if (!current || current.fromX === null || !screen || !below.current || !back) return;
    const distance = Math.max(0, current.x - current.fromX);
    // A finger that rested before lifting is not a flick.
    const flick = current.speed > FLICK_SPEED && distance > FLICK_DISTANCE && event.timeStamp - current.time < 100;
    const isFar = event.type === "touchend" && (flick || distance > window.innerWidth * FAR);
    const goes = isFar && onBack?.() !== false;

    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const options = { duration: calm ? 0 : 220, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" };
    const from = [screen.style.transform, below.current.style.transform];
    place(goes ? window.innerWidth : 0);
    below.current.animate({ transform: [from[1], below.current.style.transform] }, options);
    try {
      await screen.animate({ transform: [from[0], screen.style.transform] }, options).finished;
    } catch {
      return; // Another screen opened in the meantime, which already cleaned up.
    }
    // The picture below stays until the real screen is there. See the effect above.
    if (goes) router.push(back, NO_SLIDE);
    else reset(screen);
  }

  return { ref, onTouchStart, onTouchMove, onTouchEnd: letGo, onTouchCancel: letGo };
}
