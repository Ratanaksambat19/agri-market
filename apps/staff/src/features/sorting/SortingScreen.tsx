"use client";

import type { SaleDetail, SortingBuyer, SortingPoint } from "@agri/api";
import { Card, ListIcon, Message, PullToRefresh, QueryState, ScreenLayout, SegmentedTabs, useTabParam } from "@agri/ui";
import { useAccess } from "@/access";
import { ExportButtons } from "@/components/ExportButtons";
import { t } from "@/lib/i18n";
import { useSortingList } from "@/queries/orders";

/** What to pack for each buyer. People read it from the table while they pack, so nothing here is smaller than 16 px. */
export function SortingScreen({ sale }: { sale: SaleDetail }) {
  const list = useSortingList(sale);
  const points = list.data?.points ?? [];
  // The first value is the normal one. Without any points, nothing below asks for the tab.
  const [chosen, choose] = useTabParam("point", [points[0]?.id ?? "", ...points.slice(1).map(({ id }) => id)]);
  const point = points.find(({ id }) => id === chosen);
  // Asked here too, because the bar at the bottom would stay without its buttons.
  const canExport = useAccess().can("orders.export", { status: sale.status });

  return (
    <ScreenLayout
      title={t("sorting.title")}
      subtitle={`${sale.name}, ${sale.number}`}
      back={`/sales/${sale.number}`}
      // Always in reach, because the list is long. The key makes new buttons for each point: a message is about its own file.
      bottom={canExport && point && <ExportButtons key={point.id} sale={sale} list={{ type: "SORTING_LIST", pointId: point.id }} />}
    >
      <PullToRefresh onRefresh={() => list.refetch()}>
        <QueryState query={list} skeleton={["h-13", "h-96"]}>
          {() =>
            point ? (
              <div className="flex flex-col gap-3">
                <SegmentedTabs
                  label={t("sorting.points")}
                  value={point.id}
                  onChange={choose}
                  tabs={points.map(({ id, name, buyers }) => ({
                    value: id,
                    label: t("sorting.pointTab", { point: name, count: buyers.length }),
                  }))}
                />
                <p className="text-muted">{t("sorting.help")}</p>
                <Buyers point={point} />
              </div>
            ) : (
              <Message icon={<ListIcon className="size-12" />} title={t("sorting.empty")} text={t("sorting.emptyText")} />
            )
          }
        </QueryState>
      </PullToRefresh>
    </ScreenLayout>
  );
}

function Buyers({ point }: { point: SortingPoint }) {
  return (
    <Card>
      <ul className="flex flex-col divide-y divide-line">
        {point.buyers.map((buyer) => (
          <li key={buyer.orderNumber} className="py-2.5 first:pt-0 last:pb-0">
            <Buyer buyer={buyer} />
          </li>
        ))}
      </ul>
    </Card>
  );
}

function Buyer({ buyer: { orderNumber, buyerName, packs, lines } }: { buyer: SortingBuyer }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0 break-words">
        <p className="font-semibold">{orderNumber} {buyerName}</p>
        <p className="text-muted">
          {lines.map(({ name, packs }, index) => (
            // A number never stands on another line than its item. Only a name that is wider than the screen wraps.
            <span key={index}>
              <span className="inline-block max-w-full">
                {t("sorting.line", { item: name, packs })}
                {index < lines.length - 1 && ","}
              </span>{" "}
            </span>
          ))}
        </p>
      </div>
      <span className="shrink-0 font-semibold">{t("sorting.packs", { count: packs })}</span>
    </div>
  );
}
