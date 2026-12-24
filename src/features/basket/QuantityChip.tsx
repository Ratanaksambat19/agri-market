"use client";

import { useEffect, useRef, useState } from "react";
import { MinusIcon, PlusIcon } from "@/components/icons";
import { formatKg } from "@/lib/format";
import { t } from "@/lib/i18n";
import { hapticTap } from "@/lib/telegram";

interface Props {
  product: string;
  kg: number;
  max: number;
  onChange: (kg: number) => void;
}

// The outline is 28 px high, but the buttons are 44 px so they stay easy to tap.
const button = "relative flex h-11 items-center justify-center rounded-full text-primary disabled:text-neutral";

/** An outlined circle with the quantity. A tap opens it to "− 1 +", and a tap elsewhere closes it. */
export function QuantityChip({ product, kg, max, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    // focusin closes it for people who use a keyboard.
    const close = (event: Event) => {
      if (!box.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("focusin", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("focusin", close);
    };
  }, [open]);

  function change(next: number) {
    hapticTap();
    onChange(next);
  }

  // Always rendered, so closing can slide too. "invisible" also hides them from screen readers and the keyboard.
  const side = `${button} overflow-hidden transition-[width,opacity,visibility] duration-200 ease-out ${open ? "w-11" : "invisible w-0 opacity-0"}`;

  // text-sm, because at 15 px browsers round the number to half a pixel above the middle.
  return (
    <div ref={box} className="relative flex items-center">
      <div className="absolute inset-2 rounded-full border-[1.5px] border-primary bg-white" />
      <button type="button" aria-label={t("sale.removeOne", { product })} onClick={() => change(kg - 1)} className={side}>
        <MinusIcon className="size-3.5" />
      </button>
      <button
        type="button"
        aria-label={t("basket.changeQuantity", { product, kg: formatKg(kg) })}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className={`${button} text-sm font-semibold tabular-nums transition-[min-width,padding] duration-200 ease-out ${open ? "min-w-6" : "min-w-11 px-3.5"}`}
      >
        {kg}
      </button>
      <button type="button" aria-label={t("sale.addOne", { product })} disabled={kg >= max} onClick={() => change(kg + 1)} className={side}>
        <PlusIcon className="size-3.5" />
      </button>
      <span className="sr-only" aria-live="polite">{t("sale.chosen", { product, kg: formatKg(kg) })}</span>
    </div>
  );
}
