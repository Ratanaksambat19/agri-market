"use client";

import type { ApiError } from "@agri/api";
import { AlertIcon, ButtonLink, GO_BACK, Message, ScreenLayout } from "@agri/ui";
import { t } from "@/lib/i18n";
import { explain } from "./handoverErrors";
import { ScanOther } from "./ScanOther";

interface Props {
  pointId: string;
  orderNumber: string;
  pointName?: string;
  error: ApiError;
  back: string;
  hasLater?: boolean;
}

/** Why there is nothing to pay for this order here, and where to go next. */
export function CannotPay({ pointId, orderNumber, pointName, error, back, hasLater = false }: Props) {
  const { title, text } = explain(error, hasLater);
  return (
    <ScreenLayout
      title={t("handover.title")}
      subtitle={[orderNumber, pointName].filter(Boolean).join(", ")}
      back={back}
      bottom={
        <>
          <ButtonLink href={back} {...GO_BACK}>
            {back === "/deliveries" ? t("handover.toDeliveries") : t("handover.toList")}
          </ButtonLink>
          <ScanOther pointId={pointId} />
        </>
      }
    >
      <div role="alert" className="whitespace-pre-line">
        <Message icon={<AlertIcon className="size-12" />} title={title} text={text} />
      </div>
    </ScreenLayout>
  );
}
