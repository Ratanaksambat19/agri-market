"use client";

import { useState } from "react";
import type { SaleDetail } from "@agri/api";
import { ScreenLayout } from "@agri/ui";
import { ActionButton, ActionLink } from "@/access";
import { ClosingTimeSheet } from "@/features/closing/ClosingTimeSheet";
import { t } from "@/lib/i18n";
import { StubNote } from "@/shell/StubNote";

export function OpenSale({ sale }: { sale: SaleDetail }) {
  const [changing, setChanging] = useState(false);
  return (
    <ScreenLayout title={t("saleOpen.title")} subtitle={sale.number} back="/sales">
      <StubNote task="STAFF-7">
        <ActionLink action="orders.view" status={sale.status} href={`/sales/${sale.number}/orders`}>
          {t("orders.title")}
        </ActionLink>
        <ActionButton action="sales.setClosing" status={sale.status} variant="secondary" onClick={() => setChanging(true)}>
          {t("closing.title")}
        </ActionButton>
      </StubNote>
      <ClosingTimeSheet open={changing} sale={sale} onClose={() => setChanging(false)} />
    </ScreenLayout>
  );
}
