"use client";

import { ClockIcon } from "@/components/icons";
import { Message } from "@/components/Message";
import { QueryState } from "@/components/QueryState";
import { Screen } from "@/components/Screen";
import { FloatingBasket } from "@/features/basket/FloatingBasket";
import { DEMO } from "@/features/demo/config";
import { useOpenSales } from "@/lib/api/hooks";
import { t } from "@/lib/i18n";
import { SaleCards } from "./SaleCard";

export function SalesScreen() {
  const sales = useOpenSales();
  return (
    <Screen
      title={t("sales.title")}
      subtitle={t("app.miniService")}
      first
      back={DEMO ? "/demo/channel" : undefined}
      backIcon="close"
      tab="sales"
      floating={<FloatingBasket />}
    >
      <QueryState query={sales} skeleton={["h-63", "h-63"]}>
        {(data) =>
          data.length === 0 ? (
            <Message icon={<ClockIcon className="size-14" />} title={t("sales.emptyTitle")} text={t("sales.emptyText")} />
          ) : (
            <>
              <SaleCards sales={data} />
              <p className="mt-3 text-[15px] leading-5 text-muted">{t("sales.note")}</p>
            </>
          )
        }
      </QueryState>
    </Screen>
  );
}
