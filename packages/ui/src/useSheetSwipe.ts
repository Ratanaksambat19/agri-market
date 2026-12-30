import { useEffect, useEffectEvent, type RefObject } from "react";

/** Moves smaller than this are taps. */
const SLOP = 8;
/** Letting go past this part of the height closes the sheet. */
const FAR = 0.3;
/** So does a quick flick, in px per ms, of at least FLICK_DISTANCE px. */
const FLICK_SPEED = 0.6;
const FLICK_DISTANCE = 40;
/** Someone who scrolls up in quick strokes does not mean to close the sheet with the last one. */
const AFTER_SCROLL = 300;

interface Drag {
  startX: number;
  startY: number;
  /** Where the finger was when the sheet began to move. Null before that. */
  fromY: number | null;
  /** How far the sheet still was from its place then. It can be caught while it opens. */
  offset: number;
  y: number;
  time: number;
  speed: number;
}

interface Options {
  enabled: boolean;
  /** Read at each touch. While it is true the sheet does not move. */
  isLocked: () => boolean;
  onAway: () => void;
}

/** Here a drag moves the cursor, or opens the phone's own list. */
const FIELDS = "input:not([type=radio], [type=checkbox]), textarea, select";

/** A sheet follows the finger down from its header, or from its content when that is at the top. */
export function useSheetSwipe(ref: RefObject<HTMLDialogElement | null>, { enabled, isLocked, onAway }: Options) {
  const locked = useEffectEvent(isLocked);
  const away = useEffectEvent(onAway);

  useEffect(() => {
    const dialog = ref.current;
    if (!enabled || !dialog) return;
    let drag: Drag | null = null;
    let scrolled = -Infinity;

    /** Not from a field, and not from content that can still scroll up. */
    function canStart(target: Element) {
      if (target.closest("dialog") !== dialog || locked()) return false;
      if (target.closest("header")) return true;
      if (target.closest(FIELDS) || performance.now() - scrolled < AFTER_SCROLL) return false;
      for (let box: Element | null = target; box && box !== dialog; box = box.parentElement) {
        if (box.scrollTop > 0) return false;
      }
      return true;
    }

    function slideBack() {
      const from = dialog!.style.transform;
      dialog!.style.transform = "";
      const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      dialog!.animate({ transform: [from, "none"] }, { duration: calm ? 0 : 220, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" });
    }

    function onStart(event: TouchEvent) {
      if (event.touches.length > 1) {
        // A second finger ends it, until all are lifted.
        if (drag && drag.fromY !== null) slideBack();
        drag = null;
        return;
      }
      if (!canStart(event.target as Element)) return;
      const { clientX, clientY } = event.touches[0];
      drag = { startX: clientX, startY: clientY, fromY: null, offset: 0, y: clientY, time: event.timeStamp, speed: 0 };
    }

    function onMove(event: TouchEvent) {
      if (!drag) return;
      const { clientX, clientY: y } = event.touches[0];
      if (drag.fromY === null) {
        const dx = Math.abs(clientX - drag.startX);
        const dy = y - drag.startY;
        const isDown = dy > dx;
        // From the first px, or the browser starts to scroll and the sheet gets no more moves.
        if (isDown && event.cancelable) event.preventDefault();
        if (Math.max(dx, Math.abs(dy)) < SLOP) return;
        if (!isDown || !event.cancelable) {
          drag = null; // Scrolling, or sideways.
          return;
        }
        // It may still be on its way up. From here on the finger moves it, and not the animation.
        drag.offset = new DOMMatrix(getComputedStyle(dialog!).transform).m42;
        dialog!.style.animation = "none";
        dialog!.getAnimations().forEach((animation) => animation.cancel());
        drag.fromY = y;
      }
      if (event.cancelable) event.preventDefault();
      const elapsed = event.timeStamp - drag.time;
      if (elapsed > 0) drag.speed = (y - drag.y) / elapsed;
      drag.y = y;
      drag.time = event.timeStamp;
      dialog!.style.transform = `translateY(${Math.max(0, drag.offset + y - drag.fromY)}px)`;
    }

    function onEnd(event: TouchEvent) {
      const last = drag;
      drag = null;
      if (!last || last.fromY === null) return;
      const distance = last.y - last.fromY;
      // A finger that rested before lifting is not a flick.
      const flick = last.speed > FLICK_SPEED && distance > FLICK_DISTANCE && event.timeStamp - last.time < 100;
      const goes = event.type === "touchend" && (flick || distance > dialog!.offsetHeight * FAR);
      if (!goes || locked()) return slideBack();
      away();
      // The closing animation goes on from here. A screen that keeps the sheet open gets it back in its place.
      setTimeout(() => {
        if (dialog!.open && !("closing" in dialog!.dataset)) slideBack();
      });
    }

    const onScroll = () => {
      scrolled = performance.now();
    };

    // Not React's touch events: those cannot stop the browser from scrolling.
    dialog.addEventListener("touchstart", onStart, { passive: true });
    dialog.addEventListener("touchmove", onMove, { passive: false });
    dialog.addEventListener("touchend", onEnd);
    dialog.addEventListener("touchcancel", onEnd);
    dialog.addEventListener("scroll", onScroll, { capture: true, passive: true });
    return () => {
      dialog.removeEventListener("touchstart", onStart);
      dialog.removeEventListener("touchmove", onMove);
      dialog.removeEventListener("touchend", onEnd);
      dialog.removeEventListener("touchcancel", onEnd);
      dialog.removeEventListener("scroll", onScroll, { capture: true });
    };
  }, [enabled, ref]);
}
