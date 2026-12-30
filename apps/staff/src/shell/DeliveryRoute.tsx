"use client";

import type { ReactNode } from "react";
import type { DeliveryDetail } from "@agri/api";
import { RequireAccess } from "@/access";
import { ArriveScreen } from "@/features/arrive/ArriveScreen";
import { FinishScreen } from "@/features/finish/FinishScreen";
import { HandoverScreen } from "@/features/handover/HandoverScreen";
import { PickupScreen } from "@/features/pickup/PickupScreen";
import { ProgressScreen } from "@/features/progress/ProgressScreen";
import { t } from "@/lib/i18n";
import { useDelivery } from "@/queries/deliveries";
import { NoAccessScreen } from "./NoAccessScreen";
import { notFound } from "./notFound";
import { QueryScreen } from "./QueryScreen";
import { useRouteParams } from "./useRouteParams";

// Pages about one drop-off point. The point and the status of the delivery decide the screen and the access.

/** /deliveries/[number] */
export function ProgressRoute() {
  const { number } = useRouteParams<{ number: string }>();
  return <ProgressScreen saleNumber={number} />;
}

/** /deliveries/[number]/[pointId] */
export function DeliveryRoute() {
  return (
    <LoadDelivery>
      {(delivery) => {
        const { saleNumber, point, status } = delivery;
        if (status === "waiting_goods") return <ArriveScreen delivery={delivery} />;
        if (status === "ready_for_pickup") {
          return (
            <RequireAccess action="pickup.list" pointId={point.id} status={status} fallback={<NoAccessScreen />}>
              <PickupScreen delivery={delivery} />
            </RequireAccess>
          );
        }
        // Finished. Also the steps between, which are recorded together with Arrived, so nobody works in them.
        return <ProgressScreen saleNumber={saleNumber} pointId={point.id} />;
      }}
    </LoadDelivery>
  );
}

/** /deliveries/[number]/[pointId]/finish */
export function FinishRoute() {
  return (
    <LoadDelivery>
      {(delivery) => {
        const { saleNumber, point, status } = delivery;
        // Right after pressing the button too, before the screen has left. That is not "no access".
        if (status === "finished") return <ProgressScreen saleNumber={saleNumber} pointId={point.id} />;
        return (
          <RequireAccess action="pickup.finish" pointId={point.id} status={status} fallback={<NoAccessScreen />}>
            <FinishScreen delivery={delivery} />
          </RequireAccess>
        );
      }}
    </LoadDelivery>
  );
}

/** /handover/[pointId]/[orderNumber] */
export function HandoverRoute() {
  const { pointId, orderNumber } = useRouteParams<{ pointId: string; orderNumber: string }>();
  return (
    <RequireAccess action="pickup.scan" pointId={pointId} fallback={<NoAccessScreen />}>
      <HandoverScreen pointId={pointId} orderNumber={orderNumber} />
    </RequireAccess>
  );
}

function LoadDelivery({ children }: { children: (delivery: DeliveryDetail) => ReactNode }) {
  const { number, pointId } = useRouteParams<{ number: string; pointId: string }>();
  const delivery = useDelivery(number, pointId);
  return (
    <RequireAccess action="delivery.view" pointId={pointId} fallback={<NoAccessScreen />}>
      <QueryScreen
        query={delivery}
        title={number}
        back="/deliveries"
        notFound={notFound(t("shell.deliveryNotFound"), "/deliveries")}
      >
        {children}
      </QueryScreen>
    </RequireAccess>
  );
}
