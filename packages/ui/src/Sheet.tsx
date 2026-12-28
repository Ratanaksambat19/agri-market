"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { t } from "@agri/shared";
import { CloseIcon } from "./icons";

/** Longer than any closing animation. Then the sheet closes anyway, because while open it blocks the whole app. */
const CLOSE_LIMIT = 1000;

/** A Spinner or a Skeleton never ends, so nothing may wait for one. */
const ends = (animation: Animation) => animation.effect?.getComputedTiming().endTime !== Infinity;

interface Props {
  open: boolean;
  title: string;
  onClose: () => void;
  /** Slides in from the right at full height, instead of up from the bottom. */
  drawer?: boolean;
  children: ReactNode;
}

/** A bottom sheet or side drawer on the native dialog element, which handles focus and Escape. */
export function Sheet({ open, title, onClose, drawer = false, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const limit = useRef<ReturnType<typeof setTimeout>>(undefined);
  const titleId = useId();
  // While it slides away, keep showing what was there, even if the reason for asking is gone.
  const [last, setLast] = useState({ title, children });
  if (open && (last.title !== title || last.children !== children)) setLast({ title, children });
  const shown = open ? { title, children } : last;

  useEffect(() => {
    const dialog = ref.current;
    if (!open || !dialog) return;
    clearTimeout(limit.current);
    delete dialog.dataset.closing;
    if (!dialog.open) dialog.showModal();
    return () => {
      dialog.dataset.closing = "";
      const close = () => {
        // Opening again in the meantime removes the mark.
        if (!("closing" in dialog.dataset)) return;
        clearTimeout(limit.current);
        dialog.close();
      };
      // Closes after the closing animation, or at once when there is none.
      const running = dialog.getAnimations({ subtree: true }).filter(ends);
      void Promise.allSettled(running.map((animation) => animation.finished)).then(close);
      // A paused animation never finishes.
      limit.current = setTimeout(close, CLOSE_LIMIT);
    };
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        if (open) onClose();
      }}
      onClick={(event) => {
        // The dialog itself is only hit when the backdrop is tapped.
        if (open && event.target === ref.current) onClose();
      }}
      className={`text-ink backdrop:bg-black/45 data-closing:pointer-events-none ${
        drawer
          ? "drawer"
          : "sheet mx-auto mt-auto mb-0 max-h-[85dvh] w-full max-w-[430px] overflow-y-auto overscroll-contain rounded-t-[20px] bg-white"
      }`}
    >
      <div
        className={`flex flex-col gap-3 px-4 pb-[calc(1.5rem+var(--safe-bottom))] ${
          drawer
            ? "ml-auto h-full w-[min(80%,320px)] overflow-y-auto overscroll-contain bg-white pt-[calc(0.5rem+var(--safe-top))]"
            : "pt-6"
        }`}
      >
        <div className="flex items-center justify-between">
          <h2 id={titleId} className="text-[22px] leading-7 font-bold">
            {shown.title}
          </h2>
          {drawer && (
            <button
              type="button"
              aria-label={t("common.close")}
              onClick={onClose}
              className="-mr-2 flex size-11 items-center justify-center rounded-button text-muted"
            >
              <CloseIcon />
            </button>
          )}
        </div>
        {shown.children}
      </div>
    </dialog>
  );
}
