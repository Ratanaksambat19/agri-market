"use client";

import Link from "next/link";
import { ListIcon, Message, QueryState, StatusChip } from "@agri/ui";
import { formatKg, formatRiel } from "@agri/shared";
import { Screen } from "@/components/Screen";
import { StubNote } from "@/components/StubNote";
import { t } from "@/lib/i18n";
import { useOrders } from "@/queries/orders";

/** BUYER-8 builds this. */
export function OrdersScreen() {
  const orders = useOrders();
  return (
    <Screen title={t("ordersList.title")} subtitle={t("app.miniService")} back="/sales" tab="orders">
      <QueryState query={orders} skeleton={["h-20", "h-20", "h-20"]}>
        {(data) =>
          data.length === 0 ? (
            <Message icon={<ListIcon className="size-14" />} title={t("ordersList.emptyTitle")} text={t("ordersList.emptyText")} />
          ) : (
            <ul className="flex flex-col gap-3">
              {data.map((order) => (
                <li key={order.number}>
                  <Link href={`/orders/${order.number}`} className="block rounded-card border border-line bg-white p-3.5 active:bg-primary-tint">
                    <span className="flex justify-between gap-3">
                      <span className="font-bold">{order.number}</span>
                      <StatusChip kind="order" status={order.status} />
                    </span>
                    <span className="block text-muted">
                      {t("ordersList.amounts", { kg: formatKg(order.totalKg), total: formatRiel(order.totalAmount) })}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )
        }
      </QueryState>
      <StubNote task="BUYER-8" />
    </Screen>
  );
}
