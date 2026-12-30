"use client";

import { useState } from "react";
import { CodeIcon } from "@agri/ui";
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
