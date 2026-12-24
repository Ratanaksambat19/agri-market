"use client";

import { useRef } from "react";
import { copy } from "@/lib/copy";
import { formatKg } from "@/lib/format";
import { hapticTap } from "@/lib/telegram";
import { MinusIcon, PlusIcon } from "./icons";

const round =
  "flex size-11 shrink-0 items-center justify-center rounded-full bg-primary text-white shadow-md active:bg-primary/90 disabled:bg-neutral-bg disabled:text-neutral";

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
    <div className={`flex items-center rounded-full ${kg > 0 ? "bg-white shadow-md" : ""}`}>
      {kg > 0 && (
        <div className="flex animate-open items-center">
          <button type="button" aria-label={copy.sale.removeOne(product)} onClick={() => change(kg - 1)} className={round}>
            <MinusIcon className="size-5" />
          </button>
          <span className="w-9 text-center text-lg font-semibold tabular-nums" aria-hidden="true">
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
        className={round}
      >
        <PlusIcon className="size-5" />
      </button>
      <span className="sr-only" aria-live="polite">
        {kg > 0 ? copy.sale.chosen(product, formatKg(kg)) : ""}
      </span>
    </div>
  );
}
