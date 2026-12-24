"use client";

import { useRef } from "react";
import { copy } from "@/lib/copy";
import { formatKg } from "@/lib/format";
import { hapticTap } from "@/lib/telegram";
import { MinusIcon, PlusIcon } from "./icons";

// The circle is 32 px, but the button around it is 44 px so it stays easy to tap.
const tapArea = "group flex size-11 shrink-0 items-center justify-center rounded-full focus-visible:outline-none";
const circle =
  "flex size-8 items-center justify-center rounded-full bg-primary text-white shadow-md group-active:bg-primary/90 group-disabled:bg-neutral-bg group-disabled:text-neutral group-focus-visible:outline-3 group-focus-visible:outline-offset-2 group-focus-visible:outline-primary";

interface Props {
  product: string;
  kg: number;
  max: number;
  onChange: (kg: number) => void;
}

/** A floating "+" that opens to "− 1 +". Buyers cannot type a number. */
export function QuantityControl({ product, kg, max, onChange }: Props) {
  const plus = useRef<HTMLButtonElement>(null);

  function change(next: number) {
    hapticTap();
    onChange(next);
    // The minus button is about to go away, so keep keyboard focus here.
    if (next === 0) plus.current?.focus();
  }

  return (
    <div className="relative flex items-center">
      {kg > 0 && <div className="absolute inset-1.5 rounded-full bg-white shadow-md" />}
      {kg > 0 && (
        <div className="relative flex animate-open items-center">
          <button type="button" aria-label={copy.sale.removeOne(product)} onClick={() => change(kg - 1)} className={tapArea}>
            <span className={circle}><MinusIcon className="size-4" /></span>
          </button>
          <span className="w-6 text-center text-base font-semibold tabular-nums" aria-hidden="true">
            {kg}
          </span>
        </div>
      )}
      <button
        ref={plus}
        type="button"
        aria-label={copy.sale.addOne(product)}
        disabled={kg >= max}
        onClick={() => change(kg + 1)}
        className={`relative ${tapArea}`}
      >
        <span className={circle}><PlusIcon className="size-4" /></span>
      </button>
      <span className="sr-only" aria-live="polite">
        {kg > 0 ? copy.sale.chosen(product, formatKg(kg)) : ""}
      </span>
    </div>
  );
}
