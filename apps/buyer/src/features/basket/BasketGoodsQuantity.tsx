"use client";

import { useEffect, useEffectEvent, useRef } from "react";
import { formatKg } from "@agri/shared";
import { MinusIcon, PlusIcon } from "@agri/ui";
import { t } from "@/lib/i18n";

interface Props {
  product: string;
  kg: number;
  max: number;
  open: boolean;
  onOpen: (open: boolean) => void;
  onChange: (kg: number) => void;
}

// The outline is 28 px high, but the buttons are 44 px so they stay easy to tap.
const button =
  "group relative flex h-11 items-center justify-center rounded-full text-primary disabled:text-neutral focus-visible:outline-offset-0";

/** An outlined circle with the quantity. A tap opens it to "− 2 +", and a tap elsewhere closes it. */
export function BasketGoodsQuantity({ product, kg, max, open, onOpen, onChange }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const number = useRef<HTMLButtonElement>(null);
  const close = useEffectEvent((event: Event) => {
    if (!box.current?.contains(event.target as Node)) onOpen(false);
  });

  useEffect(() => {
    if (!open) return;
    const listener = (event: Event) => close(event);
    // "click" and not "pointerdown", so a scroll keeps it open. "focusin" is for people who use a keyboard.
    // Capture: the tap on another quantity first closes this one, and then opens that one.
    document.addEventListener("click", listener, true);
    document.addEventListener("focusin", listener);
    return () => {
      document.removeEventListener("click", listener, true);
      document.removeEventListener("focusin", listener);
    };
  }, [open]);

  function removeOne() {
    // The minus button goes away while the sheet asks. The focus comes back to the number.
    if (kg === 1) number.current?.focus();
    onChange(kg - 1);
  }

  // Always rendered, so closing can slide too. "invisible" also hides them from screen readers and the keyboard.
  const side = `${button} overflow-hidden transition-[width,opacity,visibility] duration-200 ease-out ${open ? "w-11" : "invisible w-0 opacity-0"}`;
  const icon = "flex size-7 items-center justify-center rounded-full group-active:bg-primary-tint";

  return (
    <div ref={box} className="relative flex items-center">
      <div className="absolute inset-2 rounded-full border border-primary bg-white" />
      <button type="button" aria-label={t("basketGoods.removeOne", { product })} onClick={removeOne} className={side}>
        <span className={icon}><MinusIcon className="size-3.5" /></span>
      </button>
      <button
        ref={number}
        type="button"
        aria-label={t("basketGoods.changeQuantity", { product, kg: formatKg(kg) })}
        aria-expanded={open}
        onClick={() => onOpen(!open)}
        className={`${button} text-sm font-semibold tabular-nums transition-[min-width,padding] duration-200 ease-out ${open ? "min-w-6" : "min-w-11 px-3.5"}`}
      >
        {kg}
      </button>
      <button
        type="button"
        aria-label={t("basketGoods.addOne", { product })}
        disabled={kg >= max}
        onClick={() => onChange(kg + 1)}
        className={side}
      >
        <span className={icon}><PlusIcon className="size-3.5" /></span>
      </button>
      <span className="sr-only" aria-live="polite">{open ? t("basketGoods.chosen", { product, kg: formatKg(kg) }) : ""}</span>
    </div>
  );
}
