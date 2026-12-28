import { create } from "zustand";
import type { BasketChange, BuyerSale, BuyerSaleItem, Kg, PlaceOrderInput, Riel } from "@agri/api";

// A simple version for the shell. DATA-9 finishes it: it saves the basket on the phone as "agri-basket-v3",
// remembers the last changes, and adds the tests. The names and arguments stay the same.

/** Sale number, then sale item id, then kg. One basket holds goods from many sales. */
export type Basket = Record<string, Record<string, Kg>>;

export interface BasketLine {
  item: BuyerSaleItem;
  kg: Kg;
  amount: Riel;
}

/** The goods of one sale. */
export interface BasketGroup {
  sale: BuyerSale;
  lines: BasketLine[];
  kg: Kg;
  amount: Riel;
}

export const useBasket = create<Basket>(() => ({}));

/** 0 removes the item, and the sale when it is empty. */
export function setKg(saleNumber: string, saleItemId: string, kg: Kg): void {
  const items = { ...useBasket.getState()[saleNumber], [saleItemId]: kg };
  if (kg <= 0) delete items[saleItemId];
  if (Object.keys(items).length === 0) removeSale(saleNumber);
  else useBasket.setState({ [saleNumber]: items });
}

export function removeSale(saleNumber: string): void {
  const basket = { ...useBasket.getState() };
  delete basket[saleNumber];
  useBasket.setState(basket, true);
}

/** What the server says after BASKET_CHANGED. */
export function applyChanges(changes: BasketChange[]): void {
  for (const change of changes) {
    if (change.reason === "SALE_CLOSED") removeSale(change.saleNumber);
    else setKg(change.saleNumber, change.saleItemId, change.leftKg);
  }
}

export const clear = () => useBasket.setState({}, true);

/** One group for each sale in `sales`. A closed sale stays in the list, but not in the totals. */
export function basketGroups(basket: Basket, sales: BuyerSale[]) {
  const groups = sales.flatMap((sale): BasketGroup[] => {
    const lines = sale.items.flatMap((item): BasketLine[] => {
      const kg = basket[sale.number]?.[item.id] ?? 0;
      return kg > 0 ? [{ item, kg, amount: kg * item.pricePerKg }] : [];
    });
    return lines.length > 0 ? [{ sale, lines, ...total(lines) }] : [];
  });
  return { groups, ...total(groups.filter(({ sale }) => sale.isOpen)) };
}

const total = (parts: { kg: Kg; amount: Riel }[]) => ({
  kg: parts.reduce((sum, part) => sum + part.kg, 0),
  amount: parts.reduce((sum, part) => sum + part.amount, 0),
});

export const toOrderInput = (basket: Basket, dropoffPointId: string, phone: string): PlaceOrderInput => ({
  dropoffPointId,
  phone,
  sales: Object.entries(basket).map(([saleNumber, items]) => ({
    saleNumber,
    items: Object.entries(items).map(([saleItemId, kg]) => ({ saleItemId, kg })),
  })),
});
