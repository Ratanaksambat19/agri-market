"use client";

import { useSyncExternalStore } from "react";
import { t } from "@agri/shared";

function subscribe(onChange: () => void) {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
}

/**
 * Shows while the phone has no connection, and goes away by itself. ScreenLayout draws it between the header and
 * the content, so it moves the content down and covers nothing. React Query hears the same events, and loads what
 * is on the screen again when the phone is back online.
 */
export function OfflineBar() {
  const online = useSyncExternalStore(subscribe, () => navigator.onLine, () => true);
  return (
    // Always there, because a screen reader only says what changes inside.
    <div role="status">
      {!online && (
        <p className="bg-waiting-bg px-4 py-2 text-center text-sm leading-6 font-medium text-waiting">{t("error.offline")}</p>
      )}
    </div>
  );
}
