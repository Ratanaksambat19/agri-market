"use client";

import { useLayoutEffect, useRef } from "react";
import type { BasketChange, BuyerSale } from "@agri/api";
import { formatKg, formatTime } from "@agri/shared";
import { Notice } from "@agri/ui";
import { t } from "@/lib/i18n";
import { useSalesByNumber } from "@/queries/sales";

interface Props {
  changes: BasketChange[];
  /** The sales that still have a card. */
  shown: string[];
  /** Goods went that the server does not know any more, so nobody can say which. */
  hasUnknown: boolean;
  /** The buyer pressed Order, and has to press it again. */
  orderAgain: boolean;
}

/** What changed in the basket without the buyer, above the goods. */
export function BasketNotice({ changes, shown, hasUnknown, orderAgain }: Props) {
  // A change has no names, and its sale may not be in the basket any more.
  const sales = useSalesByNumber([...new Set(changes.map(({ saleNumber }) => saleNumber))]);
  const lines = changes.flatMap((change) => {
    const sale = sales.data?.find(({ number }) => number === change.saleNumber);
    return (sale && describe(change, sale, shown)) ?? [];
  });

  if (hasUnknown) lines.push(t("basketGoods.unknown"));

  // The buyer can have scrolled down to the form. Only for something new, not when a kept screen comes back.
  const box = useRef<HTMLDivElement>(null);
  const seen = useRef("");
  const news = lines.join("\n");
  useLayoutEffect(() => {
    if (news && news !== seen.current) box.current?.closest("main")?.scrollTo(0, 0);
    seen.current = news;
  }, [news]);

  if (lines.length === 0) return null;
  const onlyClosed = !hasUnknown && changes.every(({ reason }) => reason === "SALE_CLOSED");
  const closedHere = changes.map(({ saleNumber }) => saleNumber);
  return (
    <div ref={box} className="mb-3">
      <Notice tone="warning" title={hasUnknown ? t("basketGoods.changedTitle") : title(changes)}>
        {lines.map((line) => <p key={line}>{line}</p>)}
        {onlyClosed && shown.some((number) => !closedHere.includes(number)) && <p>{t("basketGoods.othersStay")}</p>}
        {orderAgain && !onlyClosed && shown.length > 0 && <p>{t("basketGoods.orderAgain")}</p>}
      </Notice>
    </div>
  );
}

function describe(change: BasketChange, sale: BuyerSale, shown: string[]): string | undefined {
  if (change.reason === "SALE_CLOSED") {
    return shown.includes(sale.number)
      ? t("basketGoods.closedKept", { sale: sale.name })
      : t("basketGoods.closedTaken", { sale: sale.name, time: formatTime(sale.closesAt) });
  }
  const product = sale.items.find(({ id }) => id === change.saleItemId)?.name;
  // The same product can be in two sales, so the sale is named too.
  if (!product) return undefined;
  return change.leftKg === 0
    ? t("basketGoods.ranOut", { product, sale: sale.name })
    : t("basketGoods.lowered", { product, sale: sale.name, left: formatKg(change.leftKg), wanted: formatKg(change.wantedKg) });
}

function title(changes: BasketChange[]): string {
  if (changes.every((change) => change.reason === "NOT_ENOUGH_LEFT" && change.leftKg === 0)) return t("basketGoods.ranOutTitle");
  if (changes.length === 1 && changes[0].reason === "SALE_CLOSED") return t("basketGoods.closedTitle");
  return t("basketGoods.changedTitle");
}
