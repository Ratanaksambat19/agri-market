import { useDemoPanel } from "./useLongPress";

/** Runs once when the app opens. "?demo=1" opens the panel, for phones where a long press is difficult. */
export function startDemo(): void {
  if (new URLSearchParams(window.location.search).get("demo") === "1") useDemoPanel.getState().setOpen(true);
}
