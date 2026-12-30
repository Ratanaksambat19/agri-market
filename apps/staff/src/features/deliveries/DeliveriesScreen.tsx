"use client";

import { useState } from "react";
import { daysBetween, formatShortDay, useNow } from "@agri/shared";
import { BoxIcon, Message, Notice, PullToRefresh, QueryState, ScreenLayout } from "@agri/ui";
import { ActionButton, useAccess } from "@/access";
import { ScanSheet } from "@/features/scan/ScanSheet";
import { t } from "@/lib/i18n";
import { useDeliveries, type DeliveryRow } from "@/queries/deliveries";
import { useMe } from "@/queries/me";
import { StaffTabs } from "@/shell/StaffTabs";
import { PointCard } from "./PointCard";
import { SaleCard } from "./SaleCard";

/**
 * Work at the person's own points, and progress at all others. Only the permissions decide, so someone can have both.
 */
export function DeliveriesScreen() {
  const deliveries = useDeliveries();
  const now = useNow(60_000);
  const me = useMe().data;
  const { can } = useAccess();
  const [scan, setScan] = useState({ open: false, pointId: "" });

  const rows = deliveries.data?.filter((row) => isShown(row, now));
  // Someone who may work at every point has no list of their own, so the points of the deliveries count too.
  const points = new Map([...(me?.points ?? []), ...(rows ?? []).map(({ point }) => point)].map((point) => [point.id, point]));
  const own = [...points.values()].filter(({ id }) => can("pickup.scan", { pointId: id }));
  const isOwn = ({ point }: DeliveryRow) => own.some(({ id }) => id === point.id);
  // No point has an empty id, so this is only true for someone who sees every point.
  const seesAll = can("delivery.view", { pointId: "" });
  // Then the whole screen is about that point, and its name is the title.
  const isOnePoint = own.length === 1 && !seesAll;

  return (
    <ScreenLayout
      title={isOnePoint ? t("deliveries.pointTitle", { point: own[0].name }) : t("deliveries.title")}
      subtitle={now ? formatShortDay(now) : undefined}
      tabs={<StaffTabs current="delivery" />}
    >
      <PullToRefresh onRefresh={() => deliveries.refetch()}>
        <div className="flex flex-col gap-3">
          {/* Not inside QueryState: a buyer who waits can be scanned while the list loads, or when it cannot. */}
          {own.map(({ id, name }) => {
            const mine = rows?.filter(({ point }) => point.id === id);
            return (
              <section key={id} className={section}>
                <h2 className={isOnePoint ? "sr-only" : heading}>{t("deliveries.pointTitle", { point: name })}</h2>
                <ActionButton action="pickup.scan" pointId={id} icon={<ScanIcon />} onClick={() => setScan({ open: true, pointId: id })}>
                  {t("deliveries.scan")}
                </ActionButton>
                {mine?.map((row) => <PointCard key={row.saleNumber} delivery={row} />)}
                {/* When there is nothing at all, one large message says it. */}
                {mine?.length === 0 && rows?.length !== 0 && <p className="text-[15px] text-muted">{t("deliveries.empty")}</p>}
              </section>
            );
          })}
          <QueryState query={deliveries} skeleton={["h-48", "h-48"]}>
            {() => {
              const others = (rows ?? []).filter((row) => !isOwn(row));
              const sales = [...new Set(others.map(({ saleNumber }) => saleNumber))];
              return (
                <>
                  {rows?.length === 0 && <Message icon={<BoxIcon className="size-12" />} title={t("deliveries.empty")} />}
                  {others.length > 0 && (
                    <section className={section}>
                      {own.length > 0 && <h2 className={heading}>{t("deliveries.otherPoints")}</h2>}
                      {sales.map((number) => (
                        <SaleCard key={number} rows={others.filter(({ saleNumber }) => saleNumber === number)} />
                      ))}
                    </section>
                  )}
                </>
              );
            }}
          </QueryState>
          {own.length === 0 && deliveries.data && <Notice tone="info">{t("deliveries.lookOnly")}</Notice>}
          {own.length > 0 && !seesAll && <p className="text-sm/normal text-muted">{t("deliveries.ownOnly", { count: own.length })}</p>}
        </div>
      </PullToRefresh>
      <ScanSheet {...scan} onClose={() => setScan({ ...scan, open: false })} />
    </ScreenLayout>
  );
}

const section = "flex flex-col gap-3 not-first:mt-3";
const heading = "text-lg/normal font-bold break-words";

/** Everything that is not finished, and what was finished today. */
const isShown = ({ status, finishedAt }: DeliveryRow, now: number) =>
  status !== "finished" || (finishedAt !== null && daysBetween(finishedAt, now) === 0);

/** A code, as on the canvas. */
function ScanIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2M20 14v6M14 20h2" />
    </svg>
  );
}
