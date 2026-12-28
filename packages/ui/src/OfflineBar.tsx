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

/** Shows while the phone has no connection, and goes away by itself. */
export function OfflineBar() {
  const online = useSyncExternalStore(subscribe, () => navigator.onLine, () => true);
  return (
    <div role="status">
      {!online && (
        <p className="bg-waiting-bg px-4 py-2 text-center text-sm font-medium text-waiting">{t("error.offline")}</p>
      )}
    </div>
  );
}
