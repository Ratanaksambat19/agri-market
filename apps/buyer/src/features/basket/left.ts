import { create } from "zustand";
import type { BasketChange, BuyerSale } from "@agri/api";
import { setKg, useBasket, type Basket } from "./store";

export type Lowered = Extract<BasketChange, { reason: "NOT_ENOUGH_LEFT" }>;

/** True after removeUnknown took something out, until the buyer leaves the basket. */
export const useTookUnknown = create(() => false);

/** The goods of open sales of which the basket holds more than is left. Other buyers were faster. */
export function findLowered(basket: Basket, sales: BuyerSale[]): Lowered[] {
  return sales
    .filter(({ isOpen }) => isOpen)
    .flatMap(({ number, items }) =>
      items.flatMap(({ id, leftKg }): Lowered[] => {
        const wantedKg = basket[number]?.[id] ?? 0;
        return wantedKg > leftKg
          ? [{ reason: "NOT_ENOUGH_LEFT", saleNumber: number, saleItemId: id, wantedKg, leftKg }]
          : [];
      }),
    );
}

/** The basket as it can be ordered. An item with 0 kg gets no row from basketGroups. */
export const withLowered = (basket: Basket, lowered: Lowered[]): Basket =>
  lowered.reduce(
    (rest, { saleNumber, saleItemId, leftKg }) => ({ ...rest, [saleNumber]: { ...rest[saleNumber], [saleItemId]: leftKg } }),
    basket,
  );

/** Writes it into the stored basket. Goods that have gone since, such as after an order, do not come back. */
export function keepLowered(lowered: Lowered[]): void {
  for (const { saleNumber, saleItemId, leftKg } of lowered) {
    const kg = useBasket.getState()[saleNumber]?.[saleItemId] ?? 0;
    if (kg > leftKg) setKg(saleNumber, saleItemId, leftKg);
  }
}
