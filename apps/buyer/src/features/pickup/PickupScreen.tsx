"use client";

import { QRCodeSVG } from "qrcode.react";
import { useParams } from "next/navigation";
import type { BuyerOrder } from "@agri/api";
import { Card, ClockIcon, Message, QueryState } from "@agri/ui";
import { formatRiel } from "@agri/shared";
import { Can } from "@/access";
import { notFound } from "@/components/notFound";
import { Screen } from "@/components/Screen";
import { StubNote } from "@/components/StubNote";
import { t } from "@/lib/i18n";
import { useOrder, usePickupCode } from "@/queries/orders";

/** BUYER-7 builds this. */
export function PickupScreen() {
  const { number } = useParams<{ number: string }>();
  const query = useOrder(number);
  return (
    <Screen title={t("pickup.title")} subtitle={t("app.miniService")} back={`/orders/${number}`}>
      <QueryState query={query} notFound={notFound(t("app.notFound.order"))} skeleton={["h-72"]}>
        {(order) => (
          <Can
            action="order.pickupCode"
            status={order.status}
            fallback={<Message icon={<ClockIcon className="size-14" />} title={t("pickup.notReadyTitle")} text={t("pickup.notReadyText")} />}
          >
            <Code order={order} />
          </Can>
        )}
      </QueryState>
      <StubNote task="BUYER-7" />
    </Screen>
  );
}

function Code({ order }: { order: BuyerOrder }) {
  const code = usePickupCode(order);
  return (
    <QueryState query={code} skeleton={["h-72"]}>
      {({ token, orderNumber, readyAmount }) => (
        <Card className="flex flex-col items-center p-3.5">
          <h2 className="mb-3 text-5xl leading-14 font-bold">{orderNumber}</h2>
          <QRCodeSVG value={token} size={208} marginSize={1} role="img" title={t("pickup.qrLabel")} />
          <p className="mt-2 font-semibold">{formatRiel(readyAmount)}</p>
        </Card>
      )}
    </QueryState>
  );
}
