import type { ReactNode } from "react";
import { ProductPicture } from "./ProductPicture";

export interface ItemRowProps {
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
  return (
    <span className="flex min-w-0 flex-1 items-center gap-3">
      <ProductPicture photoUrl={photoUrl} size={size === "large" ? "large" : "medium"} />
      <span className="min-w-0 flex-1 break-words">
        <span className="block font-semibold">{name}</span>
        {detail && <span className="block text-sm text-muted">{detail}</span>}
        {detail2 && <span className="block text-sm text-muted">{detail2}</span>}
      </span>
    </span>
  );
}

export function ItemRow({ end, ...item }: ItemRowProps) {
  return (
    <div className="flex items-center gap-3">
      <ItemText {...item} />
      {end && <div className="shrink-0">{end}</div>}
    </div>
  );
}
