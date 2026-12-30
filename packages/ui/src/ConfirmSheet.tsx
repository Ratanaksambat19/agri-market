"use client";

import { useCallback, useState, type ReactNode } from "react";
import { Button } from "./Button";
import { SheetFrame } from "./Sheet";

interface Props {
  open: boolean;
  title: string;
  onClose: () => void;
  /** The button that does it: an ActionButton from the screen. While it is loading, nothing closes the sheet. */
  confirm: ReactNode;
  cancelLabel: string;
  children: ReactNode;
}

/** Asks before something that cannot be undone. */
export function ConfirmSheet({ open, title, onClose, confirm, cancelLabel, children }: Props) {
  const [busy, setBusy] = useState(false);

  // The button belongs to the screen, so its own mark for screen readers tells that it is loading.
  const watch = useCallback((box: HTMLDivElement) => {
    const look = () => setBusy(box.querySelector("[aria-busy=true]") !== null);
    const observer = new MutationObserver(look);
    observer.observe(box, { subtree: true, childList: true, attributes: true, attributeFilter: ["aria-busy"] });
    look();
    return () => {
      observer.disconnect();
      setBusy(false);
    };
  }, []);

  return (
    <SheetFrame
      open={open}
      title={title}
      onClose={onClose}
      locked={busy}
      footer={
        <div ref={watch} className="flex flex-col gap-2.5">
          {confirm}
          <Button variant="secondary" disabled={busy} onClick={onClose}>{cancelLabel}</Button>
        </div>
      }
    >
      {children}
    </SheetFrame>
  );
}
