"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import type { DeliveryDetail, PackLine, PaymentMethod, PickupRow } from "@agri/api";
import { formatRiel } from "@agri/shared";
import {
  AlertIcon, BackIcon, Button, Card, Chip, CodeIcon, ListIcon, matches, Message, PullToRefresh, QueryState, ScreenLayout, SearchField, SearchIcon, StatusChip,
} from "@agri/ui";
import { ActionButton, ActionLink, useAccess } from "@/access";
import { explain, isFinal } from "@/features/handover/handoverErrors";
import { ScanSheet } from "@/features/scan/ScanSheet";
import { t } from "@/lib/i18n";
import { keys } from "@/queries/keys";
import { useSortingList } from "@/queries/orders";
import { useOrderGoods, usePickupList } from "@/queries/pickup";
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
      [keys.pickupList(saleNumber, point.id), keys.delivery(saleNumber, point.id), keys.orderGoods(point.id)].map((queryKey) =>
        client.invalidateQueries({ queryKey }),
      ),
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
              <ActionButton action="pickup.scan" pointId={point.id} icon={<CodeIcon />} onClick={() => setScanning(true)}>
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

function Order({ row, delivery }: { row: PickupRow; delivery: DeliveryDetail }) {
  const { point, status } = delivery;
  const { orderNumber, buyerName } = row;
  const waits = isWaiting(row);
  const { can } = useAccess();
  // A handover is refused once the order is paid. Then only the sorting list has the goods, and not everyone may see it.
  const opens = waits || can("orders.sort", { status });
  const [open, setOpen] = useState(false);
  const about = (
    <>
      {/* Keeps its place when the row does not open, so all names are in line. */}
      <BackIcon className={`mt-1 size-4 text-muted transition-transform ${open ? "rotate-270" : "rotate-180"} ${opens ? "" : "invisible"}`} />
      <span className="min-w-0 break-words">
        <span className="block font-semibold">{orderNumber} {buyerName}</span>
        <span className="block text-sm/normal text-muted">{detail(row)}</span>
      </span>
    </>
  );
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2.5 gap-y-2">
      {opens ? (
        <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex min-h-12 items-start gap-1.5 text-left">
          {about}
        </button>
      ) : (
        <div className="flex min-h-12 items-start gap-1.5">{about}</div>
      )}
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
      ) : isCollected(row) ? (
        // Green here: for the staff a paid order is a good one. Buyers see it in grey, because it is over.
        <Chip tone="ready">{t("status.order.paid")}</Chip>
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
      {opens && open && (
        <div className="col-span-2 ml-2 border-l-2 border-line pl-3 text-[15px]">
          {waits ? <Goods pointId={point.id} orderNumber={orderNumber} /> : <CollectedGoods delivery={delivery} orderNumber={orderNumber} />}
        </div>
      )}
    </li>
  );
}

/** Everything the buyer gets now, also from other sales, because it is handed over together. */
function Goods({ pointId, orderNumber }: { pointId: string; orderNumber: string }) {
  const goods = useOrderGoods(pointId, orderNumber);
  // Someone else was first, and the list does not know it yet.
  if (isFinal(goods.error)) return <p className="text-sm/normal text-muted">{explain(goods.error, false).title}</p>;
  return (
    <QueryState query={goods} skeleton={["h-16"]}>
      {({ parts }) => (
        <div className="flex flex-col gap-2.5">
          {parts.map(({ id, saleName, lines }) => (
            <div key={id}>
              {/* With one sale, it is the title of the screen. */}
              {parts.length > 1 && <h3 className="font-semibold break-words">{saleName}</h3>}
              {/* 1 kg is 1 pack. */}
              <Lines lines={lines.map(({ name, kg }) => ({ name, packs: kg }))} />
            </div>
          ))}
        </div>
      )}
    </QueryState>
  );
}

/** Only the goods from this sale. That is also what the row counts. */
function CollectedGoods({ delivery: { saleNumber, point, status }, orderNumber }: { delivery: DeliveryDetail; orderNumber: string }) {
  const sorting = useSortingList({ number: saleNumber, status });
  return (
    <QueryState query={sorting} skeleton={["h-16"]}>
      {({ points }) => {
        const buyers = points.find(({ id }) => id === point.id)?.buyers;
        return <Lines lines={buyers?.find((buyer) => buyer.orderNumber === orderNumber)?.lines ?? []} />;
      }}
    </QueryState>
  );
}

function Lines({ lines }: { lines: PackLine[] }) {
  return (
    <ul>
      {lines.map(({ name, packs }, index) => (
        <li key={index} className="flex justify-between gap-2.5 py-0.5">
          <span className="min-w-0 break-words">{name}</span>
          <span className="shrink-0">{t("pickup.packs", { count: packs })}</span>
        </li>
      ))}
    </ul>
  );
}

function detail({ packs, amount, method }: PickupRow): string {
  const values = { packs: t("pickup.packs", { count: packs }), amount: formatRiel(amount) };
  return method ? t("pickup.packsAmountMethod", { ...values, method: methodName(method) }) : t("pickup.packsAndAmount", values);
}

const methodName = (method: PaymentMethod) => (method === "CASH" ? t("pickup.cash") : t("pickup.khqr"));
