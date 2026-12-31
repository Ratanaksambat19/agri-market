import { useEffect } from "react";

/** Keeps the phone from going dark while the code waits for the scanner. Phones that cannot do this just go dark as always. */
export function useScreenOn(): void {
  useEffect(() => {
    let lock: WakeLockSentinel | undefined;
    let isGone = false;

    async function keepOn() {
      if (document.visibilityState !== "visible" || (lock && !lock.released)) return;
      try {
        const next = await navigator.wakeLock?.request("screen");
        if (isGone) void next?.release();
        else lock = next;
      } catch {
        // Not allowed, such as when the battery is low.
      }
    }

    void keepOn();
    // The phone ends it when the buyer looks at another app.
    document.addEventListener("visibilitychange", keepOn);
    return () => {
      isGone = true;
      document.removeEventListener("visibilitychange", keepOn);
      void lock?.release();
    };
  }, []);
}
