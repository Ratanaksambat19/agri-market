"use client";

import { useState } from "react";
import type { SaleDetail } from "@agri/api";
import { headerButton, MenuIcon, Sheet } from "@agri/ui";
import { Can } from "@/access";
import { t } from "@/lib/i18n";
import { StubNote } from "@/shell/StubNote";

/** In the header of the create steps. A new sale has no menu, because nothing is saved yet. */
export function DraftMenu({ sale }: { sale: SaleDetail }) {
  const [open, setOpen] = useState(false);
  return (
    <Can action="sales.delete" status={sale.status}>
      <button type="button" aria-label={t("draftMenu.title")} onClick={() => setOpen(true)} className={headerButton}>
        <MenuIcon />
      </button>
      <Sheet open={open} title={t("draftMenu.title")} onClose={() => setOpen(false)}>
        <StubNote task="STAFF-6" />
      </Sheet>
    </Can>
  );
}
