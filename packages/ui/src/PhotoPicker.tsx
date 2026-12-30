"use client";

import { useRef, useState } from "react";
import { t } from "@agri/shared";
import { Button } from "./Button";
import { PictureIcon } from "./icons";
import { Spinner } from "./Spinner";

/** The longest side of the photo that is sent, in px. */
const LONGEST = 1200;
/** A photo with very much detail is saved again with less quality, until it is smaller than this many bytes. */
const LARGEST = 1_000_000;
const QUALITIES = [0.85, 0.7, 0.5, 0.3];

const toJpeg = (canvas: HTMLCanvasElement, quality: number) =>
  new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("The photo could not be saved"))), "image/jpeg", quality),
  );

/**
 * A smaller JPEG of the photo, the right way up. Only the picture itself is drawn, so the place where it was
 * taken and everything else in the file stay on the phone. Fails when the browser cannot read the file.
 */
async function prepare(file: Blob): Promise<Blob> {
  const url = URL.createObjectURL(file);
  const canvas = document.createElement("canvas");
  try {
    // Not createImageBitmap or decode(): those unpack all 48 megapixels, about 190 MB. An <img> that is drawn
    // small can be unpacked small. The browser turns it by itself, so its width and height are already right.
    const photo = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error("This file is not a photo that the browser can read"));
      image.src = url;
    });
    const { naturalWidth: width, naturalHeight: height } = photo;
    const scale = Math.min(1, LONGEST / Math.max(width, height));
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const context = canvas.getContext("2d");
    if (!context || !width || !height) throw new Error("The photo could not be drawn");
    // JPEG has no transparent parts. Without this they become black.
    context.fillStyle = "white";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.imageSmoothingQuality = "high";
    context.drawImage(photo, 0, 0, canvas.width, canvas.height);

    let result = await toJpeg(canvas, QUALITIES[0]);
    for (const quality of QUALITIES.slice(1)) {
      if (result.size < LARGEST) break;
      result = await toJpeg(canvas, quality);
    }
    return result;
  } finally {
    URL.revokeObjectURL(url);
    // Safari keeps the memory of a canvas for a while, unless it is empty.
    canvas.width = canvas.height = 0;
  }
}

interface Props {
  /** Null while there is no photo. */
  photoUrl: string | null;
  /** Uploads the photo: a JPEG of at most 1,200 px. The old one stays on screen until photoUrl changes. */
  onPick: (file: Blob) => Promise<void>;
  /**
   * True from the moment a photo is chosen until onPick has ended, also when that fails. Making a photo smaller
   * takes a second or two on a weak phone, before onPick is called. A form that is saved then must wait for it.
   */
  onBusy?: (busy: boolean) => void;
  disabled?: boolean;
}

/** A wide box, with the photo in it once there is one. Tapping it opens the phone's own choice of camera or photos. */
export function PhotoPicker({ photoUrl, onPick, onBusy, disabled = false }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [sending, setSending] = useState(false);
  /** The photo that did not upload, for "Try again". "unreadable" needs another photo. */
  const [failed, setFailed] = useState<Blob | "unreadable" | null>(null);

  async function send(getPhoto: () => Promise<Blob>) {
    setSending(true);
    setFailed(null);
    onBusy?.(true);
    let photo: Blob | undefined;
    try {
      photo = await getPhoto();
      await onPick(photo);
    } catch {
      setFailed(photo ?? "unreadable");
    } finally {
      setSending(false);
      onBusy?.(false);
    }
  }

  const text = t(photoUrl ? "common.changePhoto" : "common.addPhoto");
  return (
    <div className="flex flex-col gap-2.5">
      <label
        className={`relative flex cursor-pointer flex-col items-center justify-center gap-1.5 overflow-hidden rounded-card text-center font-semibold has-disabled:cursor-default has-disabled:opacity-60 has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary ${
          photoUrl ? "h-55 bg-produce" : "min-h-37.5 border-2 border-dashed border-control bg-neutral-bg"
        }`}
      >
        {photoUrl ? (
          <>
            {/* It fills the box as on the other screens. Many photos have a white background. Multiply lets the colour of the box show through it. */}
            {/* eslint-disable-next-line @next/next/no-img-element -- From the API's own storage, or a photo of this phone. */}
            <img src={photoUrl} alt="" width={220} height={220} className="absolute inset-0 size-full object-cover mix-blend-multiply" />
            <span className="absolute right-2.5 bottom-2.5 flex min-h-11 items-center rounded-button border-2 border-primary bg-white px-3.5 text-primary">
              {text}
            </span>
          </>
        ) : (
          <>
            <PictureIcon className="size-7 text-muted" />
            <span className="px-3.5">{text}</span>
          </>
        )}
        <input
          ref={input}
          type="file"
          accept="image/*"
          aria-label={text}
          disabled={disabled}
          // Not "disabled", which would take the focus away.
          aria-disabled={sending || undefined}
          onClick={(event) => {
            if (sending) event.preventDefault();
          }}
          onChange={(event) => {
            const file = event.target.files?.[0];
            // So the same photo can be chosen again.
            event.target.value = "";
            if (file && !sending) void send(() => prepare(file));
          }}
          className="absolute inset-0 size-full cursor-pointer opacity-0 disabled:cursor-default"
        />
        {sending && (
          <span role="status" className={`absolute inset-0 flex items-center justify-center text-primary ${photoUrl ? "bg-white/70" : "bg-neutral-bg"}`}>
            <Spinner />
            <span className="sr-only">{t("common.loading")}</span>
          </span>
        )}
      </label>
      {failed && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
          <p className="min-w-0 flex-1 basis-40 text-sm font-medium text-danger">{t(failed === "unreadable" ? "common.photoUnreadable" : "common.photoNotSent")}</p>
          <div className="shrink-0">
            {failed === "unreadable" ? (
              <Button variant="secondary" disabled={disabled} onClick={() => input.current?.click()}>{t("common.choosePhoto")}</Button>
            ) : (
              <Button
                variant="secondary"
                disabled={disabled}
                onClick={() => {
                  // This button goes away.
                  input.current?.focus();
                  void send(async () => failed);
                }}
              >
                {t("common.tryAgain")}
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
