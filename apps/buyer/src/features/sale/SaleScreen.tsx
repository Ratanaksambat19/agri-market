"use client";

import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import type { Kg } from "@agri/api";
import { Card, ProductPicture, QueryState } from "@agri/ui";
import { formatKg, formatRiel } from "@agri/shared";
import { ActionButton, Can } from "@/access";
import { notFound } from "@/components/notFound";
import { QuantityControl } from "@/components/QuantityControl";
import { Screen } from "@/components/Screen";
import { StubNote } from "@/components/StubNote";
import { basketGroups, setKg } from "@/features/basket/store";
import { t } from "@/lib/i18n";
import { useSale } from "@/queries/sales";

/** BUYER-3 builds this. It can already fill the basket, so the screens after it can be tried. */
export function SaleScreen() {
  const { number } = useParams<{ number: string }>();
  const router = useRouter();
  const query = useSale(number);
  const [chosen, setChosen] = useState<Record<string, Kg>>({});
  const sale = query.data;
  const status = sale?.isOpen ? "open" : "closed";
  const { kg, amount } = basketGroups({ [number]: chosen }, sale ? [sale] : []);

  function addToBasket() {
    Object.entries(chosen).forEach(([saleItemId, kg]) => setKg(number, saleItemId, kg));
    router.push("/basket");
  }

  return (
    <Screen
      title={sale?.name ?? ""}
      subtitle={sale?.province ?? t("app.miniService")}
      back="/sales"
      bottom={
        sale?.isOpen && (
          <ActionButton action="basket.edit" status={status} disabled={kg === 0} onClick={addToBasket}>
            {kg === 0 ? t("sale.choose") : t("sale.add", { kg: formatKg(kg), total: formatRiel(amount) })}
          </ActionButton>
        )
      }
    >
      <QueryState query={query} notFound={notFound(t("app.notFound.sale"))} skeleton={["h-36", "h-36", "h-36"]}>
        {(data) => (
          <ul className="flex flex-col gap-3">
            {data.items.map((item) => (
              <li key={item.id}>
                <Card className="flex items-center gap-3 p-3.5">
                  <ProductPicture photoUrl={item.photoUrl} size="card" />
                  <div className="min-w-0 flex-1">
                    <h2 className="font-semibold">{item.name}</h2>
                    <p>{t("common.pricePerKg", { price: formatRiel(item.pricePerKg) })}</p>
                    <p className="text-sm text-muted">{t("sale.left", { kg: formatKg(item.leftKg) })}</p>
                  </div>
                  <Can action="basket.edit" status={status}>
                    <QuantityControl
                      product={item.name}
                      kg={chosen[item.id] ?? 0}
                      max={item.leftKg}
                      onChange={(kg) => setChosen({ ...chosen, [item.id]: kg })}
                    />
                  </Can>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </QueryState>
      <StubNote task="BUYER-3" />
    </Screen>
  );
}
