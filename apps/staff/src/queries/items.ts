import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, uploadFile, type Item, type ItemInput, type UploadInput } from "@agri/api";
import { useAccess, useActionMutation } from "@/access";
import { useApi } from "@/api";
import { keys, LIVE } from "./keys";

/** GET /staff/items */
export function useItems({ includeHidden = false }: { includeHidden?: boolean } = {}) {
  const api = useApi();
  const { can } = useAccess();
  return useQuery({
    queryKey: [...keys.items, { includeHidden }],
    queryFn: ({ signal }) => api.getItems({ includeHidden }, { signal }),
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
    queryFn: ({ signal }) => api.getItems({ includeHidden: true }, { signal }),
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

/** POST for a new item, or PATCH with an id. The lists have the saved item before the screen hears of the success. */
export function useSaveItem(id?: string) {
  const api = useApi();
  const client = useQueryClient();
  return useActionMutation(id === undefined ? "items.create" : "items.edit", {}, {
    mutationFn: (input: ItemInput) => (id === undefined ? api.createItem(input) : api.updateItem(id, input)),
    onSuccess: (saved) => {
      // Otherwise the form would start with the old values when the same item is opened again at once.
      for (const includeHidden of [true, false]) {
        client.setQueryData<Item[]>([...keys.items, { includeHidden }], (items) =>
          items && withSaved(items, saved).filter(({ hidden }) => includeHidden || !hidden));
      }
    },
    // Also after an error, because a lost connection does not tell whether the item was saved.
    // This also drops an older answer that is still on its way.
    onSettled: () => void client.invalidateQueries({ queryKey: keys.items }),
  });
}

/** Keeps the place of an item that was there. The refresh right after this puts everything in the server's order. */
function withSaved(items: Item[], saved: Item): Item[] {
  return items.some(({ id }) => id === saved.id)
    ? items.map((item) => (item.id === saved.id ? saved : item))
    : [...items, saved];
}

/** Long enough for a photo over a weak signal. */
const UPLOAD_LIMIT = 2 * 60_000;

/** uploadFile itself waits for ever, and saving the item waits for the photo. */
async function uploadInTime(uploadUrl: string, file: Blob): Promise<void> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const tooLong = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new ApiError(0, "NETWORK", { message: "The upload took too long" }));
      controller.abort();
    }, UPLOAD_LIMIT);
  });
  try {
    await Promise.race([uploadFile(uploadUrl, file, { signal: controller.signal }), tooLong]);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Sends a photo. Gives the photoKey to save with the item, so save the item only after this succeeded.
 * A failed upload changes nothing. Trying again asks for a new link, because the old one may have expired.
 * After two minutes without an end it fails with NETWORK.
 */
export function useUploadPhoto() {
  const api = useApi();
  return useActionMutation("items.uploadPhoto", {}, {
    mutationFn: async (file: Blob) => {
      const { uploadUrl, photoKey } = await api.createUpload({
        contentType: file.type as UploadInput["contentType"],
        size: file.size,
      });
      await uploadInTime(uploadUrl, file);
      return { photoKey };
    },
  });
}
