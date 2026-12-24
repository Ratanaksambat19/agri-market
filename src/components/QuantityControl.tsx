"use client";

import { useRef } from "react";
import { t } from "@/lib/i18n";
import { formatKg } from "@/lib/format";
import { hapticTap } from "@/lib/telegram";
import { MinusIcon, PlusIcon } from "./icons";

// The circle is 32 px, but the button around it is 44 px so it stays easy to tap.
const tapArea = "group flex size-11 shrink-0 items-center justify-center rounded-full focus-visible:outline-none";
const circle =
  "flex size-8 items-center justify-center rounded-full bg-primary text-white shadow-md group-active:bg-primary/90 group-disabled:bg-neutral-bg group-disabled:text-neutral group-focus-visible:outline-3 group-focus-visible:outline-offset-2 group-focus-visible:outline-primary";

const slide = "duration-200 ease-out";

interface Props {
  product: string;
  kg: number;
  max: number;
  onChange: (kg: number) => void;
}

/** A floating "+" that opens to "− 1 +". Buyers cannot type a number. */
export function QuantityControl({ product, kg, max, onChange }: Props) {
  const plus = useRef<HTMLButtonElement>(null);
  const open = kg > 0;

  function change(next: number) {
    hapticTap();
    onChange(next);
    // The minus button is about to slide away, so keep keyboard focus here.
    if (next === 0) plus.current?.focus();
  }

  return (
    <div className="relative flex items-center">
      {/* The white pill grows out from behind the "+", and shrinks back when closing. */}
      <div
        className={`absolute inset-y-1.5 right-1.5 rounded-full bg-white transition-[width] ${slide} ${open ? "w-[calc(100%-0.75rem)] shadow-md" : "w-8"}`}
      />
      {/* Always rendered, so closing can slide too. "invisible" also hides it from screen readers and the keyboard.
          The outer box ends behind the "+", so nothing shows on its other side. */}
      <div className="relative -mr-6 overflow-clip pr-6">
        <div
          className={`flex items-center transition-[translate,opacity,visibility] ${slide} ${open ? "" : "invisible translate-x-[68px] opacity-0"}`}
        >
          <button type="button" aria-label={t("sale.removeOne", { product })} onClick={() => open && change(kg - 1)} className={tapArea}>
            <span className={circle}><MinusIcon className="size-4" /></span>
          </button>
          <span className="w-6 text-center text-base font-semibold tabular-nums" aria-hidden="true">
            {/* Shows 1, not 0, while it slides away. */}
            {Math.max(kg, 1)}
          </span>
        </div>
      </div>
      <button
        ref={plus}
        type="button"
        aria-label={t("sale.addOne", { product })}
        disabled={kg >= max}
        onClick={() => change(kg + 1)}
        className={`relative ${tapArea}`}
      >
        <span className={circle}><PlusIcon className="size-4" /></span>
      </button>
      <span className="sr-only" aria-live="polite">
        {kg > 0 ? t("sale.chosen", { product, kg: formatKg(kg) }) : ""}
      </span>
    </div>
  );
}
