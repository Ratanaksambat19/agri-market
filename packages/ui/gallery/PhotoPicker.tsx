"use client";

import { useEffect, useState } from "react";
import { PhotoPicker } from "../src";
import { Example } from "./Example";
import { PHOTO, wait } from "./samples";

/** Shows the photo that a screen would send, with its size. */
function Uploads({ name, start, failures = 0 }: { name: string; start: string | null; failures?: number }) {
  const [photo, setPhoto] = useState<{ url: string; bytes: number } | null>(null);
  const [left, setLeft] = useState(failures);
  const [size, setSize] = useState("");
  useEffect(() => () => {
    if (photo) URL.revokeObjectURL(photo.url);
  }, [photo]);

  return (
    <Example name={`${name}${size && `. Sent: ${size}`}`}>
      <PhotoPicker
        photoUrl={photo?.url ?? start}
        onPick={async (file) => {
          await wait(1500);
          if (left > 0) {
            setLeft(left - 1);
            throw new Error("No connection");
          }
          setPhoto({ url: URL.createObjectURL(file), bytes: file.size });
        }}
      />
      {photo && (
        // eslint-disable-next-line @next/next/no-img-element -- A photo of this page only.
        <img
          src={photo.url}
          alt="Sent"
          onLoad={({ currentTarget: { naturalWidth, naturalHeight } }) =>
            setSize(`${naturalWidth} × ${naturalHeight} px, ${Math.round(photo.bytes / 1000)} kB`)}
          className="max-h-80 self-start border border-line"
        />
      )}
    </Example>
  );
}

export function PhotoPickerGallery() {
  return (
    <>
      <Uploads name="empty, then uploads for 1.5 seconds. A file that is not a photo, such as a PDF, asks for another one" start={null} />
      <Uploads name="with a photo, and the first upload fails" start={PHOTO} failures={1} />
      <Uploads name="with a photo, and every upload fails" start={PHOTO} failures={Infinity} />
      <Example name="disabled"><PhotoPicker disabled photoUrl={PHOTO} onPick={async () => {}} /></Example>
    </>
  );
}
