"use client";

import { useQueryClient } from "@tanstack/react-query";
import type { SaleDetail } from "@agri/api";
import { formatKg, formatTime } from "@agri/shared";
import { PullToRefresh, ScreenLayout, SegmentedTabs, StatusChip, useTabParam } from "@agri/ui";
import { useAccess } from "@/access";
import { ExportButtons } from "@/components/ExportButtons";
import { t } from "@/lib/i18n";
import { keys } from "@/queries/keys";
import { ByBuyer } from "./ByBuyer";
import { ByItem } from "./ByItem";

/** The orders of one sale, by item and by buyer. Also while the sale is open, and then the numbers still change. */
export function OrdersScreen({ sale }: { sale: SaleDetail }) {
  const [tab, setTab] = useTabParam("tab", ["item", "buyer"]);
  const client = useQueryClient();
  const isOpen = sale.status === "open";
  const canExport = useAccess().can("orders.export", { status: sale.status }) && sale.orderCount > 0;

  // Loads only what is on screen. The other tab loads again when it opens.
  const refresh = () =>
    Promise.all(
      [keys.sale(sale.number), keys.orderTotals(sale.number), keys.saleOrders(sale.number)].map((queryKey) =>
        client.invalidateQueries({ queryKey }),
      ),
    );

  return (
    <ScreenLayout
      title={t("orders.title")}
      subtitle={`${sale.name}, ${sale.number}`}
      back={`/sales/${sale.number}`}
      // Below the list, because the end of a long list is far away.
      bottom={
        (isOpen || canExport) && (
          <>
            {isOpen && <p className="text-sm/normal text-muted">{t("orders.notFinal", { time: formatTime(sale.closesAt) })}</p>}
            {canExport && <ExportButtons sale={sale} list={{ type: "ORDERS" }} />}
          </>
        )
      }
    >
      <PullToRefresh onRefresh={refresh}>
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-x-2.5 gap-y-1">
            <StatusChip kind="sale" status={sale.status} />
            <p className="text-[15px] font-semibold">
              {t("orders.kgAndBuyers", { kg: formatKg(sale.orderedKg), buyers: t("orders.buyers", { count: sale.buyerCount }) })}
            </p>
          </div>
          <SegmentedTabs
            label={t("orders.title")}
            value={tab}
            onChange={setTab}
            tabs={[
              { value: "item", label: t("orders.byItem") },
              { value: "buyer", label: t("orders.byBuyer") },
            ]}
          />
          {tab === "item" ? <ByItem sale={sale} /> : <ByBuyer sale={sale} />}
        </div>
      </PullToRefresh>
    </ScreenLayout>
  );
}
