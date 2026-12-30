import { useInfiniteQuery, useQuery, useQueryClient, type InfiniteData } from "@tanstack/react-query";
import { ApiError, type DraftChange, type DraftInput, type SaleDetail, type SaleItemInput, type SalePage, type StaffApi } from "@agri/api";
import { formatTime } from "@agri/shared";
import { useAccess, useActionMutation } from "@/access";
import { useApi } from "@/api";
import { forgetNewSale } from "@/lib/newSale";
import { keys, LIVE } from "./keys";

/**
 * GET /staff/sales?tab=. `data` holds the rows of every page so far, so the result fits QueryState,
 * and its `refetch` fits PullToRefresh. A refresh loads all those pages again, and shows them together.
 *
 * At the end of the list: if (hasNextPage && !isFetchingNextPage && !isFetchNextPageError) void fetchNextPage().
 * Without the last part, a page that fails is asked for again at once, without end. Then the rows stay.
 * Show "Try again" below them, which calls fetchNextPage().
 */
export function useSales(tab: "in_progress" | "completed") {
  const api = useApi();
  const { can } = useAccess();
  return useInfiniteQuery({
    queryKey: [...keys.sales, tab],
    queryFn: ({ pageParam, signal }) => api.getSales({ tab, cursor: pageParam }, { signal }),
    initialPageParam: null as number | null,
    getNextPageParam: (page) => page.nextCursor,
    select: ({ pages }) => pages.flatMap(({ sales }) => sales),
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

/** GET /staff/sales/:number/post-preview. What buyers will read in the Telegram channel. */
export function usePostPreview(sale: SaleDetail) {
  const api = useApi();
  const { can } = useAccess();
  return useQuery({
    // With the version, so a changed draft never shows its old post.
    queryKey: [...keys.postPreview(sale.number), sale.version],
    queryFn: ({ signal }) => api.getPostPreview(sale.number, { signal }),
    enabled: can("sales.view"),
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
  provinceId: province.id,
  sellingDate,
  closingTime: formatTime(closesAt),
  items,
});

/** Whether the sale has all of this. */
function hasInput(sale: SaleDetail, { name, provinceId, sellingDate, closingTime, items }: DraftChange): boolean {
  /** Without a price it is the item's own, which is not known here. */
  const isIn = ({ itemId, offeredKg, pricePerKg }: SaleItemInput) =>
    sale.items.some((one) => one.itemId === itemId && one.offeredKg === offeredKg && (pricePerKg ?? one.pricePerKg) === one.pricePerKg);
  return (
    (name === undefined || name.trim() === sale.name) &&
    (provinceId === undefined || provinceId === sale.province.id) &&
    (sellingDate === undefined || sellingDate === sale.sellingDate) &&
    (closingTime === undefined || closingTime === formatTime(sale.closesAt)) &&
    (items === undefined || (items.length === sale.items.length && items.every(isIn)))
  );
}

/**
 * The server takes a change to a draft without looking at its version, so this looks first. Then nobody undoes or
 * deletes work they have not seen. A change in the moment in between still gets lost, until the server checks it.
 */
async function requireSameVersion(api: StaffApi, sale: SaleDetail): Promise<void> {
  const now = await api.getSale(sale.number);
  if (now.status === "draft" && now.version !== sale.version) throw new ApiError(409, "CHANGED");
}

/**
 * POST /staff/sales, at the end of step 2. The server needs every field, also of a draft. A success empties useNewSale.
 * Then leave with router.replace, so nobody comes back to the form and makes a second draft.
 * After a lost answer nobody can tell whether there is a new draft, so look in the list first.
 */
export function useCreateDraft() {
  const api = useApi();
  const { onSuccess, ...after } = useAfterChange();
  return useActionMutation("sales.create", {}, {
    ...after,
    mutationFn: (input: DraftInput) => api.createDraft(input),
    onSuccess: (sale) => {
      onSuccess(sale);
      forgetNewSale(sale.number);
    },
  });
}

/** PATCH /staff/sales/:number. After CHANGED, `sale` is the new version: fill the form again. */
export function useSaveDraft(sale: SaleDetail) {
  const api = useApi();
  return useActionMutation("sales.edit", { status: sale.status }, {
    ...useAfterChange(sale.number),
    mutationFn: async (input: DraftChange) => {
      await requireSameVersion(api, sale);
      return sendAndCheck(
        () => api.updateDraft(sale.number, input),
        () => api.getSale(sale.number),
        // One version later, with this change and no other. Otherwise it is the change of someone else, and the next step
        // of the form would undo it.
        (now) => now.status === "draft" && now.version === sale.version + 1 && hasInput(now, { ...toInput(sale), ...input }),
      );
    },
  });
}

/** DELETE /staff/sales/:number. Gives CHANGED when someone else changed the draft. */
export function useDeleteDraft(sale: SaleDetail) {
  const api = useApi();
  const client = useQueryClient();
  return useActionMutation("sales.delete", { status: sale.status }, {
    ...useAfterChange(sale.number),
    mutationFn: async () => {
      try {
        await requireSameVersion(api, sale);
        await api.deleteDraft(sale.number);
      } catch (error) {
        // Someone else deleted it, or the first try did and its answer got lost. Gone is what the person wants.
        if (!(error instanceof ApiError && error.code === "NOT_FOUND")) throw error;
      }
    },
    onSuccess: () => {
      // The screen that shows the draft keeps it until it closes. Opening it again gives NOT_FOUND.
      client.removeQueries({ queryKey: keys.sale(sale.number) });
      client.setQueriesData<InfiniteData<SalePage>>({ queryKey: keys.sales }, (list) => list && {
        ...list,
        pages: list.pages.map((page) => ({ ...page, sales: page.sales.filter(({ number }) => number !== sale.number) })),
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
        (now) => formatTime(now.closesAt) === closingTime,
      ),
  });
}
