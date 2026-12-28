"use client";

import { GO_BACK } from "@/components/ScreenTransition";
import Link from "next/link";
import { ButtonLink } from "@/components/Button";
import { ListIcon } from "@/components/icons";
import { Message } from "@/components/Message";
import { QueryState } from "@/components/QueryState";
import { Screen } from "@/components/Screen";
import { StatusChip } from "@/components/StatusChip";
import { useOrders } from "@/lib/api/hooks";
import type { Order } from "@/lib/api/types";
import { t } from "@/lib/i18n";
import { formatDate, formatKg, formatRiel } from "@agri/shared";

const isPast = (order: Order) => order.status === "collected" || order.status === "not_collected";

export function OrdersScreen() {
  const orders = useOrders();
  return (
    <Screen
      title={t("orders.title")}
      subtitle={t("app.miniService")}
      back="/sales"
      tab="orders"
    >
      <QueryState query={orders} skeleton={["h-26", "h-26", "h-26"]}>
        {(data) =>
          data.length === 0 ? (
            <Message icon={<ListIcon className="size-14" />} title={t("orders.emptyTitle")} text={t("orders.emptyText")}>
              <ButtonLink href="/sales" {...GO_BACK}>{t("orders.seeSales")}</ButtonLink>
            </Message>
          ) : (
            <div className="flex flex-col gap-4">
              <OrderList title={t("orders.current")} orders={data.filter((order) => !isPast(order))} />
              <OrderList title={t("orders.past")} orders={data.filter(isPast)} />
            </div>
          )
        }
      </QueryState>
    </Screen>
  );
}

function OrderList({ title, orders }: { title: string; orders: Order[] }) {
  if (orders.length === 0) return null;
  return (
    <section>
      <h2 className="mb-2.5 text-[17px] font-semibold">{title}</h2>
      <ul className="flex flex-col gap-3">
        {orders.map((order) => (
          <li key={order.number}>
            <Link
              href={order.status === "pending_payment" ? `/orders/${order.number}/pay` : `/orders/${order.number}`}
              className="block rounded-card border border-line bg-white p-3.5 active:bg-primary-tint"
            >
              <span className="flex items-start justify-between gap-3">
                <span className="text-[17px] leading-6 font-bold">{order.saleName}</span>
                <StatusChip status={order.status} />
              </span>
              <span className="mt-1 block text-[15px] text-muted">
                {t("orders.line", { number: order.number, point: order.dropoffPoint.name, date: formatDate(order.pickupDate) })}
              </span>
              <span className="mt-0.5 block text-[15px] font-semibold">
                {t("order.amounts", { kg: formatKg(order.totalKg), total: formatRiel(order.total) })}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
