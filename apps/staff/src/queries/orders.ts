import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import type { ExportInput, SaleSummary } from "@agri/api";
import { useAccess, useActionMutation } from "@/access";
import { useApi } from "@/api";
import { keys, LIVE } from "./keys";

// DATA-3 finishes this file.

/** GET /staff/sales/:number/order-totals */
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

/** GET /staff/sales/:number/orders. Call fetchNextPage at the end of the list. `data` holds every page so far. */
export function useSaleOrders(sale: SaleSummary) {
  const api = useApi();
  const { can } = useAccess();
  return useInfiniteQuery({
    queryKey: keys.saleOrders(sale.number),
    queryFn: ({ pageParam, signal }) => api.getSaleOrders(sale.number, { cursor: pageParam }, { signal }),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.nextCursor,
    select: ({ pages }) => pages.flatMap(({ items }) => items),
    enabled: can("orders.view", { status: sale.status }),
    refetchInterval: LIVE,
  });
}

/** GET /staff/sales/:number/sorting-list?pointId= */
export function useSortingList(sale: SaleSummary, pointId: string) {
  const api = useApi();
  const { can } = useAccess();
  return useQuery({
    queryKey: keys.sortingList(sale.number, pointId),
    queryFn: ({ signal }) => api.getSortingList(sale.number, { pointId }, { signal }),
    enabled: can("orders.sort", { status: sale.status }),
    refetchInterval: LIVE,
  });
}

/** POST /staff/sales/:number/exports, then opens the file. */
export function useExport(sale: SaleSummary) {
  const api = useApi();
  return useActionMutation("orders.export", { status: sale.status }, {
    mutationFn: (input: ExportInput) => api.createExport(sale.number, input),
    onSuccess: ({ downloadUrl }) => {
      // Not window.open: phones block a window that opens this late.
      window.location.href = downloadUrl;
    },
  });
}
