"use client";

import type { DeliveryDetail } from "@agri/api";
import { QueryState, ScreenLayout } from "@agri/ui";
import { t } from "@/lib/i18n";
import { usePickupSummary } from "@/queries/pickup";
import { StubNote } from "@/shell/StubNote";

export function FinishScreen({ delivery }: { delivery: DeliveryDetail }) {
  const { saleNumber, point } = delivery;
  const summary = usePickupSummary(delivery);
  return (
    <ScreenLayout
      title={t("finish.title")}
      subtitle={`${saleNumber}, ${point.name}`}
      back={`/deliveries/${saleNumber}/${point.id}`}
    >
      <QueryState query={summary}>{() => <StubNote task="STAFF-20" />}</QueryState>
    </ScreenLayout>
  );
}
