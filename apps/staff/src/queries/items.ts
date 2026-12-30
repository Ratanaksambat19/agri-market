import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, type Item, type ItemChange, type ItemInput, type StaffApi } from "@agri/api";
import { useAccess, useActionMutation } from "@/access";
import { useApi } from "@/api";
import { allPages } from "./allPages";
import { keys, LIVE } from "./keys";

/** Every item, newest first, and the hidden ones last. */
async function loadItems(api: StaffApi, includeHidden: boolean, signal: AbortSignal): Promise<Item[]> {
  const hidden = includeHidden ? undefined : false;
  const pages = await allPages((cursor) => api.getItems({ hidden, cursor }, { signal }));
  return inOrder(pages.flatMap(({ items }) => items), includeHidden);
}

const inOrder = (items: Item[], includeHidden: boolean) => [
  ...items.filter(({ hidden }) => !hidden),
  ...items.filter(({ hidden }) => hidden && includeHidden),
];

/** GET /staff/items. Loads all of them, because screens search in them while the person types. */
export function useItems({ includeHidden = false }: { includeHidden?: boolean } = {}) {
  const api = useApi();
  const { can } = useAccess();
  return useQuery({
    queryKey: [...keys.items, { includeHidden }],
    queryFn: ({ signal }) => loadItems(api, includeHidden, signal),
    enabled: can("items.view"),
    refetchInterval: LIVE,
  });
}

/** One item from the list, hidden or not. There is no request for a single item. */
export function useItem(id: string) {
  const api = useApi();
  const { can } = useAccess();
  return useQuery({
    queryKey: [...keys.items, { includeHidden: true }],
    queryFn: ({ signal }) => loadItems(api, true, signal),
    enabled: can("items.view"),
    // Coming from the list, the item is already here, so opening it asks for nothing. An item that is missing may be new.
    staleTime: ({ state }) => (state.data?.some((one) => one.id === id) ? LIVE : 0),
    select: (items) => {
      const item = items.find((one) => one.id === id);
      // The same error as the server gives for other things that do not exist.
      if (!item) throw new ApiError(404, "NOT_FOUND");
      return item;
    },
  });
}

/** What happens after both ways to save. The lists have the saved item before the screen hears of the success. */
function useAfterSaving() {
  const client = useQueryClient();
  return {
    onSuccess: (saved: Item) => {
      // Otherwise the form would start with the old values when the same item is opened again at once.
      for (const includeHidden of [true, false]) {
        client.setQueryData<Item[]>([...keys.items, { includeHidden }], (items) => items && inOrder(withSaved(items, saved), includeHidden));
      }
    },
    // Also after an error, because a lost connection does not tell whether the item was saved.
    // This also drops an older answer that is still on its way.
    onSettled: () => void client.invalidateQueries({ queryKey: keys.items }),
  };
}

/** POST /staff/items */
export function useCreateItem() {
  const api = useApi();
  return useActionMutation("items.create", {}, { ...useAfterSaving(), mutationFn: (input: ItemInput) => api.createItem(input) });
}

/** PATCH /staff/items/:id. Send only what changes, such as { hidden: true }. */
export function useSaveItem(id: string) {
  const api = useApi();
  return useActionMutation("items.edit", {}, { ...useAfterSaving(), mutationFn: (input: ItemChange) => api.updateItem(id, input) });
}

/** Keeps the place of an item that was there. A new one comes first, like in the server's order. */
function withSaved(items: Item[], saved: Item): Item[] {
  return items.some(({ id }) => id === saved.id)
    ? items.map((item) => (item.id === saved.id ? saved : item))
    : [saved, ...items];
}

/**
 * POST /staff/uploads. Gives the photoKey to save with the item, so save the item only after this succeeded.
 * A failed upload changes nothing, and trying again is safe. After two minutes without an end it fails with NETWORK.
 */
export function useUploadPhoto() {
  const api = useApi();
  return useActionMutation("items.uploadPhoto", {}, { mutationFn: (photo: Blob) => api.uploadPhoto(photo) });
}
