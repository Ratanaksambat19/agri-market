"use client";

import { GO_BACK } from "@/components/ScreenTransition";
import { QRCodeSVG } from "qrcode.react";
import { useParams } from "next/navigation";
import { Button, ButtonLink } from "@/components/Button";
import { Card, Row } from "@/components/Card";
import { ClockIcon, PinIcon } from "@/components/icons";
import { Message } from "@/components/Message";
import { QueryState } from "@/components/QueryState";
import { Screen } from "@/components/Screen";
import { StatusChip } from "@/components/StatusChip";
import { useOrder } from "@/lib/api/hooks";
import { t } from "@/lib/i18n";
import { formatKg } from "@agri/shared";
import { openLink } from "@/lib/telegram";

export function PickupScreen() {
  const { number } = useParams<{ number: string }>();
  const query = useOrder(number);
  const order = query.data;

  return (
    <Screen
      title={t("pickup.title")}
      subtitle={order?.saleName ?? t("app.miniService")}
      back={`/orders/${number}`}
      bottom={
        order?.pickupToken && (
          <Button variant="secondary" onClick={() => openLink(order.dropoffPoint.mapUrl)}>
            {t("pickup.openInMaps")}
          </Button>
        )
      }
    >
      <QueryState query={query} notFoundTitle={t("notFound.order")} skeleton={["h-96", "h-40"]}>
        {(data) => {
          if (!data.pickupToken) {
            const finished = data.status === "collected" || data.status === "not_collected";
            return (
              <Message
                icon={<ClockIcon className="size-14" />}
                title={finished ? t("pickup.finishedTitle") : t("pickup.notReadyTitle")}
                text={finished ? t("pickup.finishedText") : t("pickup.notReadyText")}
              >
                <ButtonLink href={`/orders/${number}`} {...GO_BACK}>{t("pickup.viewOrder")}</ButtonLink>
              </Message>
            );
          }
          return (
            <>
              <Card className="flex flex-col items-center p-3.5">
                <StatusChip status={data.status} />
                <h2 className="my-3 text-5xl leading-14 font-bold tracking-wide">{data.number}</h2>
                <QRCodeSVG value={data.pickupToken} size={208} marginSize={1} role="img" title={t("pickup.qrLabel")} />
                <p className="mt-2 font-medium">{t("pickup.show")}</p>
              </Card>
              <Card className="mt-3 p-3.5">
                <div className="flex items-center gap-3.5 border-b border-line pb-3">
                  <PinIcon className="size-[22px] text-primary" />
                  <div>
                    <p className="font-semibold">{data.dropoffPoint.name}</p>
                    <p className="text-sm text-muted">
                      {t("basket.pointDetails", { address: data.dropoffPoint.address, hours: data.dropoffPoint.hours })}
                    </p>
                  </div>
                </div>
                <div className="mt-2.5 flex flex-col gap-1.5">
                  {data.items.map((item) => (
                    <Row key={item.productId} label={item.name} value={formatKg(item.kg)} />
                  ))}
                </div>
              </Card>
            </>
          );
        }}
      </QueryState>
    </Screen>
  );
}
