import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { BasketChange, BuyerSale, BuyerSaleItem, Kg, PlaceOrderInput, Riel } from "@agri/api";
import { safeStorage } from "@agri/shared";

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

// A new name, so a basket of version 2 is ignored.
const NAME = "agri-basket-v3";

/** What is on the phone can be broken, or changed by hand. Keeps only whole kg, and no empty sale. */
function readBasket(saved: unknown): Basket {
  const sales = Object.entries(Object(saved)).map(([saleNumber, items]) => {
    const goods = Object.entries(Object(items)).filter(([, kg]) => Number.isInteger(kg) && (kg as Kg) > 0);
    return [saleNumber, Object.fromEntries(goods)] as [string, Record<string, Kg>];
  });
  return Object.fromEntries(sales.filter(([, items]) => Object.keys(items).length > 0));
}

/**
 * The basket, also after a reload. When storage is full or blocked, it lasts until the app closes.
 * The server renders an empty one, and so does React while it takes over that page.
 */
export const useBasket = create<Basket>()(
  persist(() => ({}), {
    name: NAME,
    storage: createJSONStorage(() => safeStorage),
    merge: readBasket,
  }),
);

// Another tab changed the basket. Without this, the next change here would undo that one.
// The key is null when all storage was cleared.
if (typeof window !== "undefined") {
  window.addEventListener("storage", ({ key }) => {
    if (key === NAME || key === null) void useBasket.persist.rehydrate();
  });
}

/** The basket with this many kg. 0 removes the item, and the sale when it is empty. */
function withKg(basket: Basket, saleNumber: string, saleItemId: string, kg: Kg): Basket {
  const items = { ...basket[saleNumber], [saleItemId]: kg };
  if (kg <= 0) delete items[saleItemId];
  return Object.keys(items).length === 0 ? withoutSale(basket, saleNumber) : { ...basket, [saleNumber]: items };
}

function withoutSale(basket: Basket, saleNumber: string): Basket {
  const rest = { ...basket };
  delete rest[saleNumber];
  return rest;
}

/** 0 removes the item, and the sale when it is empty. */
export const setKg = (saleNumber: string, saleItemId: string, kg: Kg) =>
  useBasket.setState((basket) => withKg(basket, saleNumber, saleItemId, kg), true);

export const removeSale = (saleNumber: string) => useBasket.setState((basket) => withoutSale(basket, saleNumber), true);

/**
 * What the last BASKET_CHANGED changed, so the basket can explain it. It stays until the next one, clear() or
 * forgetChanges(), and is not saved on the phone. When everything was taken out, only this tells why the basket is empty.
 * A change has no names. useSalesByNumber finds them, also for a closed sale.
 */
export const useBasketChanges = create<BasketChange[]>(() => []);

export const forgetChanges = () => useBasketChanges.setState([], true);

/** What the server says after BASKET_CHANGED. It only ever takes goods out. */
export function applyChanges(changes: BasketChange[]): void {
  useBasketChanges.setState(changes, true);
  // All in one step, so no screen shows a basket that is half changed.
  useBasket.setState(
    (basket) =>
      changes.reduce((rest, change) => {
        if (change.reason === "SALE_CLOSED") return withoutSale(rest, change.saleNumber);
        // The buyer may have taken it out in another tab since. Then it must not come back.
        const kg = rest[change.saleNumber]?.[change.saleItemId] ?? 0;
        return withKg(rest, change.saleNumber, change.saleItemId, Math.min(kg, change.leftKg));
      }, basket),
    true,
  );
}

/**
 * Takes out sales and goods that the server no longer has. They get no card from basketGroups, but they would still be
 * in the order, and the server refuses all of it as invalid. A closed sale stays, because the server still knows it.
 *
 * Call it in an effect when the sales have loaded, with `groups.map(({ sale }) => sale)`: each sale of the basket must
 * be in `sales`, or it goes away. True when it took something out, so the screen can say so.
 */
export function removeUnknown(sales: BuyerSale[]): boolean {
  const basket = useBasket.getState();
  const known = readBasket(
    Object.fromEntries(
      Object.entries(basket).map(([saleNumber, goods]) => {
        const items = sales.find(({ number }) => number === saleNumber)?.items ?? [];
        return [saleNumber, Object.fromEntries(Object.entries(goods).filter(([id]) => items.some((item) => item.id === id)))];
      }),
    ),
  );
  const count = (one: Basket) => Object.values(one).flatMap(Object.keys).length;
  if (count(known) === count(basket)) return false;
  useBasket.setState(known, true);
  return true;
}

export function clear(): void {
  useBasket.setState({}, true);
  forgetChanges();
}

/**
 * One group for each sale in `sales`. A closed sale stays in the list, but not in the totals.
 * Goods that the server no longer knows have no group, though they are still in the basket. See removeUnknown.
 */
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
