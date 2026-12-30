"use client";

import { useRef } from "react";
import type { Photo } from "@agri/api";
import { Button, Card, PhotoPicker } from "@agri/ui";
import { t } from "@/lib/i18n";
import { useUploadPhoto } from "@/queries/items";

/** "busy" from choosing a photo until it is uploaded. After "failed" the old photo is still there. */
export type PhotoState = "ready" | "busy" | "failed";

interface Props {
  photoUrl: string | null;
  state: PhotoState;
  onState: (change: (state: PhotoState) => PhotoState) => void;
  onPhoto: (photo: Photo) => void;
  disabled: boolean;
}

/** The photo, with a button that says what tapping it does. */
export function ItemFormPhoto({ photoUrl, state, onState, onPhoto, disabled }: Props) {
  const upload = useUploadPhoto();
  const box = useRef<HTMLDivElement>(null);
  return (
    <Card>
      <div ref={box} className="flex items-center gap-3">
        {/* After a failure the picker says so itself, with a button to try again. */}
        <div className={state === "failed" ? "min-w-0 flex-1" : ""}>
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
        </div>
        {state !== "failed" && (
          <div className="min-w-0 flex-1">
            <Button
              variant="secondary"
              disabled={disabled || state === "busy"}
              onClick={() => box.current?.querySelector<HTMLInputElement>("input[type=file]")?.click()}
            >
              {t(photoUrl ? "itemForm.photoChange" : "itemForm.photoAdd")}
            </Button>
          </div>
        )}
      </div>
    </Card>
  );
}
