"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { copy } from "@/lib/copy";
import { CloseIcon } from "./icons";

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
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!open || !dialog) return;
    delete dialog.dataset.closing;
    if (!dialog.open) dialog.showModal();
    return () => {
      dialog.dataset.closing = "";
      // Closes after the closing animation, or at once when there is none.
      void Promise.allSettled(dialog.getAnimations().map((animation) => animation.finished)).then(() => {
        // Opening again in the meantime removes the mark.
        if ("closing" in dialog.dataset) dialog.close();
      });
    };
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        // The dialog itself is only hit when the backdrop is tapped.
        if (event.target === ref.current) onClose();
      }}
      className={`overflow-y-auto overscroll-contain bg-white text-ink backdrop:bg-black/45 ${
        drawer
          ? "drawer"
          : "mx-auto mt-auto mb-0 max-h-[85dvh] w-full max-w-[430px] rounded-t-[20px] open:animate-sheet"
      }`}
    >
      <div
        className={`flex flex-col gap-3 px-4 pb-[calc(1.5rem+var(--safe-bottom))] ${
          drawer ? "pt-[calc(0.5rem+var(--safe-top))]" : "pt-6"
        }`}
      >
        <div className="flex items-center justify-between">
          <h2 id={titleId} className="text-[22px] leading-7 font-bold">
            {title}
          </h2>
          {drawer && (
            <button
              type="button"
              aria-label={copy.close}
              onClick={onClose}
              className="-mr-2 flex size-11 items-center justify-center rounded-button text-muted"
            >
              <CloseIcon />
            </button>
          )}
        </div>
        {children}
      </div>
    </dialog>
  );
}
