"use client";

import { useParams } from "next/navigation";
import { Card, QueryState, StatusChip } from "@agri/ui";
import { formatKg, formatRiel } from "@agri/shared";
import { ActionLink } from "@/access";
import { notFound } from "@/components/notFound";
import { Screen } from "@/components/Screen";
import { StubNote } from "@/components/StubNote";
import { t } from "@/lib/i18n";
import { useOrder } from "@/queries/orders";

/** BUYER-6 builds this. */
export function OrderScreen() {
  const { number } = useParams<{ number: string }>();
  const query = useOrder(number);
  const order = query.data;
  return (
    <Screen
      title={t("order.details")}
      subtitle={t("app.miniService")}
      back="/orders"
      bottom={
        order && (
          <>
            <ActionLink action="order.pickupCode" status={order.status} href={`/orders/${number}/pickup`}>
              {t("order.showCode")}
            </ActionLink>
            <ActionLink action="order.view" href="/orders" variant="secondary">{t("order.viewOrders")}</ActionLink>
          </>
        )
      }
    >
      <QueryState query={query} notFound={notFound(t("app.notFound.order"))} skeleton={["h-20", "h-20"]}>
        {(data) => (
          <Card className="flex justify-between gap-3 p-3.5">
            <div>
              <h2 className="text-2xl leading-8 font-bold">{t("order.heading", { number: data.number })}</h2>
              <p className="text-muted">{t("order.amounts", { kg: formatKg(data.totalKg), total: formatRiel(data.totalAmount) })}</p>
            </div>
            <span><StatusChip kind="order" status={data.status} /></span>
          </Card>
        )}
      </QueryState>
      <StubNote task="BUYER-6" />
    </Screen>
  );
}
