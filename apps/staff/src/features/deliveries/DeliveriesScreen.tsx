"use client";

import { useState } from "react";
import { Message, QueryState, ScreenLayout } from "@agri/ui";
import { ActionButton, useAccess } from "@/access";
import { ScanSheet } from "@/features/scan/ScanSheet";
import { t } from "@/lib/i18n";
import { useDeliveries } from "@/queries/deliveries";
import { useMe } from "@/queries/me";
import { StaffTabs } from "@/shell/StaffTabs";
import { StubLinks, StubNote } from "@/shell/StubNote";

export function DeliveriesScreen() {
  const deliveries = useDeliveries();
  const points = useMe().data?.points ?? [];
  const { can } = useAccess();
  const [scan, setScan] = useState({ open: false, pointId: "" });
  return (
    <ScreenLayout title={t("deliveries.title")} tabs={<StaffTabs current="delivery" />}>
      <StubNote task="STAFF-14">
        {points.map(({ id, name }) => (
          <ActionButton key={id} action="pickup.scan" pointId={id} onClick={() => setScan({ open: true, pointId: id })}>
            {t("scan.title")}, {name}
          </ActionButton>
        ))}
        <QueryState query={deliveries}>
          {(rows) =>
            rows.length === 0 ? (
              <Message title={t("deliveries.empty")} />
            ) : (
              <StubLinks
                links={rows.map(({ saleNumber, saleName, point }) => ({
                  // Work at their own points. Of the others they only see the progress.
                  href: can("pickup.scan", { pointId: point.id }) ? `/deliveries/${saleNumber}/${point.id}` : `/deliveries/${saleNumber}`,
                  label: `${saleNumber} ${saleName}, ${point.name}`,
                }))}
              />
            )
          }
        </QueryState>
      </StubNote>
      <ScanSheet {...scan} onClose={() => setScan({ ...scan, open: false })} />
    </ScreenLayout>
  );
}
