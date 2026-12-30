"use client";

import Link from "next/link";
import { BasketIcon } from "@agri/ui";
import { formatKg } from "@agri/shared";
import { t } from "@/lib/i18n";
import { useBasket } from "./store";

/** A round button that opens the basket. It shows the number of products from all sales, and goes away when there are none. */
export function FloatingBasket() {
  const goods = Object.values(useBasket()).flatMap((items) => Object.values(items));
  if (goods.length === 0) return null;
  return (
    <Link
      href="/basket"
      aria-label={t("salesList.openBasket", { kg: formatKg(goods.reduce((sum, kg) => sum + kg, 0)) })}
      className="absolute right-4 bottom-4 flex size-14 items-center justify-center rounded-full bg-primary text-white shadow-lg active:bg-primary/90"
    >
      <BasketIcon className="size-6" />
      <span className="absolute -top-1 -right-1 flex h-6 min-w-6 items-center justify-center rounded-full border-2 border-primary bg-white px-1 text-[13px] leading-none font-bold text-primary tabular-nums">
        {goods.length}
      </span>
    </Link>
  );
}
