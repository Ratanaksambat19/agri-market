"use client";

import type { OrderTotal, SaleDetail } from "@agri/api";
import { formatKg } from "@agri/shared";
import { Card, ItemRow, ProgressBar, QueryState } from "@agri/ui";
import { t } from "@/lib/i18n";
import { useOrderTotals } from "@/queries/orders";
import { NoOrders } from "./NoOrders";

/** How much of each item is ordered. */
export function ByItem({ sale }: { sale: SaleDetail }) {
  const totals = useOrderTotals(sale);
  return (
    <QueryState query={totals} skeleton={["h-80"]}>
      {({ orderedKg, items }) =>
        orderedKg === 0 ? (
          <NoOrders sale={sale} />
        ) : (
          <Card>
            <ul className="flex flex-col gap-3">
              {items.map((item) => (
                <li key={item.saleItemId} className="flex flex-col gap-1.5">
                  <Item item={item} photoUrl={sale.items.find(({ id }) => id === item.saleItemId)?.photoUrl ?? null} />
                </li>
              ))}
            </ul>
          </Card>
        )
      }
    </QueryState>
  );
}

function Item({ item: { name, orderedKg, offeredKg }, photoUrl }: { item: OrderTotal; photoUrl: string | null }) {
  return (
    <>
      <ItemRow
        photoUrl={photoUrl}
        name={name}
        end={
          <span className="text-[15px] font-semibold">
            {t("orders.kgOfOffered", { ordered: orderedKg, offered: formatKg(offeredKg) })}
          </span>
        }
      />
      <ProgressBar value={orderedKg} max={offeredKg} label={name} />
    </>
  );
}
