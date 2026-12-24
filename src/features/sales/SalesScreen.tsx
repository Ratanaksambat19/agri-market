"use client";

import { ClockIcon } from "@/components/icons";
import { Message } from "@/components/Message";
import { QueryState } from "@/components/QueryState";
import { Screen } from "@/components/Screen";
import { DEMO } from "@/features/demo/config";
import { useOpenSales } from "@/lib/api/hooks";
import { copy } from "@/lib/copy";
import { SaleCards } from "./SaleCard";

export function SalesScreen() {
  const sales = useOpenSales();
  return (
    <Screen
      title={copy.sales.title}
      subtitle={copy.miniService}
      first
      back={DEMO ? "/demo/channel" : undefined}
      backIcon="close"
      tab="sales"
    >
      <QueryState query={sales} skeleton={["h-63", "h-63"]}>
        {(data) =>
          data.length === 0 ? (
            <Message icon={<ClockIcon className="size-14" />} title={copy.sales.emptyTitle} text={copy.sales.emptyText} />
          ) : (
            <>
              <SaleCards sales={data} />
              <p className="mt-3 text-[15px] leading-5 text-muted">{copy.sales.note}</p>
            </>
          )
        }
      </QueryState>
    </Screen>
  );
}
