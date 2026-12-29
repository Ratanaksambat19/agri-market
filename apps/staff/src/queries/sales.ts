import { useInfiniteQuery, useQuery, useQueryClient, type InfiniteData } from "@tanstack/react-query";
import { ApiError, type DraftInput, type Page, type SaleDetail, type SaleSummary } from "@agri/api";
import { formatTime } from "@agri/shared";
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

/** No answer, or a broken server in between. The change may have been made. */
const mayHaveWorked = (error: unknown) => error instanceof ApiError && (error.status === 0 || error.status >= 500);

/**
 * Sends a change. When the answer got lost, it looks at the sale to find out whether it worked. If so, that is the success.
 * NETWORK is left for when it did not work, or when nobody can tell.
 */
async function sendAndCheck(
  send: () => Promise<SaleDetail>,
  load: () => Promise<SaleDetail>,
  isDone: (now: SaleDetail) => boolean,
): Promise<SaleDetail> {
  try {
    return await send();
  } catch (error) {
    if (!mayHaveWorked(error)) throw error;
    const now = await load().catch(() => null);
    if (now === null || !isDone(now)) throw error;
    return now;
  }
}

/** Everything in the sale that a form can change. */
const toInput = ({ name, province, sellingDate, closesAt, items }: SaleDetail): DraftInput => ({
  name,
  provinceId: province?.id ?? "",
  sellingDate: sellingDate ?? "",
  closingTime: closesAt ? formatTime(closesAt) : "",
  items,
});

/** Whether the sale has all of this. An empty field counts as empty, not as missing. */
function hasInput(sale: SaleDetail, { name, provinceId, sellingDate, closingTime, items }: DraftInput): boolean {
  const rows = (some: { itemId: string; offeredKg: number }[]) => some.map((one) => `${one.itemId} ${one.offeredKg}`).sort().join();
  return (
    (name === undefined || name.trim() === sale.name) &&
    (provinceId === undefined || provinceId === (sale.province?.id ?? "")) &&
    (sellingDate === undefined || sellingDate === (sale.sellingDate ?? "")) &&
    (closingTime === undefined || closingTime === (sale.closesAt ? formatTime(sale.closesAt) : "")) &&
    (items === undefined || rows(items) === rows(sale.items))
  );
}

/** POST /staff/sales. After a lost answer nobody can tell whether there is a new draft, so look in the list first. */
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
    mutationFn: (input: DraftInput) =>
      sendAndCheck(
        () => api.updateDraft(sale.number, { ...input, version: sale.version }),
        () => api.getSale(sale.number),
        // One version later, with this change and no other. Otherwise it is the change of someone else, and the next step
        // of the form would undo it.
        (now) => now.status === "draft" && now.version === sale.version + 1 && hasInput(now, { ...toInput(sale), ...input }),
      ),
  });
}

/**
 * DELETE /staff/sales/:number. Gives CHANGED when someone else changed the draft, so nobody deletes work they have not seen.
 * A change in the moment between looking and deleting still gets lost, until DELETE takes a version like the other changes.
 */
export function useDeleteDraft(sale: SaleDetail) {
  const api = useApi();
  const client = useQueryClient();
  return useActionMutation("sales.delete", { status: sale.status }, {
    ...useAfterChange(sale.number),
    mutationFn: async () => {
      try {
        const now = await api.getSale(sale.number);
        if (now.status === "draft" && now.version !== sale.version) throw new ApiError(409, "CHANGED");
        await api.deleteDraft(sale.number);
      } catch (error) {
        // Someone else deleted it, or the first try did and its answer got lost. Gone is what the person wants.
        if (!(error instanceof ApiError && error.code === "NOT_FOUND")) throw error;
      }
    },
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
    mutationFn: () =>
      sendAndCheck(
        () => api.publishSale(sale.number, { version: sale.version }),
        () => api.getSale(sale.number),
        (now) => {
          if (now.status === "draft") return false;
          // Someone else changed it and opened that. This is what the server would say to the next try.
          if (now.version !== sale.version + 1) throw new ApiError(409, "INVALID_STATUS");
          return true;
        },
      ),
  });
}

/** PATCH /staff/sales/:number/closing-time. The time is in Cambodia, such as "16:00". */
export function useSetClosingTime(sale: SaleDetail) {
  const api = useApi();
  return useActionMutation("sales.setClosing", { status: sale.status }, {
    ...useAfterChange(sale.number),
    mutationFn: (closingTime: string) =>
      sendAndCheck(
        () => api.setClosingTime(sale.number, { closingTime }),
        () => api.getSale(sale.number),
        (now) => now.closesAt !== null && formatTime(now.closesAt) === closingTime,
      ),
  });
}
