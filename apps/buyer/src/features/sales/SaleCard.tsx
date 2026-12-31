"use client";

import type { BuyerSale } from "@agri/api";
import { formatDayNumbers, formatKg, formatTime, formatTimeLeft, toMs, useNow } from "@agri/shared";
import { Card, Chip, ProductPicture, Row } from "@agri/ui";
import { ActionLink } from "@/access";
import { t } from "@/lib/i18n";

/** The sales a buyer can still order from, the one that closes first on top. `now` is 0 in the first render: then all of them. */
export const stillOpen = (sales: BuyerSale[], now: number): BuyerSale[] =>
  sales
    .filter(({ isOpen, closesAt }) => isOpen && now < toMs(closesAt))
    .sort((a, b) => toMs(a.closesAt) - toMs(b.closesAt));

/** An open sale, in the list and below the message of a closed one. */
export function SaleCard({ sale }: { sale: BuyerSale }) {
  const { number, name, province, closesAt, items } = sale;
  const now = useNow(60_000);
  return (
    // A tap anywhere on the card opens the sale: the link at the bottom reaches over all of it.
    <Card className="relative flex flex-col gap-3 p-3.5 [&>a]:after:absolute [&>a]:after:inset-0 [&>a]:after:rounded-card">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        {/* With very large text, the time goes below the name. */}
        <div className="min-w-0 flex-1 basis-36 break-words">
          <h2 className="text-lg leading-6 font-bold">{name}</h2>
          <p className="text-[15px] leading-5 text-muted">{t("salesList.fromProvince", { province })}</p>
        </div>
        <div className="flex shrink-0 flex-col items-end">
          <Chip tone="waiting">{t("salesList.closes", { time: formatTime(closesAt) })}</Chip>
          {now > 0 && <p className="text-[13px] leading-5 text-muted">{formatTimeLeft(toMs(closesAt) - now)}</p>}
        </div>
      </div>
      <div role="img" aria-label={items.map((item) => item.name).join(", ")} className="flex flex-wrap gap-[7px]">
        {items.map((item) => <ProductPicture key={item.id} photoUrl={item.photoUrl} />)}
      </div>
      <Row label={t("salesList.pickup")} value={formatDayNumbers(sale.pickupDate)} />
      <Row label={t("salesList.available")} value={formatKg(items.reduce((sum, { leftKg }) => sum + leftKg, 0))} />
      {/* The name tells the links apart for a screen reader. */}
      <ActionLink action="sales.view" href={`/sales/${number}`} aria-label={`${t("salesList.view")}, ${name}`}>
        {t("salesList.view")}
      </ActionLink>
    </Card>
  );
}
