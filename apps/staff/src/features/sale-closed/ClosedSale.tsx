"use client";

import type { SaleDetail } from "@agri/api";
import { ScreenLayout } from "@agri/ui";
import { ActionLink, useAccess } from "@/access";
import { t } from "@/lib/i18n";
import { StubLinks, StubNote } from "@/shell/StubNote";

/** For a closed sale and a completed one. See sale.status. */
export function ClosedSale({ sale }: { sale: SaleDetail }) {
  const { number, status } = sale;
  // Without a point it asks "at any point?". The page shows every point the person may see.
  const canSeeDelivery = useAccess().can("delivery.view");
  return (
    <ScreenLayout title={t("saleClosed.title")} subtitle={number} back="/sales">
      <StubNote task="STAFF-9">
        {canSeeDelivery && <StubLinks links={[{ href: `/deliveries/${number}`, label: t("progress.title") }]} />}
        <ActionLink action="orders.view" status={status} href={`/sales/${number}/orders`}>{t("orders.title")}</ActionLink>
        <ActionLink action="orders.sort" status={status} href={`/sales/${number}/sorting`} variant="secondary">
          {t("sorting.title")}
        </ActionLink>
      </StubNote>
    </ScreenLayout>
  );
}
