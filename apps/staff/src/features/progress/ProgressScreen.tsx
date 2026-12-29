"use client";

import { QueryState, ScreenLayout } from "@agri/ui";
import { useAccess } from "@/access";
import { t } from "@/lib/i18n";
import { useDeliveries } from "@/queries/deliveries";
import { StubLinks, StubNote } from "@/shell/StubNote";

/**
 * With a point it shows only that one. Otherwise every point of the sale that the person may see.
 * "Sort by buyer" needs the status of the sale, but drop-off staff may not load the sale: never wait for useSale here.
 */
export function ProgressScreen({ saleNumber, pointId }: { saleNumber: string; pointId?: string }) {
  const deliveries = useDeliveries();
  const { can } = useAccess();
  return (
    <ScreenLayout title={t("progress.title")} subtitle={saleNumber} back="/deliveries">
      <QueryState query={deliveries}>
        {(rows) => (
          <StubNote task="STAFF-15">
            <StubLinks
              links={rows
                .filter((row) => row.saleNumber === saleNumber && (pointId === undefined || row.point.id === pointId))
                .map(({ point, status }) => ({
                  // While the goods are being handed over, that page is the pickup list.
                  href:
                    status !== "ready_for_pickup" || can("pickup.list", { pointId: point.id, status })
                      ? `/deliveries/${saleNumber}/${point.id}`
                      : undefined,
                  label: point.name,
                }))}
            />
          </StubNote>
        )}
      </QueryState>
    </ScreenLayout>
  );
}
