import type { RequestOptions } from "./client";
import { toApiError, withNetworkErrors } from "./error";

/**
 * Sends a photo to the address from createUpload. That address is file storage, not our API:
 * it must not get the person's token, and its 403 means the link is too old, not that access changed.
 */
export function uploadFile(uploadUrl: string, file: Blob, { signal }: RequestOptions = {}): Promise<void> {
  return withNetworkErrors(signal, async () => {
    const response = await fetch(uploadUrl, {
      method: "PUT",
      headers: { "Content-Type": file.type },
      body: file,
      signal,
    });
    if (!response.ok) throw await toApiError(response);
  });
}
