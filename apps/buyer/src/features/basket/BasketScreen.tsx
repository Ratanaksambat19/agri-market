"use client";

import { useState } from "react";
import { QueryState } from "@agri/ui";
import { notFound } from "@/components/notFound";
import { Screen } from "@/components/Screen";
import { CheckoutForm } from "@/features/checkout/CheckoutForm";
import { t } from "@/lib/i18n";
import { useSalesByNumber } from "@/queries/sales";
import { BasketGoods } from "./BasketGoods";
import { EmptyBasket } from "./EmptyBasket";
import { basketGroups, useBasket } from "./store";

/** Only puts the parts together. The goods and the order form belong to their own tasks. */
export function BasketScreen() {
  const basket = useBasket();
  const numbers = Object.keys(basket);
  const sales = useSalesByNumber(numbers);
  const [sending, setSending] = useState(false);

  return (
    <Screen title={t("basketGoods.title")} subtitle={t("app.miniService")} back="/sales">
      {numbers.length === 0 ? (
        <EmptyBasket />
      ) : (
        <QueryState query={sales} notFound={notFound(t("app.notFound.sale"))} skeleton={["h-80", "h-16", "h-16", "h-12"]}>
          {(data) => {
            const { groups } = basketGroups(basket, data);
            return (
              // A column, so CheckoutForm can show what changed above the goods, with "order-first".
              <div className="flex flex-col">
                <BasketGoods groups={groups} locked={sending} />
                <CheckoutForm groups={groups} onSending={setSending} />
              </div>
            );
          }}
        </QueryState>
      )}
    </Screen>
  );
}
