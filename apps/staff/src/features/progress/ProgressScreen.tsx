"use client";

import { QueryState, ScreenLayout } from "@agri/ui";
import { t } from "@/lib/i18n";
import { useDeliveries } from "@/queries/deliveries";
import { StubLinks, StubNote } from "@/shell/StubNote";

/** With a point it shows only that one. Otherwise every point of the sale that the person may see. */
export function ProgressScreen({ saleNumber, pointId }: { saleNumber: string; pointId?: string }) {
  const deliveries = useDeliveries();
  return (
    <ScreenLayout title={t("progress.title")} subtitle={saleNumber} back="/deliveries">
      <QueryState query={deliveries}>
        {(rows) => (
          <StubNote task="STAFF-15">
            <StubLinks
              links={rows
                .filter((row) => row.saleNumber === saleNumber && (pointId === undefined || row.point.id === pointId))
                .map(({ point }) => ({ href: `/deliveries/${saleNumber}/${point.id}`, label: point.name }))}
            />
          </StubNote>
        )}
      </QueryState>
    </ScreenLayout>
  );
}
