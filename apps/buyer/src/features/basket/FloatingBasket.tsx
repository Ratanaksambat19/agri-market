"use client";

import Link from "next/link";
import { useEffect } from "react";
import { BasketIcon } from "@/components/icons";
import { formatKg } from "@/lib/format";
import { t } from "@/lib/i18n";
import { sumKg, useBasket } from "./store";

/** A round button that opens the basket. It shows the number of products, and hides when there are none. */
export function FloatingBasket() {
  const basket = useBasket((state) => state.basket);
  // Goods chosen on a sale screen are kept, even when the buyer left without "Add to basket".
  useEffect(() => useBasket.getState().keepDraft(), []);
  if (!basket) return null;
  return (
    <Link
      href="/basket"
      aria-label={t("sales.openBasket", { kg: formatKg(sumKg(basket.quantities)) })}
      className="absolute right-4 bottom-4 flex size-14 items-center justify-center rounded-full bg-primary text-white shadow-lg active:bg-primary/90"
    >
      <BasketIcon className="size-6" />
      <span className="absolute -top-1 -right-1 flex h-6 min-w-6 items-center justify-center rounded-full border-2 border-primary bg-white px-1 text-[13px] leading-none font-bold text-primary tabular-nums">
        {Object.keys(basket.quantities).length}
      </span>
    </Link>
  );
}
