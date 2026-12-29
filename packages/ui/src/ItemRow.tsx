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

/** The photo and text, without the end. CheckRow uses it too. */
export function ItemText({ photoUrl, name, detail, detail2, size = "small" }: Omit<ItemRowProps, "end">) {
  const [broken, setBroken] = useState<string | null>(null);
  return (
    // Only the photo can fail to load in here. The browser would leave its place empty.
    <span onErrorCapture={() => setBroken(photoUrl)} className="flex min-w-0 flex-1 items-center gap-3">
      <ProductPicture photoUrl={photoUrl === broken ? null : photoUrl} size={size === "large" ? "large" : "medium"} />
      <span className="min-w-0 flex-1 break-words">
        <span className="block font-semibold">{name}</span>
        {detail && <span className="block text-sm/normal text-muted">{detail}</span>}
        {detail2 && <span className="block text-sm/normal text-muted">{detail2}</span>}
      </span>
    </span>
  );
}

/** Never more than half of the row, so there is always room for the name. */
export const itemEnd = "max-w-1/2 shrink-0 break-words";

export function ItemRow({ end, ...item }: ItemRowProps) {
  return (
    <div className="flex items-center gap-3">
      <ItemText {...item} />
      {end && <div className={itemEnd}>{end}</div>}
    </div>
  );
}
