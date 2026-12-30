"use client";

import { useNow } from "@agri/shared";
import { ClockIcon, Message, PullToRefresh, QueryState } from "@agri/ui";
import { Screen } from "@/components/Screen";
import { FloatingBasket } from "@/features/basket/FloatingBasket";
import { t } from "@/lib/i18n";
import { useOpenSales } from "@/queries/sales";
import { SaleCard, stillOpen } from "./SaleCard";

export function SalesScreen() {
  const query = useOpenSales();
  const now = useNow(60_000);
  return (
    <Screen
      title={t("salesList.title")}
      subtitle={t("app.miniService")}
      first
      back={process.env.NEXT_PUBLIC_DEMO === "true" ? "/demo/channel" : undefined}
      backIcon="close"
      tab="sales"
      // It also keeps room free below the last card, so the button never covers it.
      floating={<FloatingBasket />}
    >
      <PullToRefresh onRefresh={() => query.refetch()}>
        <QueryState query={query} skeleton={["h-65.5", "h-65.5"]}>
          {(data) => {
            const sales = stillOpen(data, now);
            if (sales.length === 0) {
              return <Message icon={<ClockIcon className="size-14" />} title={t("salesList.emptyTitle")} text={t("salesList.emptyText")} />;
            }
            return (
              <>
                <ul className="flex flex-col gap-3">
                  {sales.map((sale) => <li key={sale.number}><SaleCard sale={sale} /></li>)}
                </ul>
                {sales.length > 1 && <p className="mt-3 text-[15px] leading-5 text-muted">{t("salesList.note")}</p>}
              </>
            );
          }}
        </QueryState>
      </PullToRefresh>
    </Screen>
  );
}
