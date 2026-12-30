"use client";

import { useRef } from "react";
import type { SaleDetail, SaleOrder } from "@agri/api";
import { formatKg, formatTime } from "@agri/shared";
import { Button, Card, Notice, QueryState, Skeleton } from "@agri/ui";
import { t } from "@/lib/i18n";
import { useSaleOrders } from "@/queries/orders";
import { NoOrders } from "./NoOrders";
import { useKeepPlace, useNearEnd } from "./scrolling";

/** Every order, newest first. */
export function ByBuyer({ sale }: { sale: SaleDetail }) {
  const orders = useSaleOrders(sale);
  const { hasNextPage, isFetchingNextPage, isFetchNextPageError, fetchNextPage } = orders;
  const loadMore = () => void fetchNextPage();
  const end = useNearEnd(hasNextPage && !isFetchingNextPage && !isFetchNextPageError, loadMore);
  return (
    <QueryState query={orders} skeleton={["h-96"]}>
      {(rows) =>
        rows.length === 0 ? (
          <NoOrders sale={sale} />
        ) : (
          <div className="flex flex-col gap-3">
            <Rows orders={rows} />
            {isFetchingNextPage && <Skeleton blocks={["h-14"]} />}
            {isFetchNextPageError && !isFetchingNextPage && (
              <>
                <Notice tone="warning">{t("orders.moreFailed")}</Notice>
                <Button variant="secondary" loading={false} onClick={loadMore}>{t("common.tryAgain")}</Button>
              </>
            )}
            <div ref={end} />
          </div>
        )
      }
    </QueryState>
  );
}

function Rows({ orders }: { orders: SaleOrder[] }) {
  const list = useRef<HTMLUListElement>(null);
  useKeepPlace(list, orders.map(({ orderNumber }) => orderNumber));
  return (
    <Card>
      {/* "relative", so the place of a row is counted from the list. The browser must not keep the place as well. */}
      <ul ref={list} className="relative flex flex-col gap-2.5 [overflow-anchor:none]">
        {orders.map(({ orderNumber, buyerName, dropoffPoint, placedAt, kg }) => (
          <li key={orderNumber} className="flex items-center justify-between gap-3">
            <div className="min-w-0 break-words">
              <p className="font-semibold">{orderNumber} {buyerName}</p>
              <p className="text-sm/normal text-muted">
                {t("orders.placedAt", { point: dropoffPoint.name, time: formatTime(placedAt) })}
              </p>
            </div>
            <span className="shrink-0 text-[15px] font-semibold">{formatKg(kg)}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}
