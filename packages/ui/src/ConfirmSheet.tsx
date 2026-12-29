"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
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
  const buttons = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);

  // The button belongs to the screen, so its own mark for screen readers tells that it is loading.
  useEffect(() => {
    const box = buttons.current;
    if (!box) return;
    const look = () => setBusy(box.querySelector("[aria-busy=true]") !== null);
    const observer = new MutationObserver(look);
    observer.observe(box, { subtree: true, childList: true, attributes: true, attributeFilter: ["aria-busy"] });
    look();
    return () => observer.disconnect();
  }, []);

  return (
    <SheetFrame
      open={open}
      title={title}
      onClose={onClose}
      locked={busy}
      footer={
        <div ref={buttons} className="flex flex-col gap-2.5">
          {confirm}
          <Button variant="secondary" disabled={busy} onClick={onClose}>{cancelLabel}</Button>
        </div>
      }
    >
      {children}
    </SheetFrame>
  );
}
