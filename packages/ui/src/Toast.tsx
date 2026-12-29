"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { create } from "zustand";

const useToastStore = create<{ text: string | null; id: number }>(() => ({ text: null, id: 0 }));

export const showToast = (text: string) =>
  useToastStore.setState((state) => ({ text, id: state.id + 1 }));

/**
 * Keeps the box in the open sheet that is on top, or else at the end of the page. While a sheet is open, the
 * browser hides everything outside of it from taps and from screen readers, and draws it below.
 */
function followSheets(box: HTMLElement) {
  /** Open sheets, the one on top last. Their order in the page says nothing about that. */
  let sheets: Element[] = [];

  function place() {
    const open = [...document.querySelectorAll("dialog[open]:not([data-closing])")];
    sheets = [...sheets.filter((sheet) => open.includes(sheet)), ...open.filter((sheet) => !sheets.includes(sheet))];
    const top = sheets.at(-1);
    const parent = top ?? document.body;
    if (box.parentElement !== parent) {
      parent.append(box);
      // Above everything, and not moved or cut by a sheet that slides. Phones from before 2024 may not know it:
      // there the box is still in front, but slides with the sheet.
      box.showPopover?.();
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
    box.remove();
  };
}

/** The app draws it once. */
export function Toast() {
  const { text, id } = useToastStore();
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
      "pointer-events-none fixed inset-x-0 top-[calc(4.5rem+var(--safe-top))] bottom-auto z-10 mx-auto my-0 w-full max-w-[430px] border-0 bg-transparent p-0 px-4";
    const stop = followSheets(made);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- The server has no document to make it with.
    setBox(made);
    return stop;
  }, []);

  if (!box) return null;
  return createPortal(
    text && <p className="rounded-button bg-ink px-4 py-3 text-center text-[15px] font-medium text-white shadow-lg">{text}</p>,
    box,
  );
}
