"use client";

import type { SaleDetail } from "@agri/api";
import { QueryState, ScreenLayout } from "@agri/ui";
import { t } from "@/lib/i18n";
import { useSortingList } from "@/queries/orders";
import { StubNote } from "@/shell/StubNote";

export function SortingScreen({ sale }: { sale: SaleDetail }) {
  const rows = useSortingList(sale, sale.points[0]?.point.id ?? "");
  return (
    <ScreenLayout title={t("sorting.title")} subtitle={sale.number} back={`/sales/${sale.number}`}>
      <QueryState query={rows}>{() => <StubNote task="STAFF-11" />}</QueryState>
    </ScreenLayout>
  );
}
