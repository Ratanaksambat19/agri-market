"use client";

import { useState } from "react";
import type { SaleDetail } from "@agri/api";
import { formatKg, formatRelativeDay, formatRiel, formatTime } from "@agri/shared";
import { Card, ClockIcon, Notice, ProgressBar, PullToRefresh, Row, ScreenLayout, StatusChip } from "@agri/ui";
import { ActionButton, ActionLink } from "@/access";
import { SaleItems } from "@/components/SaleItems";
import { ClosingTimeSheet } from "@/features/closing/ClosingTimeSheet";
import { t } from "@/lib/i18n";
import { saleDays } from "@/lib/saleDays";
import { useSaleRefresh } from "./useSaleRefresh";

export function OpenSale({ sale }: { sale: SaleDetail }) {
  const { number, status, channelPost, orderedKg, offeredKg, closesAt, buyerCount, points } = sale;
  const [changing, setChanging] = useState(false);
  const { now, isOver, refresh } = useSaleRefresh(sale);
  return (
    <ScreenLayout title={sale.name} subtitle={`${number}, ${saleDays(sale)}`} back="/sales">
      <PullToRefresh onRefresh={refresh}>
        <div className="flex flex-col gap-3">
          {channelPost === "failed" && <Notice tone="warning">{t("saleOpen.postFailed")}</Notice>}

          <Card className="flex flex-col gap-2.5 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-x-2.5 gap-y-1">
              <StatusChip kind="sale" status={status} />
              {channelPost === "sent" && <p className="text-sm leading-5.5 text-muted">{t("saleOpen.posted")}</p>}
              {channelPost === "pending" && <p className="text-sm leading-5.5 text-muted">{t("saleOpen.posting")}</p>}
            </div>
            <p className="flex flex-wrap items-center gap-x-2.5">
              <span className="text-[32px] leading-12 font-bold">{formatKg(orderedKg)}</span>{" "}
              <span className="text-muted">{t("saleOpen.ofOffered", { offered: formatKg(offeredKg) })}</span>
            </p>
            <ProgressBar label={t("saleOpen.orderedBar")} value={orderedKg} max={offeredKg} />
            <ActionLink action="orders.view" status={status} href={`/sales/${number}/orders`}>{t("saleOpen.seeOrders")}</ActionLink>
          </Card>

          {/* With very large text, the button goes below. */}
          <Card className="flex flex-wrap items-center gap-2.5 p-3.5">
            <ClockIcon className="size-5.5 text-muted" />
            <div className="min-w-0 flex-auto">
              <p className="text-[15px] leading-6">{t("saleOpen.closes")}</p>
              <p className="text-[17px] leading-6.5 font-bold">
                {t("time.dayAndTime", { day: formatRelativeDay(closesAt, now), time: formatTime(closesAt) })}
              </p>
            </div>
            {/* After the closing time the server takes no new one. The closed screen comes in a moment. */}
            {isOver ? (
              <p className="shrink-0 text-sm text-muted">{t("saleOpen.closing")}</p>
            ) : (
              <div className="shrink-0">
                <ActionButton action="sales.setClosing" status={status} variant="secondary" onClick={() => setChanging(true)}>
                  {t("saleOpen.changeTime")}
                </ActionButton>
              </div>
            )}
          </Card>

          <div className="grid grid-cols-[1fr_1.7fr] gap-2.5">
            <Figure value={String(buyerCount)} label={t("saleOpen.buyers", { count: buyerCount })} />
            <Figure value={formatRiel(sale.totalAmount)} label={t("saleOpen.total")} />
          </div>

          <SaleItems sale={sale} />

          <Card className="flex flex-col gap-1.5 p-3.5">
            <h2 className="font-bold">{t("saleOpen.byPoint")}</h2>
            <div className="flex flex-col gap-1.5 text-[15px]">
              {/* Only points with orders are here. */}
              {points.length === 0 && <p className="text-muted">{t("saleOpen.noOrders")}</p>}
              {points.map((point) => (
                <Row key={point.id} label={point.name} value={t("saleOpen.pointBuyers", { count: point.buyerCount })} />
              ))}
            </div>
          </Card>
        </div>
      </PullToRefresh>
      <ClosingTimeSheet open={changing} sale={sale} onClose={() => setChanging(false)} />
    </ScreenLayout>
  );
}

function Figure({ value, label }: { value: string; label: string }) {
  return (
    <Card className="min-w-0 p-3.5">
      <p className="text-xl leading-7.5 font-bold break-words">{value}</p>
      <p className="text-sm leading-5.5 text-muted">{label}</p>
    </Card>
  );
}
