import { useEffect, useRef } from "react";
import { create } from "zustand";

// Written out here and wherever else the demo adds something, and never imported from one shared constant.
// The build replaces it with true or false in each file, and only then leaves the unused code out.
const DEMO = process.env.NEXT_PUBLIC_DEMO === "true";

export const useDemoPanel = create<{ open: boolean; setOpen: (open: boolean) => void }>((set) => ({
  open: false,
  setOpen: (open) => set({ open: DEMO && open }),
}));

/** Press and hold for 1 second to open the hidden demo panel. */
export function useLongPress() {
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const cancel = () => clearTimeout(timer.current);
  useEffect(() => cancel, []);
  if (!DEMO) return {};
  return {
    onPointerDown: () => {
      cancel();
      timer.current = setTimeout(() => useDemoPanel.getState().setOpen(true), 1000);
    },
    onPointerUp: cancel,
    onPointerLeave: cancel,
    onPointerCancel: cancel,
    onContextMenu: (event: { preventDefault(): void }) => event.preventDefault(),
  };
}
