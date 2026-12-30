"use client";

import { useEffect, useState } from "react";
import type { ApiError } from "@agri/api";
import { AlertIcon, Button, Message, ScreenLayout, Skeleton } from "@agri/ui";
import { t } from "@/lib/i18n";
import { useMe } from "@/queries/me";
import { useHandover } from "@/queries/pickup";
import { CannotPay } from "./CannotPay";
import { isFinal } from "./handoverErrors";
import { TakePayment } from "./TakePayment";
import { usePickupListLink } from "./usePickupListLink";

interface Props {
  pointId: string;
  orderNumber: string;
}

/**
 * Starts from nothing at each visit. Next.js keeps this screen when it is left, and the method that was chosen,
 * an old error or an old amount must never be there when the order is opened again.
 */
export function HandoverScreen({ pointId, orderNumber }: Props) {
  const [visit, setVisit] = useState(0);
  useEffect(() => () => setVisit((last) => last + 1), []);
  return <Visit key={[visit, pointId, orderNumber].join(" ")} pointId={pointId} orderNumber={orderNumber} />;
}

function Visit({ pointId, orderNumber }: Props) {
  const query = useHandover(pointId, orderNumber);
  const pointName = useMe().data?.points.find(({ id }) => id === pointId)?.name;
  const { data, error } = query;
  if (data) return <TakePayment pointId={pointId} pointName={pointName} handover={data} query={query} />;
  if (isFinal(error)) return <Refused pointId={pointId} orderNumber={orderNumber} pointName={pointName} error={error} />;
  return (
    <ScreenLayout title={t("handover.title")} subtitle={pointName} back="/deliveries">
      {error || query.isPaused ? (
        <div role="alert">
          <Message icon={<AlertIcon className="size-12" />} title={t("handover.notLoaded")} text={t("handover.notLoadedText")}>
            <Button loading={false} onClick={() => void query.refetch()}>{t("common.tryAgain")}</Button>
          </Message>
        </div>
      ) : (
        <Skeleton blocks={["h-12", "h-32", "h-20", "h-64"]} />
      )}
    </ScreenLayout>
  );
}

function Refused({ pointId, orderNumber, pointName, error }: Props & { pointName?: string; error: ApiError }) {
  const back = usePickupListLink({ pointId, orderNumber });
  return <CannotPay pointId={pointId} orderNumber={orderNumber} pointName={pointName} error={error} back={back} />;
}
