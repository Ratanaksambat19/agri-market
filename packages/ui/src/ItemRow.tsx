"use client";

import { useState, type ReactNode } from "react";
import { ProductPicture } from "./ProductPicture";

export interface ItemRowProps {
  /** Null, or a photo that cannot load, shows an icon. */
  photoUrl: string | null;
  name: string;
  detail?: string;
  detail2?: string;
  /** On the right, such as a price or a number field. */
  end?: ReactNode;
  size?: "small" | "large";
}

/** With large text on the phone there is no room for both. Then the end goes below, and the name keeps a whole line. */
export const itemRow = "flex flex-wrap items-center gap-x-3 gap-y-2";
/** Less than this makes the end go below. */
export const itemStart = "min-w-0 grow basis-32";
export const itemEnd = "ml-auto max-w-full shrink-0 break-words";

/** The photo and text, without the end. CheckRow uses it too. */
export function ItemText({ photoUrl, name, detail, detail2, size = "small" }: Omit<ItemRowProps, "end">) {
  const [broken, setBroken] = useState<string | null>(null);
  return (
    // Only the photo can fail to load in here. The browser would leave its place empty.
    <span onErrorCapture={() => setBroken(photoUrl)} className={`flex flex-wrap items-center gap-x-3 gap-y-1 ${itemStart}`}>
      <ProductPicture photoUrl={photoUrl === broken ? null : photoUrl} size={size === "large" ? "large" : "medium"} />
      {/* Goes below the photo when there is only room for a letter or two. */}
      <span className="min-w-0 grow basis-14 break-words">
        <span className="block font-semibold">{name}</span>
        {detail && <span className="block text-sm/normal text-muted">{detail}</span>}
        {detail2 && <span className="block text-sm/normal text-muted">{detail2}</span>}
      </span>
    </span>
  );
}

export function ItemRow({ end, ...item }: ItemRowProps) {
  return (
    <div className={itemRow}>
      <ItemText {...item} />
      {end && <div className={itemEnd}>{end}</div>}
    </div>
  );
}
