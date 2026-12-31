"use client";

import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import type { BuyerSale } from "@agri/api";
import { formatKg, formatRiel, toMs, useNow } from "@agri/shared";
import { ButtonLink, GO_BACK, Notice, PullToRefresh, QueryState, showToast } from "@agri/ui";
import { ActionButton, ActionLink } from "@/access";
import { notFound } from "@/components/notFound";
import { Screen } from "@/components/Screen";
import { setKg, useBasket } from "@/features/basket/store";
import { t } from "@/lib/i18n";
import { useSale } from "@/queries/sales";
import { choose, forgetChoices, useChoices } from "./choices";
import { ClosedSale } from "./ClosedSale";
import { Goods } from "./Goods";

const NOTHING = {};

/** What is chosen on this screen. `wanted` can be more than `kg`, when other buyers were faster. */
function chosenLines(sale: BuyerSale | undefined, wantedKg: Record<string, number>) {
  return (sale?.items ?? []).map((item) => {
    const wanted = wantedKg[item.id] ?? 0;
    return { item, wanted, kg: Math.min(wanted, item.leftKg) };
  });
}

export function SaleScreen() {
  // Only the first one. While Next.js keeps this screen hidden, useParams gives the address of the next page.
  const params = useParams<{ number: string }>();
  const [number] = useState(params.number);
  const router = useRouter();
  const now = useNow(60_000);
  const query = useSale(number);
  const inBasket = useBasket((basket) => basket[number]) ?? NOTHING;
  const choices = useChoices((all) => all[number]) ?? NOTHING;

  const sale = query.data;
  const isOpen = sale !== undefined && sale.isOpen && now < toMs(sale.closesAt);
  const lines = chosenLines(sale, { ...inBasket, ...choices });
  const kg = lines.reduce((sum, line) => sum + line.kg, 0);
  const amount = lines.reduce((sum, line) => sum + line.kg * line.item.pricePerKg, 0);
  const lowered = lines.filter((line) => line.wanted > line.item.leftKg);
  const isUpdate = lines.some(({ item }) => item.id in inBasket);

  function save() {
    lines.forEach((line) => setKg(number, line.item.id, line.kg));
    forgetChoices(number);
    // In place of this screen, so the phone's own back button goes from the basket to the list, as the one in the header does.
    if (kg > 0) router.replace("/basket");
    else showToast(t("sale.removed"));
  }

  function saveText() {
    if (kg === 0) return isUpdate ? t("sale.remove") : t("sale.choose");
    return t(isUpdate ? "sale.update" : "sale.add", { kg: formatKg(kg), total: formatRiel(amount) });
  }

  let bottom;
  if (isOpen) {
    bottom = (
      <>
        {/* Next to the total that it changed, so it shows wherever the buyer has scrolled to. */}
        {lowered.length > 0 && (
          <Notice tone="warning">
            {lowered.map(({ item, wanted }) => (
              <p key={item.id}>
                {item.leftKg === 0
                  ? t("sale.ranOut", { product: item.name })
                  : t("sale.lowered", { product: item.name, left: formatKg(item.leftKg), wanted: formatKg(wanted) })}
              </p>
            ))}
          </Notice>
        )}
        <ActionButton action="basket.edit" status="open" loading={false} disabled={kg === 0 && !isUpdate} onClick={save}>
          {saveText()}
        </ActionButton>
      </>
    );
  } else if (sale) {
    bottom = (
      <>
        <ButtonLink href="/sales" {...GO_BACK} variant="secondary">{t("sale.seeAll")}</ButtonLink>
        <ActionLink action="order.view" href="/orders" variant="secondary">{t("sale.viewOrders")}</ActionLink>
      </>
    );
  }

  return (
    <Screen title={sale?.name ?? ""} subtitle={sale?.province ?? t("app.miniService")} back="/sales" bottom={bottom}>
      <PullToRefresh onRefresh={() => query.refetch()}>
        <QueryState query={query} notFound={notFound(t("app.notFound.sale"))} skeleton={["h-6", "h-56", "h-56"]}>
          {(data) =>
            isOpen ? (
              <Goods sale={data} lines={lines} now={now} onChange={(itemId, next) => choose(number, itemId, next)} />
            ) : (
              <ClosedSale sale={data} now={now} hadChosen={Object.values(choices).some((chosen) => chosen > 0)} />
            )
          }
        </QueryState>
      </PullToRefresh>
    </Screen>
  );
}
