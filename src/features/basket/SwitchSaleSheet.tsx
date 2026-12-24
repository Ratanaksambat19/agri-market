"use client";

import { useRouter } from "next/navigation";
import { Button } from "@/components/Button";
import { RichText } from "@/components/RichText";
import { Sheet } from "@/components/Sheet";
import { useSale } from "@/lib/api/hooks";
import { copy } from "@/lib/copy";
import { formatKg } from "@/lib/format";
import { sumKg, useBasket } from "./store";

interface Props {
  open: boolean;
  onClose: () => void;
  /** Runs after the basket is emptied. */
  onEmptied: () => void;
}

export function SwitchSaleSheet({ open, onClose, onEmptied }: Props) {
  const router = useRouter();
  const basket = useBasket((state) => state.basket);
  const sale = useSale(basket?.saleNumber);

  return (
    <Sheet open={open} title={copy.switchSale.title} onClose={onClose}>
      <p>
        <RichText
          text={copy.switchSale.text(
            formatKg(sumKg(basket?.quantities ?? {})),
            sale.data?.name ?? basket?.saleNumber ?? "",
          )}
        />
      </p>
      <Button
        onClick={() => {
          onClose();
          router.push("/basket");
        }}
      >
        {copy.switchSale.finish}
      </Button>
      <Button
        variant="secondary"
        onClick={() => {
          useBasket.getState().empty();
          onEmptied();
        }}
      >
        {copy.switchSale.empty}
      </Button>
    </Sheet>
  );
}
