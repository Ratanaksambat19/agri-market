"use client";

import { QRCodeSVG } from "qrcode.react";
import type { BuyerOrder } from "@agri/api";
import { formatKg, formatRiel } from "@agri/shared";
import { Card, QueryState, Row, StatusChip, WalletIcon } from "@agri/ui";
import { PointCard } from "@/features/order/PointCard";
import { t } from "@/lib/i18n";
import { usePickupCode } from "@/queries/orders";
import { useScreenOn } from "./useScreenOn";

/** What the buyer holds up at the counter. Only for goods that are ready: the others are paid for on a later visit. */
export function PickupCode({ order }: { order: BuyerOrder }) {
  useScreenOn();
  const query = usePickupCode(order);
  const ready = order.parts.filter(({ status }) => status === "ready_for_pickup");
  const later = order.parts.filter(({ status }) => status === "ordered");
  return (
    <QueryState query={query} skeleton={["h-84", "h-19", "h-19"]}>
      {({ token, orderNumber, readyAmount }) => (
        // There is nothing to press here, so without a tabIndex a keyboard could not scroll to the goods.
        <div role="group" aria-label={t("pickup.title")} tabIndex={0} className="flex flex-col gap-3">
          <Card className="flex flex-col items-center p-3.5 text-center">
            <StatusChip kind="order" status={order.status} />
            <h2 className="my-2 text-5xl leading-14 font-bold tracking-wide">{orderNumber}</h2>
            <QRCodeSVG value={token} size={208} marginSize={1} role="img" title={t("pickup.qrLabel")} />
            <p className="mt-2 font-medium">{t("pickup.show")}</p>
          </Card>
          <Card className="flex flex-wrap items-center gap-x-3.5 gap-y-1 p-3.5">
            <WalletIcon className="size-5.5 text-primary" />
            <div className="min-w-0 flex-auto">
              <p className="font-semibold">{t("pickup.payNow")}</p>
              <p className="text-sm/normal text-muted">{t("pickup.howToPay")}</p>
            </div>
            <p className="ml-auto text-[22px] leading-8 font-bold">{formatRiel(readyAmount)}</p>
          </Card>
          {/* The map is the button at the bottom. */}
          <PointCard order={{ ...order, parts: ready }} withMap={false} />
          <Card className="flex flex-col gap-3 p-3.5">
            {ready.map(({ saleNumber, saleName, lines }) => (
              <section key={saleNumber} aria-label={saleName} className="flex flex-col gap-1.5">
                <h3 className="text-sm/normal break-words text-muted">{saleName}</h3>
                {lines.map(({ saleItemId, name, kg }) => <Row key={saleItemId} label={name} value={formatKg(kg)} />)}
              </section>
            ))}
          </Card>
          {later.length > 0 && (
            <p className="text-sm/normal break-words text-muted">
              {t("pickup.later", { sales: later.map(({ saleName }) => saleName).join(", ") })}
            </p>
          )}
        </div>
      )}
    </QueryState>
  );
}
