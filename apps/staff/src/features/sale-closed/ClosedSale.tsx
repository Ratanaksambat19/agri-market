"use client";

import { useQueryClient } from "@tanstack/react-query";
import type { SaleDetail } from "@agri/api";
import { formatKg, formatRiel } from "@agri/shared";
import { Card, ItemRow, ListIcon, Message, PullToRefresh, Row, ScreenLayout, StatusChip } from "@agri/ui";
import { ActionLink, Can } from "@/access";
import { ExportButtons } from "@/components/ExportButtons";
import { SaleItems } from "@/components/SaleItems";
import { t } from "@/lib/i18n";
import { itemName } from "@/lib/itemName";
import { saleDays } from "@/lib/saleDays";
import { keys } from "@/queries/keys";
import { PointsCard } from "./PointsCard";

/** For a closed sale, whatever step its deliveries are at, and for a completed one. */
export function ClosedSale({ sale }: { sale: SaleDetail }) {
  const client = useQueryClient();
  const isCompleted = sale.status === "completed";
  const buyers = t("saleClosed.buyers", { count: sale.buyerCount });

  const refresh = () =>
    Promise.all([keys.sale(sale.number), keys.delivery(sale.number)].map((queryKey) => client.invalidateQueries({ queryKey })));

  return (
    <ScreenLayout title={sale.name} subtitle={`${sale.number}, ${saleDays(sale)}`} back="/sales">
      <PullToRefresh onRefresh={refresh}>
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-x-2.5 gap-y-1">
            <StatusChip kind="sale" status={sale.status} />
            {sale.orderCount > 0 && (
              <p className="text-[15px] font-semibold">
                {/* The card of a completed sale starts with the kg. */}
                {isCompleted ? buyers : t("saleClosed.kgAndBuyers", { kg: formatKg(sale.orderedKg), buyers })}
              </p>
            )}
          </div>
          {sale.orderCount === 0 ? (
            <>
              <Message icon={<ListIcon className="size-12" />} title={t("saleClosed.noOrders")} text={t("saleClosed.noOrdersText")} />
              <SaleItems sale={sale} />
            </>
          ) : (
            <>
              {isCompleted ? (
                <>
                  <ResultCard sale={sale} />
                  <SaleItems sale={sale} />
                </>
              ) : (
                <>
                  <ProvinceCard sale={sale} />
                  <ValueCard sale={sale} />
                </>
              )}
              <PointsCard sale={sale} />
            </>
          )}
        </div>
      </PullToRefresh>
    </ScreenLayout>
  );
}

const card = "flex flex-col gap-2.5 p-3.5";

function ProvinceCard({ sale }: { sale: SaleDetail }) {
  return (
    <Card className={card}>
      <div>
        <h2 className="text-[17px] font-bold">{t("saleClosed.toProvince")}</h2>
        <Can action="orders.export" status={sale.status}>
          <p className="text-sm/normal text-muted">{t("saleClosed.toProvinceText", { province: sale.province.name })}</p>
        </Can>
      </div>
      {sale.items.map((item) => (
        <ItemRow
          key={item.id}
          photoUrl={item.photoUrl}
          name={itemName(item)}
          end={<span className="font-semibold">{formatKg(item.orderedKg)}</span>}
        />
      ))}
      <div className="border-t border-line pt-2.5">
        <Row label={t("saleClosed.total")} value={formatKg(sale.orderedKg)} />
      </div>
      <ExportButtons sale={sale} list={{ type: "PROVINCE_TOTAL" }} />
    </Card>
  );
}

function ValueCard({ sale }: { sale: SaleDetail }) {
  return (
    <Card className={card}>
      <div>
        <Row label={t("saleClosed.totalAmount")} value={formatRiel(sale.totalAmount)} />
        <p className="text-sm/normal text-muted">{t("saleClosed.paidOnPickup")}</p>
      </div>
      <OrderLinks sale={sale} />
    </Card>
  );
}

/** How a completed sale ended. */
function ResultCard({ sale }: { sale: SaleDetail }) {
  return (
    <Card className={card}>
      <Row label={t("saleClosed.totalKg")} value={formatKg(sale.orderedKg)} />
      <Row label={t("saleClosed.allOrders")} value={sale.orderCount} />
      <Row label={t("saleClosed.notCollected")} value={sale.orderCount - sale.collectedCount} />
      <Row label={t("saleClosed.totalAmount")} value={formatRiel(sale.totalAmount)} />
      <OrderLinks sale={sale} />
    </Card>
  );
}

function OrderLinks({ sale: { number, status } }: { sale: SaleDetail }) {
  return (
    <>
      <ActionLink action="orders.sort" status={status} href={`/sales/${number}/sorting`} variant="secondary">
        {t("sorting.title")}
      </ActionLink>
      <ActionLink action="orders.view" status={status} href={`/sales/${number}/orders`} variant="secondary">
        {t("saleClosed.seeOrders")}
      </ActionLink>
    </>
  );
}
