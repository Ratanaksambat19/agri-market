import { useInfiniteQuery, useQuery, useQueryClient, type InfiniteData } from "@tanstack/react-query";
import { ApiError, type DraftInput, type Page, type SaleDetail, type SaleSummary } from "@agri/api";
import { useAccess, useActionMutation } from "@/access";
import { useApi } from "@/api";
import { keys, LIVE } from "./keys";

/**
 * GET /staff/sales?group=. `data` holds the rows of every page so far, so the result fits QueryState,
 * and its `refetch` fits PullToRefresh. A refresh loads all those pages again, and shows them together.
 *
 * At the end of the list: if (hasNextPage && !isFetchingNextPage && !isFetchNextPageError) void fetchNextPage().
 * Without the last part, a page that fails is asked for again at once, without end. Then the rows stay.
 * Show "Try again" below them, which calls fetchNextPage().
 */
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

/**
 * GET /staff/sales/:number. Also refreshes a draft, so everybody sees when someone else opens the sale.
 * But a draft that someone else changed stays as it was until CHANGED. The new version would come in silently,
 * below a form with the old values, and saving would then undo the other person's change.
 */
export function useSale(number: string) {
  const api = useApi();
  const client = useQueryClient();
  const { can } = useAccess();
  return useQuery({
    queryKey: keys.sale(number),
    queryFn: async ({ signal }) => {
      const sale = await api.getSale(number, { signal });
      const known = client.getQueryData<SaleDetail>(keys.sale(number));
      const isOtherDraft = known?.status === "draft" && sale.status === "draft" && sale.version !== known.version;
      return isOtherDraft ? known : sale;
    },
    enabled: can("sales.view"),
    refetchInterval: LIVE,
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

/**
 * What happens after every change, before the screen hears of it. A new status can open another screen,
 * so show messages from the callbacks of mutate(). Those still come when this screen is about to go.
 */
function useAfterChange(number?: string) {
  const api = useApi();
  const client = useQueryClient();
  const keep = (sale: SaleDetail) => {
    // An answer that is still on its way has the old sale.
    void client.cancelQueries({ queryKey: keys.sale(sale.number) });
    client.setQueryData(keys.sale(sale.number), sale);
  };
  return {
    onSuccess: keep,
    onError: async (error: Error) => {
      if (!number || !(error instanceof ApiError) || !["CHANGED", "INVALID_STATUS"].includes(error.code)) return;
      // The button stays busy until the new version is here, so the next tap cannot send the old one again.
      // Not with a refresh, which leaves out the new version of a draft. If this fails, the next try does it again.
      await api.getSale(number).then(keep, () => {});
    },
    // Also after an error, because a lost connection does not tell whether the change was made.
    onSettled: () => void client.invalidateQueries({ queryKey: keys.sales }),
  };
}

/** POST /staff/sales */
export function useCreateDraft() {
  const api = useApi();
  return useActionMutation("sales.create", {}, {
    ...useAfterChange(),
    mutationFn: (input: DraftInput) => api.createDraft(input),
  });
}

/** PATCH /staff/sales/:number, with the version of the sale. After CHANGED, `sale` is the new version: fill the form again. */
export function useSaveDraft(sale: SaleDetail) {
  const api = useApi();
  return useActionMutation("sales.edit", { status: sale.status }, {
    ...useAfterChange(sale.number),
    mutationFn: (input: DraftInput) => api.updateDraft(sale.number, { ...input, version: sale.version }),
  });
}

/** DELETE /staff/sales/:number */
export function useDeleteDraft(sale: SaleDetail) {
  const api = useApi();
  const client = useQueryClient();
  return useActionMutation("sales.delete", { status: sale.status }, {
    ...useAfterChange(sale.number),
    mutationFn: () =>
      api.deleteDraft(sale.number).catch((error: unknown) => {
        // Someone else deleted it, or the first try did and its answer got lost. Gone is what the person wants.
        if (!(error instanceof ApiError && error.code === "NOT_FOUND")) throw error;
      }),
    onSuccess: () => {
      // The screen that shows the draft keeps it until it closes. Opening it again gives NOT_FOUND.
      client.removeQueries({ queryKey: keys.sale(sale.number) });
      client.setQueriesData<InfiniteData<Page<SaleSummary>>>({ queryKey: keys.sales }, (list) => list && {
        ...list,
        pages: list.pages.map((page) => ({ ...page, items: page.items.filter(({ number }) => number !== sale.number) })),
      });
    },
  });
}

/** POST /staff/sales/:number/publish, with the version of the sale */
export function usePublishSale(sale: SaleDetail) {
  const api = useApi();
  return useActionMutation("sales.publish", { status: sale.status }, {
    ...useAfterChange(sale.number),
    mutationFn: () => api.publishSale(sale.number, { version: sale.version }),
  });
}

/** PATCH /staff/sales/:number/closing-time. The time is in Cambodia, such as "16:00". */
export function useSetClosingTime(sale: SaleDetail) {
  const api = useApi();
  return useActionMutation("sales.setClosing", { status: sale.status }, {
    ...useAfterChange(sale.number),
    mutationFn: (closingTime: string) => api.setClosingTime(sale.number, { closingTime }),
  });
}
