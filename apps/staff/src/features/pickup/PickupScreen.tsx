"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import type { DeliveryDetail, PaymentMethod, PickupRow } from "@agri/api";
import { formatRiel } from "@agri/shared";
import {
  AlertIcon, Button, Card, ListIcon, matches, Message, PullToRefresh, QueryState, ScreenLayout, SearchField, SearchIcon, StatusChip,
} from "@agri/ui";
import { ActionButton, ActionLink } from "@/access";
import { ScanSheet } from "@/features/scan/ScanSheet";
import { t } from "@/lib/i18n";
import { keys } from "@/queries/keys";
import { usePickupList } from "@/queries/pickup";
import { inOrder, isCollected, isWaiting } from "./pickupRows";
import { useKeepPlace } from "./useKeepPlace";

/** The orders of one sale at one point, while buyers come to collect them. */
export function PickupScreen({ delivery }: { delivery: DeliveryDetail }) {
  const { saleNumber, saleName, point, status } = delivery;
  const client = useQueryClient();
  const orders = usePickupList(delivery);
  const [scanning, setScanning] = useState(false);
  // Next.js keeps this screen during a handover, so the text is still there afterwards.
  const [search, setSearch] = useState("");

  // The delivery too, because someone else may have finished it.
  const refresh = () =>
    Promise.all(
      [keys.pickupList(saleNumber, point.id), keys.delivery(saleNumber, point.id)].map((queryKey) => client.invalidateQueries({ queryKey })),
    );

  return (
    <ScreenLayout
      title={saleName}
      subtitle={`${saleNumber}, ${point.name}`}
      back="/deliveries"
      // Below the list, because the end of a long list is far away.
      bottom={
        <ActionLink action="pickup.finish" pointId={point.id} status={status} href={`/deliveries/${saleNumber}/${point.id}/finish`} variant="secondary">
          {t("pickup.finish")}
        </ActionLink>
      }
    >
      <PullToRefresh onRefresh={refresh}>
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-x-2.5 gap-y-1">
            <StatusChip kind="delivery" status={status} />
            <p className="text-[15px] font-semibold">
              {t("pickup.collected", {
                // The list changes right after a handover. The delivery only fills in until it is there.
                collected: orders.data?.filter(isCollected).length ?? delivery.ordersCollected,
                total: orders.data?.length ?? delivery.orders,
              })}
            </p>
          </div>
          <div className="flex gap-2.5">
            <div className="min-w-0 flex-1">
              <SearchField label={t("pickup.search")} value={search} onChange={setSearch} />
            </div>
            <div className="shrink-0">
              <ActionButton action="pickup.scan" pointId={point.id} icon={<ScanIcon />} onClick={() => setScanning(true)}>
                {t("pickup.scan")}
              </ActionButton>
            </div>
          </div>
          <QueryState query={orders} skeleton={["h-[500px]"]}>
            {(rows) => <Orders rows={rows} delivery={delivery} search={search} onClear={() => setSearch("")} />}
          </QueryState>
        </div>
      </PullToRefresh>
      <ScanSheet open={scanning} pointId={point.id} onClose={() => setScanning(false)} />
    </ScreenLayout>
  );
}

interface OrdersProps {
  rows: PickupRow[];
  delivery: DeliveryDetail;
  search: string;
  onClear: () => void;
}

function Orders({ rows, delivery, search, onClear }: OrdersProps) {
  const list = useRef<HTMLUListElement>(null);
  useKeepPlace(list, search);
  if (rows.length === 0) return <Message icon={<ListIcon className="size-12" />} title={t("pickup.empty")} />;

  const found = inOrder(rows).filter(({ orderNumber, buyerName }) => matches(`${orderNumber} ${buyerName}`, search));
  if (found.length === 0) {
    return (
      <Message icon={<SearchIcon className="size-12" />} title={t("pickup.noMatch")}>
        <Button variant="secondary" onClick={onClear}>{t("common.clearSearch")}</Button>
      </Message>
    );
  }
  return (
    <Card>
      {/* "relative", so the place of a row is counted from the list. See useKeepPlace, also for the key. */}
      <ul ref={list} aria-label={t("pickup.title")} className="relative flex flex-col gap-3 [overflow-anchor:none]">
        {found.map((row) => <Order key={`${row.orderNumber} ${row.status}`} row={row} delivery={delivery} />)}
      </ul>
    </Card>
  );
}

function Order({ row, delivery: { point, status } }: { row: PickupRow; delivery: DeliveryDetail }) {
  const { orderNumber, buyerName } = row;
  const waits = isWaiting(row);
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2.5 gap-y-2">
      <div className="min-h-12 break-words">
        <p className="font-semibold">{orderNumber} {buyerName}</p>
        <p className="text-sm/normal text-muted">{detail(row)}</p>
      </div>
      {waits ? (
        <div className="min-w-26">
          <ActionLink
            action="pickup.handover"
            pointId={point.id}
            status={status}
            href={`/handover/${point.id}/${orderNumber}`}
            aria-label={`${t("pickup.handOver")} ${orderNumber} ${buyerName}`}
          >
            {t("pickup.handOver")}
          </ActionLink>
        </div>
      ) : (
        <StatusChip kind="order" status={row.status} />
      )}
      {/* After the buyer has come, nobody needs to call any more. */}
      {waits && row.messageFailed && (
        <>
          <p className="flex items-center gap-1.5 text-sm/normal font-medium text-waiting">
            <AlertIcon className="size-4" />
            <span className="min-w-0 break-words">{t("pickup.messageFailed")}</span>
          </p>
          {row.phone && (
            <ActionLink
              action="pickup.finish"
              pointId={point.id}
              status={status}
              variant="secondary"
              href={`tel:${row.phone.replace(/\s/g, "")}`}
              aria-label={`${t("pickup.call")} ${buyerName}`}
            >
              {t("pickup.call")}
            </ActionLink>
          )}
        </>
      )}
    </li>
  );
}

function detail({ packs, amount, method }: PickupRow): string {
  const values = { packs: t("pickup.packs", { count: packs }), amount: formatRiel(amount) };
  return method ? t("pickup.packsAmountMethod", { ...values, method: methodName(method) }) : t("pickup.packsAndAmount", values);
}

const methodName = (method: PaymentMethod) => (method === "CASH" ? t("pickup.cash") : t("pickup.khqr"));

function ScanIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2M20 14v6M14 20h2" />
    </svg>
  );
}
