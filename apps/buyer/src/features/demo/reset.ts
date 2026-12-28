import { useBasket } from "@/features/basket/store";
import { mock } from "@/lib/api/mock";
import { isClockStale, resetClock, startClock } from "./clock";
import { useDemoPanel } from "./useLongPress";

function resetData(): void {
  resetClock();
  mock.reset();
  useBasket.getState().reset();
}

/** Restores the mock data, clock, basket and sign-in, then opens the app from the start. */
export function resetDemo(): void {
  resetData();
  // A full page load on purpose: it also clears every cached query and hidden screen.
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  window.location.assign("/");
}

/** Runs once when the app opens. Old demo data is replaced, so sales are never already closed. */
export function startDemo(): void {
  startClock();
  if (isClockStale()) resetData();
  // A phone can keep the app in the background for hours.
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && isClockStale()) resetDemo();
  });
  if (new URLSearchParams(window.location.search).get("demo") === "1") {
    useDemoPanel.getState().setOpen(true);
  }
}
