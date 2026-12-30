"use client";

import { useState } from "react";
import { ActionButton } from "@/access";
import { ScanSheet } from "@/features/scan/ScanSheet";
import { t } from "@/lib/i18n";

/** For the next buyer. A good code opens the handover screen of that order. */
export function ScanOther({ pointId, disabled }: { pointId: string; disabled?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <ActionButton
        action="pickup.scan"
        pointId={pointId}
        variant="secondary"
        icon={<CodeIcon />}
        disabled={disabled}
        onClick={() => setOpen(true)}
      >
        {t("handover.scanOther")}
      </ActionButton>
      <ScanSheet open={open} pointId={pointId} onClose={() => setOpen(false)} />
    </>
  );
}

function CodeIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2M20 14v6M14 20h2" />
    </svg>
  );
}
