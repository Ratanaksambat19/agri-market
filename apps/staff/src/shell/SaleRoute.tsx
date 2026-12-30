"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import type { SaleDetail } from "@agri/api";
import { NO_SLIDE } from "@agri/ui";
import { RequireAccess } from "@/access";
import { CheckStep } from "@/features/draft/CheckStep";
import { DetailsStep } from "@/features/draft/DetailsStep";
import { ItemsStep } from "@/features/draft/ItemsStep";
import { OrdersScreen } from "@/features/orders/OrdersScreen";
import { ClosedSale } from "@/features/sale-closed/ClosedSale";
import { OpenSale } from "@/features/sale-open/OpenSale";
import { SortingScreen } from "@/features/sorting/SortingScreen";
import { t } from "@/lib/i18n";
import { useMadeDraft, useNewSale } from "@/lib/newSale";
import { useSale } from "@/queries/sales";
import { NoAccessScreen } from "./NoAccessScreen";
import { notFound } from "./notFound";
import { QueryScreen } from "./QueryScreen";
import { Redirect } from "./Redirect";
import { ScreenSkeleton } from "./ScreenSkeleton";
import { useRouteParams } from "./useRouteParams";

// Pages below /sales/[number]. They load the sale first, because its status decides the screen and the access.

/** /sales/[number] */
export function SaleRoute() {
  return (
    <LoadSale>
      {(sale) => {
        if (sale.status === "draft") return <Redirect to={`/sales/${sale.number}/edit/items`} />;
        return sale.status === "open" ? <OpenSale sale={sale} /> : <ClosedSale sale={sale} />;
      }}
    </LoadSale>
  );
}

/** /sales/new. The same screen as for a draft, without a sale. */
export function NewSaleRoute() {
  const { number } = useMadeDraft();
  return number ? <MadeDraft number={number} /> : <ChooseItems />;
}

/** Back from a draft that was just made: to its first step, or to the list when it is no draft any more. */
function MadeDraft({ number }: { number: string }) {
  const router = useRouter();
  const { data: sale, isPending } = useSale(number);
  const to = sale?.status === "draft" ? `/sales/${number}/edit/items` : "/sales";
  useEffect(() => {
    // Next.js keeps this page. When it comes back for another new sale, this runs before the page knows about that.
    if (!isPending && useMadeDraft.getState().number === number) router.replace(to, NO_SLIDE);
  }, [router, isPending, number, to]);
  return <ScreenSkeleton />;
}

/** /sales/new/details. Without items, such as from an old link, it starts at step 1. */
export function NewSaleDetailsRoute() {
  // Only when it opens. Saving empties the new sale, and this page must stay until the next one is there.
  const [hasItems] = useState(() => Boolean(useNewSale.getState().items?.length));
  return (
    <RequireAccess action="sales.create" fallback={<NoAccessScreen />}>
      {hasItems ? <DetailsStep /> : <Redirect to="/sales/new" />}
    </RequireAccess>
  );
}

/** /sales/[number]/edit/items. Saving a draft that exists needs its own permission. */
export function DraftItemsRoute() {
  return (
    <LoadDraft>
      {(sale) => (
        <RequireAccess action="sales.edit" status={sale.status} fallback={<NoAccessScreen />}>
          <ChooseItems sale={sale} />
        </RequireAccess>
      )}
    </LoadDraft>
  );
}

/** Loading the items needs its own permission. Without it, the screen would load for ever. */
function ChooseItems({ sale }: { sale?: SaleDetail }) {
  return (
    <RequireAccess action="sales.create" fallback={<NoAccessScreen />}>
      <RequireAccess action="items.view" fallback={<NoAccessScreen />}>
        <ItemsStep sale={sale} />
      </RequireAccess>
    </RequireAccess>
  );
}

/** /sales/[number]/edit/details. The list of provinces needs the permission to create a sale. */
export function DraftDetailsRoute() {
  return (
    <LoadDraft>
      {(sale) => (
        <RequireAccess action="sales.edit" status={sale.status} fallback={<NoAccessScreen />}>
          <RequireAccess action="sales.create" fallback={<NoAccessScreen />}>
            <DetailsStep sale={sale} />
          </RequireAccess>
        </RequireAccess>
      )}
    </LoadDraft>
  );
}

/** /sales/[number]/edit/check */
export function DraftCheckRoute() {
  return (
    <LoadDraft>
      {(sale) => (
        <RequireAccess action="sales.edit" status={sale.status} fallback={<NoAccessScreen />}>
          <CheckStep sale={sale} />
        </RequireAccess>
      )}
    </LoadDraft>
  );
}

/** /sales/[number]/orders */
export function OrdersRoute() {
  return (
    <LoadSale>
      {(sale) => (
        <RequireAccess action="orders.view" status={sale.status} fallback={<NoAccessScreen />}>
          <OrdersScreen sale={sale} />
        </RequireAccess>
      )}
    </LoadSale>
  );
}

/** /sales/[number]/sorting */
export function SortingRoute() {
  return (
    <LoadSale>
      {(sale) => (
        <RequireAccess action="orders.sort" status={sale.status} fallback={<NoAccessScreen />}>
          <SortingScreen sale={sale} />
        </RequireAccess>
      )}
    </LoadSale>
  );
}

type Children = { children: (sale: SaleDetail) => ReactNode };

function LoadSale({ children }: Children) {
  const { number } = useRouteParams<{ number: string }>();
  const sale = useSale(number);
  return (
    <RequireAccess action="sales.view" fallback={<NoAccessScreen />}>
      <QueryScreen query={sale} title={number} back="/sales" notFound={notFound(t("shell.saleNotFound"), "/sales")}>
        {children}
      </QueryScreen>
    </RequireAccess>
  );
}

/** The create steps end when the sale opens, here or on another phone. */
function LoadDraft({ children }: Children) {
  return <LoadSale>{(sale) => (sale.status === "draft" ? children(sale) : <Redirect to={`/sales/${sale.number}`} />)}</LoadSale>;
}
