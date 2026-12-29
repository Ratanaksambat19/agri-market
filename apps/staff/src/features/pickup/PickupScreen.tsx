"use client";

import { useState } from "react";
import type { DeliveryDetail } from "@agri/api";
import { QueryState, ScreenLayout } from "@agri/ui";
import { ActionButton, ActionLink, Can } from "@/access";
import { ScanSheet } from "@/features/scan/ScanSheet";
import { t } from "@/lib/i18n";
import { usePickupList } from "@/queries/pickup";
import { StubLinks, StubNote } from "@/shell/StubNote";

export function PickupScreen({ delivery }: { delivery: DeliveryDetail }) {
  const { saleNumber, point, status } = delivery;
  const orders = usePickupList(delivery);
  const [scanning, setScanning] = useState(false);
  return (
    <ScreenLayout
      title={t("pickup.title")}
      subtitle={`${saleNumber}, ${point.name}`}
      back="/deliveries"
      bottom={
        <ActionLink action="pickup.finish" pointId={point.id} status={status} href={`/deliveries/${saleNumber}/${point.id}/finish`} variant="secondary">
          {t("finish.title")}
        </ActionLink>
      }
    >
      <StubNote task="STAFF-17">
        <ActionButton action="pickup.scan" pointId={point.id} onClick={() => setScanning(true)}>{t("scan.title")}</ActionButton>
        <QueryState query={orders}>
          {(rows) => (
            <Can action="pickup.handover" pointId={point.id} status={status}>
              <StubLinks
                links={rows
                  .filter((row) => row.status === "ready_for_pickup")
                  .map(({ orderNumber, buyerName }) => ({ href: `/handover/${point.id}/${orderNumber}`, label: `${orderNumber} ${buyerName}` }))}
              />
            </Can>
          )}
        </QueryState>
      </StubNote>
      <ScanSheet open={scanning} pointId={point.id} onClose={() => setScanning(false)} />
    </ScreenLayout>
  );
}
