import { useEffect, useEffectEvent } from "react";
import { addSheet } from "./sheetBack";

/**
 * While `active` is true, the phone's back button calls `onBack` and stays on the screen, such as to ask about
 * unsaved changes in a ConfirmSheet. In Telegram this is its own back button. The back button and the swipe of the
 * screen itself are caught by `onBack` of ScreenLayout.
 *
 * To leave after all, use router.replace or push, as the back button of a screen does. router.back() is caught too.
 * Closing or reloading the page is not caught.
 */
export function useBackGuard(active: boolean, onBack: () => void) {
  const back = useEffectEvent(onBack);
  // For the history it is an open sheet that nobody sees, and that never closes by itself.
  useEffect(() => {
    if (active) return addSheet({ close: () => back(), leave: () => {} });
  }, [active]);
}
