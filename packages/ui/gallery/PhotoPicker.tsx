"use client";

import { useEffect, useState } from "react";
import { PhotoPicker } from "../src";
import { Example } from "./Example";
import { PHOTO, wait } from "./samples";

export function PhotoPickerGallery() {
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  useEffect(() => () => {
    if (photoUrl) URL.revokeObjectURL(photoUrl);
  }, [photoUrl]);

  return (
    <>
      <Example name="empty, then uploads for 2 seconds">
        <PhotoPicker
          photoUrl={photoUrl}
          onPick={async (file) => {
            await wait(2000);
            setPhotoUrl(URL.createObjectURL(file));
          }}
        />
      </Example>
      <Example name="with a photo, and every upload fails">
        <PhotoPicker
          photoUrl={PHOTO}
          onPick={async () => {
            await wait(1000);
            throw new Error("No connection");
          }}
        />
      </Example>
      <Example name="disabled"><PhotoPicker disabled photoUrl={PHOTO} onPick={async () => {}} /></Example>
    </>
  );
}
