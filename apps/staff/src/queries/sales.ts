import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import type { DraftInput, SaleDetail } from "@agri/api";
import { useAccess, useActionMutation } from "@/access";
import { useApi } from "@/api";
import { keys, LIVE } from "./keys";

// DATA-2 finishes this file: save the returned sale, refresh `sales`, and load the sale again on CHANGED.

/** GET /staff/sales?group=. Call fetchNextPage at the end of the list. `data` holds every page so far. */
export function useSales(group: "active" | "completed") {
  const api = useApi();
  const { can } = useAccess();
  return useInfiniteQuery({
    queryKey: [...keys.sales, group],
    queryFn: ({ pageParam, signal }) => api.getSales({ group, cursor: pageParam }, { signal }),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.nextCursor,
    select: ({ pages }) => pages.flatMap(({ items }) => items),
    enabled: can("sales.view"),
    refetchInterval: LIVE,
  });
}

/** GET /staff/sales/:number */
export function useSale(number: string) {
  const api = useApi();
  const { can } = useAccess();
  return useQuery({
    queryKey: keys.sale(number),
    queryFn: ({ signal }) => api.getSale(number, { signal }),
    enabled: can("sales.view"),
    // Not while it is a draft. A new version would come in silently, and saving would then undo
    // someone else's change instead of giving CHANGED.
    refetchInterval: ({ state }) => state.data?.status !== "draft" && LIVE,
    refetchOnWindowFocus: ({ state }) => state.data?.status !== "draft",
  });
}

/** GET /staff/provinces */
export function useProvinces() {
  const api = useApi();
  const { can } = useAccess();
  return useQuery({
    queryKey: keys.provinces,
    queryFn: ({ signal }) => api.getProvinces({ signal }),
    enabled: can("sales.create"),
    staleTime: Infinity,
  });
}

/** POST /staff/sales */
export function useCreateDraft() {
  const api = useApi();
  return useActionMutation("sales.create", {}, { mutationFn: (input: DraftInput) => api.createDraft(input) });
}

/** PATCH /staff/sales/:number, with the version of the sale */
export function useSaveDraft(sale: SaleDetail) {
  const api = useApi();
  return useActionMutation("sales.edit", { status: sale.status }, {
    mutationFn: (input: DraftInput) => api.updateDraft(sale.number, { ...input, version: sale.version }),
  });
}

/** DELETE /staff/sales/:number */
export function useDeleteDraft(sale: SaleDetail) {
  const api = useApi();
  return useActionMutation("sales.delete", { status: sale.status }, { mutationFn: () => api.deleteDraft(sale.number) });
}

/** POST /staff/sales/:number/publish, with the version of the sale */
export function usePublishSale(sale: SaleDetail) {
  const api = useApi();
  return useActionMutation("sales.publish", { status: sale.status }, {
    mutationFn: () => api.publishSale(sale.number, { version: sale.version }),
  });
}

/** PATCH /staff/sales/:number/closing-time. The time is in Cambodia, such as "16:00". */
export function useSetClosingTime(sale: SaleDetail) {
  const api = useApi();
  return useActionMutation("sales.setClosing", { status: sale.status }, {
    mutationFn: (closingTime: string) => api.setClosingTime(sale.number, { closingTime }),
  });
}
