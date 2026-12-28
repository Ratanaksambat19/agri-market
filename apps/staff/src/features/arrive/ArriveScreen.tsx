"use client";

import type { DeliveryDetail } from "@agri/api";
import { ScreenLayout } from "@agri/ui";
import { t } from "@/lib/i18n";
import { StubNote } from "@/shell/StubNote";

/** While the point waits for the goods. After Arrived, the same page becomes the pickup list by itself. */
export function ArriveScreen({ delivery }: { delivery: DeliveryDetail }) {
  return (
    <ScreenLayout title={t("arrive.title")} subtitle={`${delivery.saleNumber}, ${delivery.point.name}`} back="/deliveries">
      <StubNote task="STAFF-16" />
    </ScreenLayout>
  );
}
