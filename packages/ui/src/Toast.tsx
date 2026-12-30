"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { create } from "zustand";
import { AlertIcon, CheckIcon, CloseIcon } from "./icons";

/** The icon differs too, for people who do not see the difference between the colours. */
const tones = {
  /** It worked. */
  success: { box: "border-primary bg-ready-bg", color: "bg-primary", Icon: CheckIcon },
  /** Something is not as the person expects, such as a sale that someone else has opened. */
  warning: { box: "border-attention bg-waiting-bg", color: "bg-attention", Icon: AlertIcon },
  /** Something is gone or did not work. */
  error: { box: "border-danger bg-danger-bg", color: "bg-danger", Icon: CloseIcon },
};
type Tone = keyof typeof tones;

const useToastStore = create<{ text: string | null; tone: Tone; id: number }>(() => ({ text: null, tone: "success", id: 0 }));

export const showToast = (text: string, tone: Tone = "success") =>
  useToastStore.setState((state) => ({ text, tone, id: state.id + 1 }));

/**
 * Keeps the box in the open sheet that is on top, or else at the end of the page. While a sheet is open, the
 * browser hides everything outside of it from taps and from screen readers, and draws it below.
 * There it stands above the sheet, not on its buttons. A drawer fills the screen, so there it stays near the top.
 */
function followSheets(box: HTMLElement) {
  /** Open sheets, the one on top last. Their order in the page says nothing about that. */
  let sheets: HTMLElement[] = [];
  const size = new ResizeObserver(([{ target }]) => {
    box.style.setProperty("--bottom-bar", `min(${(target as HTMLElement).offsetHeight}px, 85dvh)`);
  });

  function place() {
    const open = [...document.querySelectorAll<HTMLElement>("dialog[open]:not([data-closing])")];
    sheets = [...sheets.filter((sheet) => open.includes(sheet)), ...open.filter((sheet) => !sheets.includes(sheet))];
    const top = sheets.at(-1);
    const parent = top ?? document.body;
    if (box.parentElement !== parent) {
      parent.append(box);
      // Above everything, and not moved or cut by a sheet that slides. Phones from before 2024 may not know it:
      // there the box is still in front, but slides with the sheet.
      box.showPopover?.();
      size.disconnect();
      // Without its own value, the box follows the screen. See ScreenLayout.
      box.style.removeProperty("--bottom-bar");
      if (top) size.observe(top);
    }
    observer.disconnect();
    observer.observe(document, {
      subtree: true,
      attributeFilter: ["open", "data-closing"],
      // A screen that goes away takes its sheet with it, and this box.
      childList: top !== undefined,
    });
  }

  const observer = new MutationObserver(place);
  place();
  return () => {
    observer.disconnect();
    size.disconnect();
    box.remove();
  };
}

/** The app draws it once. */
export function Toast() {
  const { text, tone, id } = useToastStore();
  const { box: look, color, Icon } = tones[tone];
  const [box, setBox] = useState<HTMLElement | null>(null);

  useEffect(() => {
    if (id === 0) return;
    const timer = setTimeout(() => useToastStore.setState({ text: null }), 4000);
    return () => clearTimeout(timer);
  }, [id]);

  // Not drawn by React, which would make a new box each time it moves. A screen reader only says what changes in an old one.
  useEffect(() => {
    const made = document.createElement("div");
    made.popover = "manual";
    made.role = "status";
    // The browser has its own look for a popover: a border, and a place in the middle.
    made.className =
      "pointer-events-none fixed inset-x-0 top-auto bottom-[calc(max(var(--bottom-bar,0px),var(--safe-bottom))+var(--visible-bottom,0px)+0.75rem)] z-10 mx-auto my-0 w-full max-w-[430px] overflow-visible border-0 bg-transparent p-0 px-4";
    const stop = followSheets(made);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- The server has no document to make it with.
    setBox(made);
    return stop;
  }, []);

  if (!box) return null;
  return createPortal(
    text && (
      // The key plays the animation again for the next message.
      <div key={id} className={`toast flex overflow-hidden rounded-button border shadow-lg ${look}`}>
        <span className={`flex w-12 shrink-0 items-center justify-center text-white ${color}`}>
          <Icon className="size-5" />
        </span>
        <p className="min-w-0 flex-1 px-3.5 py-3 text-[15px] font-medium break-words">{text}</p>
      </div>
    ),
    box,
  );
}
