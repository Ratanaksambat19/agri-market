"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";

interface Props {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}

/** A bottom sheet on the native dialog element, which handles focus and Escape. */
export function Sheet({ open, title, onClose, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!open || !dialog) return;
    dialog.showModal();
    return () => dialog.close();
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
      className="mx-auto mt-auto mb-0 max-h-[85dvh] w-full max-w-[430px] overflow-y-auto rounded-t-[20px] bg-white text-ink backdrop:bg-black/45 open:animate-sheet"
    >
      <div className="flex flex-col gap-3 px-4 pt-6 pb-[calc(1.5rem+var(--safe-bottom))]">
        <h2 id={titleId} className="text-[22px] leading-7 font-bold">
          {title}
        </h2>
        {children}
      </div>
    </dialog>
  );
}
