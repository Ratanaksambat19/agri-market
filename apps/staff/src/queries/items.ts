import { useQuery } from "@tanstack/react-query";
import { ApiError, uploadFile, type ItemInput, type UploadInput } from "@agri/api";
import { useAccess, useActionMutation } from "@/access";
import { useApi } from "@/api";
import { keys, LIVE } from "./keys";

// DATA-1 finishes this file: refresh `items` after a change.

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
    select: (items) => {
      const item = items.find((one) => one.id === id);
      // The same error as the server gives for other things that do not exist.
      if (!item) throw new ApiError(404, "NOT_FOUND");
      return item;
    },
  });
}

/** POST for a new item, or PATCH with an id. */
export function useSaveItem(id?: string) {
  const api = useApi();
  return useActionMutation(id === undefined ? "items.create" : "items.edit", {}, {
    mutationFn: (input: ItemInput) => (id === undefined ? api.createItem(input) : api.updateItem(id, input)),
  });
}

/** Sends a photo. Gives the photoKey to save with the item. */
export function useUploadPhoto() {
  const api = useApi();
  return useActionMutation("items.uploadPhoto", {}, {
    mutationFn: async (file: Blob) => {
      const { uploadUrl, photoKey } = await api.createUpload({
        contentType: file.type as UploadInput["contentType"],
        size: file.size,
      });
      await uploadFile(uploadUrl, file);
      return { photoKey };
    },
  });
}
