"use client";

import { Sheet } from "@agri/ui";
import { Can } from "@/access";
import { t } from "@/lib/i18n";
import { StubNote } from "@/shell/StubNote";

interface Props {
  open: boolean;
  pointId: string;
  onClose: () => void;
}

export function ScanSheet({ open, pointId, onClose }: Props) {
  return (
    <Can action="pickup.scan" pointId={pointId}>
      <Sheet open={open} title={t("scan.title")} onClose={onClose}>
        <StubNote task="STAFF-18" />
      </Sheet>
    </Can>
  );
}
