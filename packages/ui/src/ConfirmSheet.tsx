import type { ReactNode } from "react";
import { Button } from "./Button";
import { Sheet } from "./Sheet";

interface Props {
  open: boolean;
  title: string;
  onClose: () => void;
  /** The button that does it: an ActionButton from the screen. */
  confirm: ReactNode;
  cancelLabel: string;
  children: ReactNode;
}

/** Asks before something that cannot be undone. */
export function ConfirmSheet({ open, title, onClose, confirm, cancelLabel, children }: Props) {
  return (
    <Sheet open={open} title={title} onClose={onClose}>
      {children}
      <div className="mt-1 flex flex-col gap-2.5">
        {confirm}
        <Button variant="secondary" onClick={onClose}>{cancelLabel}</Button>
      </div>
    </Sheet>
  );
}
