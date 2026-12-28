"use client";

import { createContext, useContext, useLayoutEffect, type ReactNode } from "react";
import { createPortal } from "react-dom";

/** Screen gives this to its content. */
export const BottomContext = createContext<{
  /** The box below the content. Null while it is not drawn. */
  box: HTMLElement | null;
  setUsed: (used: boolean) => void;
}>({ box: null, setUsed: () => {} });

/**
 * Buttons below the content, from a component inside the content. The basket needs this, because
 * its order button belongs to CheckoutForm. A whole screen uses the `bottom` prop of Screen instead.
 */
export function ScreenBottom({ children }: { children: ReactNode }) {
  const { box, setUsed } = useContext(BottomContext);
  useLayoutEffect(() => {
    setUsed(true);
    return () => setUsed(false);
  }, [setUsed]);
  return box && createPortal(children, box);
}
