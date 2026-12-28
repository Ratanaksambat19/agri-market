"use client";

import Link from "next/link";
import { ClockIcon, Message, QueryState } from "@agri/ui";
import { formatTime } from "@agri/shared";
import { Screen } from "@/components/Screen";
import { StubNote } from "@/components/StubNote";
import { FloatingBasket } from "@/features/basket/FloatingBasket";
import { DEMO } from "@/features/demo/config";
import { t } from "@/lib/i18n";
import { useOpenSales } from "@/queries/sales";

/** BUYER-2 builds this. */
export function SalesScreen() {
  const sales = useOpenSales();
  return (
    <Screen
      title={t("salesList.title")}
      subtitle={t("app.miniService")}
      first
      back={DEMO ? "/demo/channel" : undefined}
      backIcon="close"
      tab="sales"
      floating={<FloatingBasket />}
    >
      <QueryState query={sales} skeleton={["h-20", "h-20"]}>
        {(data) =>
          data.length === 0 ? (
            <Message icon={<ClockIcon className="size-14" />} title={t("salesList.emptyTitle")} text={t("salesList.emptyText")} />
          ) : (
            <ul className="flex flex-col gap-3">
              {data.map((sale) => (
                <li key={sale.number}>
                  <Link href={`/sales/${sale.number}`} className="block rounded-card border border-line bg-white p-3.5 active:bg-primary-tint">
                    <span className="block font-bold">{sale.name}</span>
                    <span className="block text-muted">{t("salesList.closes", { time: formatTime(sale.closesAt) })}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )
        }
      </QueryState>
      <StubNote task="BUYER-2" />
    </Screen>
  );
}
