"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useParams } from "next/navigation";
import { useState } from "react";
import type { BuyerOrder } from "@agri/api";
import { formatKg, formatRiel } from "@agri/shared";
import { Button, CheckIcon, ClockIcon, GO_BACK, Message, PullToRefresh, QueryState } from "@agri/ui";
import { ActionLink, Can, useAccess } from "@/access";
import { notFound } from "@/components/notFound";
import { Screen } from "@/components/Screen";
import { t } from "@/lib/i18n";
import { openLink } from "@/lib/telegram";
import { orderKey, useOrder } from "@/queries/orders";
import { PickupCode } from "./PickupCode";

export function PickupScreen() {
  // Only the first one. While Next.js keeps this screen hidden, useParams gives the address of the next page.
  const params = useParams<{ number: string }>();
  const [number] = useState(params.number);
  const client = useQueryClient();
  const { can } = useAccess();
  const query = useOrder(number);
  const order = query.data;
  const mapUrl = order?.dropoffPoint.mapUrl;

  return (
    <Screen
      title={t("pickup.title")}
      subtitle={t("order.heading", { number })}
      back={`/orders/${number}`}
      bottom={
        // Not inside <Can>, which would leave an empty white bar when there is no code.
        mapUrl && can("order.pickupCode", { status: order.status }) && (
          <Button variant="secondary" onClick={() => openLink(mapUrl)}>{t("pickup.openInMaps")}</Button>
        )
      }
    >
      {/* The order, and its code. */}
      <PullToRefresh onRefresh={() => client.invalidateQueries({ queryKey: orderKey(number) })}>
        <QueryState query={query} notFound={notFound(t("app.notFound.order"))} skeleton={["h-84", "h-19", "h-19"]}>
          {(data) => (
            <Can action="order.pickupCode" status={data.status} fallback={<NoCode order={data} />}>
              <PickupCode order={data} />
            </Can>
          )}
        </QueryState>
      </PullToRefresh>
    </Screen>
  );
}

/** Too early, or over. Right after paying, this takes the place of the code by itself. */
function NoCode({ order }: { order: BuyerOrder }) {
  const { number, parts, status } = order;
  const paid = parts.filter((part) => part.status === "paid");
  const link = (
    <ActionLink action="order.view" href={`/orders/${number}`} {...GO_BACK}>{t("pickup.viewOrder")}</ActionLink>
  );
  if (status === "past") {
    return <Message icon={<ClockIcon className="size-14" />} title={t("pickup.finishedTitle")} text={t("pickup.finishedText")}>{link}</Message>;
  }
  if (paid.length === 0) {
    return <Message icon={<ClockIcon className="size-14" />} title={t("pickup.notReadyTitle")} text={t("pickup.notReadyText")}>{link}</Message>;
  }
  const kg = formatKg(paid.reduce((sum, { totalKg }) => sum + totalKg, 0));
  const total = formatRiel(paid.reduce((sum, { amount }) => sum + amount, 0));
  return (
    <div role="status">
      <Message
        icon={<span className="flex size-16 items-center justify-center rounded-full bg-ready text-white"><CheckIcon className="size-8" /></span>}
        title={t("pickup.paidTitle")}
        text={[t("pickup.paidText", { kg, total }), paid.length < parts.length && t("pickup.paidMore")].filter(Boolean).join(" ")}
      >
        {link}
      </Message>
    </div>
  );
}
