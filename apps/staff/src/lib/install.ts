import { useSyncExternalStore } from "react";

/** Only Chrome and browsers like it have this event, so TypeScript does not know it. */
interface InstallEvent extends Event {
  prompt: () => Promise<unknown>;
}

let offer: InstallEvent | null = null;

/** Called once, in instrumentation-client.ts, because the browser can offer it before React starts. */
export function watchInstall(): void {
  window.addEventListener("beforeinstallprompt", (event) => {
    // Keeps the browser from asking by itself, so our button can.
    event.preventDefault();
    offer = event as InstallEvent;
  });
}

/** Opens the phone's own question. False when it has none, so the person must do it by hand. */
export function askToInstall(): boolean {
  if (!offer) return false;
  void offer.prompt();
  // It works only once. The browser sends another one when it may ask again.
  offer = null;
  return true;
}

const noChanges = () => () => {};

/** Opened from the home screen, without the browser around it. Also true without a browser, where nobody can install. */
export const useInstalled = () =>
  useSyncExternalStore(noChanges, () => window.matchMedia("(display-mode: standalone)").matches, () => true);

/** An iPhone or iPad. Only their browsers have this property, and they never let a website ask. */
export const isApple = () => "standalone" in navigator;
