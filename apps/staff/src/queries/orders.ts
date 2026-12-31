import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import type { ExportInput, SaleSummary } from "@agri/api";
import { useAccess, useActionMutation } from "@/access";
import { useApi } from "@/api";
import { keys, LIVE } from "./keys";

/** GET /staff/sales/:number/order-totals. The photo of an item is in the sale: its id is the saleItemId. */
export function useOrderTotals(sale: SaleSummary) {
  const api = useApi();
  const { can } = useAccess();
  return useQuery({
    queryKey: keys.orderTotals(sale.number),
    queryFn: ({ signal }) => api.getOrderTotals(sale.number, { signal }),
    enabled: can("orders.view", { status: sale.status }),
    refetchInterval: LIVE,
  });
}

/**
 * GET /staff/sales/:number/orders. `data` holds the rows of every page so far, so the result fits QueryState,
 * and its `refetch` fits PullToRefresh. A refresh loads all those pages again, and shows them together.
 *
 * At the end of the list: if (hasNextPage && !isFetchingNextPage && !isFetchNextPageError) void fetchNextPage().
 * Without the last part, a page that fails is asked for again at once, without end. Then the rows stay.
 * Show "Try again" below them, which calls fetchNextPage().
 */
export function useSaleOrders(sale: SaleSummary) {
  const api = useApi();
  const { can } = useAccess();
  return useInfiniteQuery({
    queryKey: keys.saleOrders(sale.number),
    queryFn: ({ pageParam, signal }) => api.getSaleOrders(sale.number, { cursor: pageParam }, { signal }),
    initialPageParam: null as number | null,
    getNextPageParam: (page) => page.nextCursor,
    select: ({ pages }) => pages.flatMap(({ orders }) => orders),
    enabled: can("orders.view", { status: sale.status }),
    refetchInterval: LIVE,
  });
}

/** GET /staff/sales/:number/sorting-list. It has every drop-off point with orders, so changing the point asks for nothing. */
export function useSortingList(sale: { number: string; status: string }) {
  const api = useApi();
  const { can } = useAccess();
  return useQuery({
    queryKey: keys.sortingList(sale.number),
    queryFn: ({ signal }) => api.getSortingList(sale.number, {}, { signal }),
    enabled: can("orders.sort", { status: sale.status }),
    refetchInterval: LIVE,
  });
}

/**
 * POST /staff/sales/:number/exports, then opens the file. The screen only shows that it is busy, or the error.
 * Use one for each button, or both buttons look busy. After signing out, a late answer opens nothing (see connect).
 */
export function useExport(sale: SaleSummary) {
  const api = useApi();
  return useActionMutation("orders.export", { status: sale.status }, {
    mutationFn: (input: ExportInput) => api.createExport(sale.number, input),
    onSuccess: ({ url }) => {
      // Not window.open: phones block a window that opens this late.
      window.location.href = url;
    },
  });
}
