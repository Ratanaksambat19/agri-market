"use client";

import { useState } from "react";
import { t } from "@agri/shared";
import { Button } from "./Button";
import { ProductPicture } from "./ProductPicture";
import { Spinner } from "./Spinner";

interface Props {
  /** Null while there is no photo. */
  photoUrl: string | null;
  /** Uploads the photo. The old one stays on screen until photoUrl changes. */
  onPick: (file: Blob) => Promise<void>;
  disabled?: boolean;
}

/** Opens the phone's own choice of camera or photos. */
export function PhotoPicker({ photoUrl, onPick, disabled = false }: Props) {
  const [sending, setSending] = useState(false);
  /** The photo that did not upload, for "Try again". */
  const [failed, setFailed] = useState<Blob | null>(null);

  async function send(file: Blob) {
    setSending(true);
    setFailed(null);
    try {
      await onPick(file);
    } catch {
      setFailed(file);
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="flex items-center gap-3">
      <label className="relative shrink-0 cursor-pointer overflow-hidden rounded-[10px] border border-control has-disabled:cursor-default has-disabled:opacity-60 has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary">
        <ProductPicture photoUrl={photoUrl} size="large" />
        <input
          type="file"
          accept="image/*"
          aria-label={t("common.choosePhoto")}
          disabled={disabled || sending}
          onChange={(event) => {
            const file = event.target.files?.[0];
            // So the same photo can be chosen again.
            event.target.value = "";
            if (file) void send(file);
          }}
          className="absolute inset-0 size-full opacity-0"
        />
        {sending && (
          <span role="status" className="absolute inset-0 flex items-center justify-center bg-white/70 text-primary">
            <Spinner />
            <span className="sr-only">{t("common.loading")}</span>
          </span>
        )}
      </label>
      {failed && (
        <div role="alert" className="min-w-0 flex-1">
          <p className="mb-1.5 text-sm font-medium text-danger">{t("error.title")}</p>
          <Button variant="secondary" disabled={disabled} onClick={() => send(failed)}>{t("common.tryAgain")}</Button>
        </div>
      )}
    </div>
  );
}
