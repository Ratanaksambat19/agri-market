"use client";

import type { SaleDetail } from "@agri/api";
import { QueryState, ScreenLayout } from "@agri/ui";
import { t } from "@/lib/i18n";
import { useSaleOrders } from "@/queries/orders";
import { StubNote } from "@/shell/StubNote";

export function OrdersScreen({ sale }: { sale: SaleDetail }) {
  const orders = useSaleOrders(sale);
  return (
    <ScreenLayout title={t("orders.title")} subtitle={sale.number} back={`/sales/${sale.number}`}>
      <QueryState query={orders}>{() => <StubNote task="STAFF-10" />}</QueryState>
    </ScreenLayout>
  );
}
