"use client";

import { useParams, usePathname, useSearchParams } from "next/navigation";
import { useState } from "react";
import type { BuyerOrder, BuyerOrderPart } from "@agri/api";
import { formatKg, formatRiel, formatTime } from "@agri/shared";
import { Card, CheckIcon, GO_BACK, Notice, PullToRefresh, QueryState, Row, StatusChip } from "@agri/ui";
import { ActionLink } from "@/access";
import { notFound } from "@/components/notFound";
import { Screen } from "@/components/Screen";
import { t } from "@/lib/i18n";
import { useOrder } from "@/queries/orders";
import { PointCard } from "./PointCard";
import { Steps } from "./Steps";

export function OrderScreen() {
  // Only the first one. While Next.js keeps this screen hidden, useParams gives the address of the next page.
  const params = useParams<{ number: string }>();
  const [number] = useState(params.number);
  // The kept screen also comes back for the same order without "?placed=1", so this follows its own address only.
  const pathname = usePathname();
  const current = useSearchParams().toString();
  const [address, setAddress] = useState(current);
  if (pathname === `/orders/${number}` && current !== address) setAddress(current);
  const search = new URLSearchParams(address);
  const earlier = search.get("earlier");
  const query = useOrder(number);
  const order = query.data;
  // Old news once the goods arrive.
  const isNew = search.get("placed") === "1" && (!order || order.status === "ordered");

  return (
    <Screen
      title={t(isNew ? "order.ordered" : "order.details")}
      subtitle={order ? fromSales(order) : t("app.miniService")}
      back={isNew ? "/sales" : "/orders"}
      backIcon={isNew ? "close" : "back"}
      bottom={
        order && (
          <>
            <ActionLink action="order.pickupCode" status={order.status} href={`/orders/${number}/pickup`}>
              {t("order.showCode")}
            </ActionLink>
            {order.status !== "partly_ready" && (
              <ActionLink action="order.view" href="/orders" {...GO_BACK} variant={isNew ? "primary" : "secondary"}>
                {t("order.viewOrders")}
              </ActionLink>
            )}
          </>
        )
      }
    >
      <PullToRefresh onRefresh={() => query.refetch()}>
        <QueryState query={query} notFound={notFound(t("app.notFound.order"))} skeleton={["h-15", "h-19", "h-45", "h-36"]}>
          {(data) => (
            <div className="flex flex-col gap-3">
              {isNew && earlier !== null && <Notice tone="warning"><p>{earlierText(data, earlier.split("."))}</p></Notice>}
              {isNew ? <PlacedHeading order={data} /> : <Heading order={data} />}
              <PointCard order={data} />
              <Steps order={data} />
              {data.parts.map((part) => <PartCard key={part.saleNumber} part={part} />)}
              {data.status === "partly_ready" && <p className="text-sm/normal text-muted">{t("order.partlyReady")}</p>}
            </div>
          )}
        </QueryState>
      </PullToRefresh>
    </Screen>
  );
}

const fromSales = ({ parts }: BuyerOrder) =>
  parts.length === 1 ? parts[0].saleName : t("order.fromSales", { count: parts.length });

function PlacedHeading({ order: { number, totalKg, totalAmount } }: { order: BuyerOrder }) {
  return (
    <div className="mt-2.5 mb-1 flex flex-col items-center text-center">
      <span className="flex size-16 items-center justify-center rounded-full bg-ready text-white">
        <CheckIcon className="size-8" />
      </span>
      <h2 className="mt-2.5 text-2xl leading-9 font-bold">{t("order.placedTitle")}</h2>
      <p className="mt-1 text-muted">{t("order.summary", { number, kg: formatKg(totalKg) })}</p>
      <p className="mt-1 font-semibold">{t("order.payLater", { total: formatRiel(totalAmount) })}</p>
    </div>
  );
}

function Heading({ order }: { order: BuyerOrder }) {
  const { number, status, totalKg, totalAmount, readyKg, readyAmount } = order;
  // Also when the other goods were paid for on an earlier visit.
  const isPart = readyKg > 0 && readyKg < totalKg;
  return (
    <div className="mb-1 flex items-start justify-between gap-3">
      <div className="min-w-0 break-words">
        <h2 className="text-2xl leading-9 font-bold">{t("order.heading", { number })}</h2>
        <p className="text-muted">
          {isPart
            ? t("order.readyNow", { kg: formatKg(readyKg), total: formatRiel(readyAmount) })
            : t("order.amounts", { kg: formatKg(totalKg), total: formatRiel(totalAmount) })}
        </p>
      </div>
      {status !== "partly_ready" && <span className="mt-1.5 shrink-0"><StatusChip kind="order" status={status} /></span>}
    </div>
  );
}

function PartCard({ part }: { part: BuyerOrderPart }) {
  return (
    <Card className="flex flex-col gap-1.5 p-3.5">
      <div className="flex items-start justify-between gap-3">
        <h2 className="min-w-0 text-[17px] leading-6.5 font-bold break-words">{part.saleName}</h2>
        <span className="shrink-0"><StatusChip kind="order" status={part.status} /></span>
      </div>
      {part.lines.map(({ saleItemId, name, kg, amount }) => (
        <Row key={saleItemId} label={t("order.line", { product: name, kg: formatKg(kg) })} value={formatRiel(amount)} />
      ))}
    </Card>
  );
}

/** An earlier press made this order, and its answer was lost. `notSent` is what the buyer changed after that. */
function earlierText({ placedAt }: BuyerOrder, notSent: string[]): string {
  return [
    t("order.placedEarlier", { time: formatTime(placedAt) }),
    notSent.includes("goods") && t("order.goodsNotSent"),
    notSent.includes("point") && t("order.pointNotSent"),
    notSent.includes("phone") && t("order.phoneNotSent"),
  ].filter(Boolean).join(" ");
}
