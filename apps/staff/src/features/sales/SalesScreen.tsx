"use client";

import { QueryState, ScreenLayout } from "@agri/ui";
import { ActionLink, useAccess } from "@/access";
import { t } from "@/lib/i18n";
import { useSales } from "@/queries/sales";
import { StaffTabs } from "@/shell/StaffTabs";
import { StubLinks, StubNote } from "@/shell/StubNote";

export function SalesScreen() {
  const active = useSales("in_progress");
  const completed = useSales("completed");
  const { can } = useAccess();
  // A draft opens at its first step, which needs all three.
  const canOpenDrafts = can("sales.create") && can("sales.edit", { status: "draft" }) && can("items.view");
  return (
    <ScreenLayout title={t("sales.title")} tabs={<StaffTabs current="sales" />}>
      <StubNote task="STAFF-2">
        {/* The first step also needs the list of items. */}
        {can("items.view") && <ActionLink action="sales.create" href="/sales/new">{t("draftItems.create")}</ActionLink>}
        {[active, completed].map((sales, index) => (
          <QueryState key={index} query={sales}>
            {(rows) => (
              <StubLinks
                links={rows.map(({ number, name, status }) => ({
                  href: status !== "draft" || canOpenDrafts ? `/sales/${number}` : undefined,
                  label: `${number} ${name}`,
                }))}
              />
            )}
          </QueryState>
        ))}
      </StubNote>
    </ScreenLayout>
  );
}
