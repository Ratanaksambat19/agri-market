"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import type { BasketChange } from "@agri/api";
import { toMs, useNow } from "@agri/shared";
import { PullToRefresh, QueryState } from "@agri/ui";
import { notFound } from "@/components/notFound";
import { Screen } from "@/components/Screen";
import { CheckoutForm } from "@/features/checkout/CheckoutForm";
import { t } from "@/lib/i18n";
import { useSalesByNumber } from "@/queries/sales";
import { BasketGoods } from "./BasketGoods";
import { BasketNotice } from "./BasketNotice";
import { EmptyBasket } from "./EmptyBasket";
import { findLowered, keepLowered, useTookUnknown, withLowered } from "./left";
import { basketGroups, forgetChanges, removeUnknown, useBasket, useBasketChanges, type BasketGroup } from "./store";

const MINUTE = 60_000;

/** Only puts the parts together. The goods and the order form belong to their own tasks. */
export function BasketScreen() {
  const basket = useBasket();
  const refused = useBasketChanges();
  const numbers = Object.keys(basket);
  const sales = useSalesByNumber(numbers);
  const now = useNow(MINUTE);
  // While an order is on its way, the goods stay as they were sent. The kg left already count that order.
  const [sent, setSent] = useState<{ groups: BasketGroup[]; changes: BasketChange[] } | null>(null);

  // Closed at its closing time, not some seconds later when the next answer says so. Every part sees the same.
  const current = sales.data?.map((sale) => (now >= toMs(sale.closesAt) ? { ...sale, isOpen: false } : sale)) ?? [];
  const lowered = findLowered(basket, current);
  const live = basketGroups(withLowered(basket, lowered), current).groups;
  const closed = live.flatMap(({ sale }): BasketChange[] => (sale.isOpen ? [] : [{ reason: "SALE_CLOSED", saleNumber: sale.number }]));
  const { groups, changes } = sent ?? { groups: live, changes: [...refused, ...lowered, ...closed] };

  // They have no card, but the server would refuse the whole order because of them.
  const hasUnknown = useTookUnknown();
  const loaded = sales.data;
  const loadedFor = numbers.join();
  useEffect(() => {
    // When this kept screen comes back, its sales can be older than the basket. A sale that was just added is not unknown.
    if (!loaded || Object.keys(useBasket.getState()).join() !== loadedFor) return;
    if (removeUnknown(loaded)) useTookUnknown.setState(true);
  }, [loaded, loadedFor]);

  // The buyer has read the notice. Next time the basket is simply what it shows now.
  const leave = useEffectEvent(() => {
    keepLowered(lowered);
    forgetChanges();
    useTookUnknown.setState(false);
  });
  const leaving = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => {
    clearTimeout(leaving.current);
    return () => {
      // Later, because in development React takes each effect away once and brings it back at once.
      leaving.current = setTimeout(() => leave());
    };
  }, []);

  function subtitle(): string {
    if (groups.length === 0) return t("app.miniService");
    return groups.length === 1 ? groups[0].sale.name : t("basketGoods.fromSales", { count: groups.length });
  }

  return (
    <Screen title={t("basketGoods.title")} subtitle={subtitle()} back="/sales">
      <PullToRefresh onRefresh={() => sales.refetch()}>
        <BasketNotice
          changes={changes}
          shown={groups.map(({ sale }) => sale.number)}
          hasUnknown={hasUnknown}
          orderAgain={refused.length > 0}
        />
        {numbers.length === 0 ? (
          <EmptyBasket />
        ) : (
          <QueryState query={sales} notFound={notFound(t("app.notFound.sale"))} skeleton={["h-80", "h-16", "h-16", "h-12"]}>
            {() =>
              groups.length === 0 ? (
                <EmptyBasket />
              ) : (
                <>
                  <BasketGoods groups={groups} locked={sent !== null} />
                  <CheckoutForm groups={groups} onSending={(sending) => setSent(sending ? { groups, changes } : null)} />
                </>
              )
            }
          </QueryState>
        )}
      </PullToRefresh>
    </Screen>
  );
}
