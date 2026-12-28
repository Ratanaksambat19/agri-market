"use client";

import { QueryState, ScreenLayout } from "@agri/ui";
import { t } from "@/lib/i18n";
import { useHandover } from "@/queries/pickup";
import { StubNote } from "@/shell/StubNote";

export function HandoverScreen({ pointId, orderNumber }: { pointId: string; orderNumber: string }) {
  const handover = useHandover(pointId, orderNumber);
  return (
    <ScreenLayout title={t("handover.title")} subtitle={orderNumber} back="/deliveries">
      <QueryState query={handover}>{() => <StubNote task="STAFF-19" />}</QueryState>
    </ScreenLayout>
  );
}
