"use client";

import type { BuyerOrder } from "@agri/api";
import { GO_BACK, ListIcon, Message, PullToRefresh, QueryState } from "@agri/ui";
import { ActionLink } from "@/access";
import { Screen } from "@/components/Screen";
import { t } from "@/lib/i18n";
import { useOrders } from "@/queries/orders";
import { MoreOrders } from "./MoreOrders";
import { OrderCard } from "./OrderCard";

const isPast = ({ status }: BuyerOrder) => status === "paid" || status === "past";

export function OrdersScreen() {
  const query = useOrders();
  return (
    <Screen title={t("ordersList.title")} subtitle={t("app.miniService")} back="/sales" tab="orders">
      <PullToRefresh onRefresh={() => query.refetch()}>
        <QueryState query={query} skeleton={["h-6", "h-35", "h-28", "h-28"]}>
          {(orders) =>
            orders.length === 0 ? (
              <Message icon={<ListIcon className="size-14" />} title={t("ordersList.emptyTitle")} text={t("ordersList.emptyText")}>
                <ActionLink action="sales.view" href="/sales" {...GO_BACK}>{t("ordersList.seeSales")}</ActionLink>
              </Message>
            ) : (
              <div className="flex flex-col gap-4">
                <Group title={t("ordersList.current")} orders={orders.filter((order) => !isPast(order))} />
                <Group title={t("ordersList.past")} orders={orders.filter(isPast)} />
                <MoreOrders query={query} />
              </div>
            )
          }
        </QueryState>
      </PullToRefresh>
    </Screen>
  );
}

function Group({ title, orders }: { title: string; orders: BuyerOrder[] }) {
  if (orders.length === 0) return null;
  return (
    <section>
      <h2 className="mb-2.5 text-[17px] leading-6.5 font-semibold">{title}</h2>
      <ul className="flex flex-col gap-3">
        {orders.map((order) => <li key={order.number}><OrderCard order={order} /></li>)}
      </ul>
    </section>
  );
}
