"use client";

import type { Photo } from "@agri/api";
import { PhotoPicker } from "@agri/ui";
import { useUploadPhoto } from "@/queries/items";

/** "busy" from choosing a photo until it is uploaded. After "failed" the old photo is still there. */
export type PhotoState = "ready" | "busy" | "failed";

interface Props {
  photoUrl: string | null;
  onState: (change: (state: PhotoState) => PhotoState) => void;
  onPhoto: (photo: Photo) => void;
  disabled: boolean;
}

/** After a failure the picker says so itself, with a button to try again. */
export function ItemFormPhoto({ photoUrl, onState, onPhoto, disabled }: Props) {
  const upload = useUploadPhoto();
  return (
    <PhotoPicker
      photoUrl={photoUrl}
      disabled={disabled}
      onPick={async (file) => {
        onPhoto(await upload.mutateAsync(file));
        onState(() => "ready");
      }}
      // It ends without a photo when the file cannot be read or did not upload.
      onBusy={(busy) => onState((last) => (busy ? "busy" : last === "busy" ? "failed" : last))}
    />
  );
}
