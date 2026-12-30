import { useLayoutEffect, useRef } from "react";
import type { BuyerSale } from "@agri/api";
import { daysBetween, formatShortDay, formatTime } from "@agri/shared";
import { ClockIcon, Message, Notice, Skeleton } from "@agri/ui";
import { useBasket } from "@/features/basket/store";
import { SaleCard, stillOpen } from "@/features/sales/SaleCard";
import { t } from "@/lib/i18n";
import { useOpenSales } from "@/queries/sales";

/** `hadChosen`: the sale closed before the buyer put the chosen goods in the basket. */
export function ClosedSale({ sale, now, hadChosen }: { sale: BuyerSale; now: number; hadChosen: boolean }) {
  const { number, closesAt } = sale;
  const query = useOpenSales();
  const others = query.data && stillOpen(query.data, now).filter((other) => other.number !== number);
  const basket = useBasket();

  // The buyer can have scrolled down in the goods when the sale closes. Only then, not when a kept screen comes back.
  const top = useRef<HTMLDivElement>(null);
  const shown = useRef(false);
  useLayoutEffect(() => {
    if (!shown.current) top.current?.closest("main")?.scrollTo(0, 0);
    shown.current = true;
  }, []);

  const time = formatTime(closesAt);
  const text = [
    daysBetween(closesAt, now) === 0 ? t("sale.closedToday", { time }) : t("sale.closedEarlier", { day: formatShortDay(closesAt), time }),
    // Nothing about other sales while that is not known.
    others && (others.length > 0 ? t("sale.othersOpen") : t("sale.noOthers")),
  ];
  const wasInBasket = number in basket;
  const hasOthers = Object.keys(basket).some((one) => one !== number);
  return (
    <div ref={top}>
      <Message icon={<ClockIcon className="size-14" />} title={t("sale.closedTitle")} text={text.filter(Boolean).join(" ")} />
      <div className="flex flex-col gap-3">
        {(wasInBasket || hadChosen) && (
          <Notice tone="warning">
            <p>{wasInBasket ? t("sale.basketClosed") : t("sale.notAdded")}</p>
            {hasOthers && <p>{t("sale.othersStay")}</p>}
          </Notice>
        )}
        {others?.map((other) => <SaleCard key={other.number} sale={other} />)}
        {query.isLoading && <Skeleton blocks={["h-65.5"]} />}
      </div>
    </div>
  );
}
