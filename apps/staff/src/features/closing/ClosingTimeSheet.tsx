"use client";

import type { SaleDetail } from "@agri/api";
import { Sheet } from "@agri/ui";
import { Can } from "@/access";
import { t } from "@/lib/i18n";
import { StubNote } from "@/shell/StubNote";

interface Props {
  open: boolean;
  sale: SaleDetail;
  onClose: () => void;
}

export function ClosingTimeSheet({ open, sale, onClose }: Props) {
  return (
    <Can action="sales.setClosing" status={sale.status}>
      <Sheet open={open} title={t("closing.title")} onClose={onClose}>
        <StubNote task="STAFF-8" />
      </Sheet>
    </Can>
  );
}
