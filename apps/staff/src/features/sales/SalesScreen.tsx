"use client";

import { useEffect } from "react";
import { BasketIcon, Message, PlusIcon, PullToRefresh, QueryState, ScreenLayout, SegmentedTabs, useTabParam } from "@agri/ui";
import { ActionLink, useAccess } from "@/access";
import { LoadMore } from "@/components/LoadMore";
import { t } from "@/lib/i18n";
import { forgetMadeDraft } from "@/lib/newSale";
import { useSales } from "@/queries/sales";
import { StaffTabs } from "@/shell/StaffTabs";
import { SaleCard } from "./SaleCard";

export function SalesScreen() {
  const [tab, setTab] = useTabParam("tab", ["in_progress", "completed"]);
  const sales = useSales(tab);
  // Each time this list shows, also when Next.js kept it.
  useEffect(forgetMadeDraft, []);
  const { can } = useAccess();
  // The first step also needs the list of items.
  const canCreate = can("sales.create") && can("items.view");
  const isCompleted = tab === "completed";
  return (
    <ScreenLayout title={t("sales.title")} subtitle={t("sales.subtitle")} tabs={<StaffTabs current="sales" />}>
      <PullToRefresh onRefresh={() => sales.refetch()}>
        <div className="flex flex-col gap-3">
          {canCreate && (
            <ActionLink action="sales.create" href="/sales/new">
              <PlusIcon className="mr-2 size-5" />
              {t("sales.create")}
            </ActionLink>
          )}
          <SegmentedTabs
            label={t("sales.title")}
            value={tab}
            onChange={setTab}
            tabs={[
              { value: "in_progress", label: t("sales.inProgress") },
              { value: "completed", label: t("sales.completed") },
            ]}
          />
          <QueryState key={tab} query={sales} skeleton={isCompleted ? ["h-47", "h-47"] : ["h-32", "h-32", "h-32"]}>
            {(rows) =>
              rows.length > 0 ? (
                <>
                  {rows.map((sale) => <SaleCard key={sale.number} sale={sale} />)}
                  <LoadMore query={sales} skeleton="h-32" />
                </>
              ) : (
                <Message
                  icon={<BasketIcon className="size-12" />}
                  title={isCompleted ? t("sales.emptyCompleted") : t("sales.empty")}
                  text={canCreate && !isCompleted ? t("sales.emptyText") : undefined}
                />
              )
            }
          </QueryState>
        </div>
      </PullToRefresh>
    </ScreenLayout>
  );
}
