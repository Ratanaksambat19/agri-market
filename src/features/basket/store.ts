import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { Sale, SaleProduct } from "@/lib/api/types";
import { safeStorage } from "@/lib/storage";

/** Product id to kg. Products with 0 kg are left out. */
export type Quantities = Record<string, number>;

interface Selection {
  saleNumber: string;
  quantities: Quantities;
}

interface BasketState {
  basket: Selection | null;
  /** What the buyer is choosing on a sale screen, before "Add to basket". */
  draft: Selection | null;
  dropoffPointId: string | null;
  phone: string;
  choose: (saleNumber: string, quantities: Quantities) => void;
  setBasket: (saleNumber: string, quantities: Quantities) => void;
  /** Moves goods chosen on a sale screen into the basket. */
  keepDraft: () => void;
  empty: () => void;
  setContact: (contact: { dropoffPointId?: string; phone?: string }) => void;
  reset: () => void;
}

const initial = { basket: null, draft: null, dropoffPointId: null, phone: "" };

const clean = (quantities: Quantities): Quantities =>
  Object.fromEntries(Object.entries(quantities).filter(([, kg]) => kg > 0));

export const useBasket = create<BasketState>()(
  persist(
    (set) => ({
      ...initial,
      choose: (saleNumber, next) =>
        set((state) => {
          const quantities = clean(next);
          const nothingLeft = Object.keys(quantities).length === 0;
          return {
            draft: { saleNumber, quantities },
            // Taking everything out on the sale screen also empties the basket.
            basket: nothingLeft && state.basket?.saleNumber === saleNumber ? null : state.basket,
          };
        }),
      setBasket: (saleNumber, next) => {
        const quantities = clean(next);
        const basket = Object.keys(quantities).length > 0 ? { saleNumber, quantities } : null;
        set({ basket, draft: null });
      },
      keepDraft: () =>
        set(({ draft }) => (draft && Object.keys(draft.quantities).length > 0 ? { basket: draft, draft: null } : {})),
      empty: () => set({ basket: null, draft: null }),
      setContact: (contact) => set(contact),
      reset: () => set(initial),
    }),
    { name: "agri-demo-basket", storage: createJSONStorage(() => safeStorage) },
  ),
);

/** Quantities for one sale: the current choice, or what is already in the basket. */
export function useQuantities(saleNumber: string): Quantities {
  return useBasket((state) => {
    if (state.draft?.saleNumber === saleNumber) return state.draft.quantities;
    if (state.basket?.saleNumber === saleNumber) return state.basket.quantities;
    return none;
  });
}
const none: Quantities = {};

export interface BasketLine {
  product: SaleProduct;
  kg: number;
  amount: number;
}

export function basketLines(sale: Sale, quantities: Quantities) {
  const lines: BasketLine[] = sale.products.flatMap((product) => {
    const kg = quantities[product.id] ?? 0;
    return kg > 0 ? [{ product, kg, amount: kg * product.pricePerKg }] : [];
  });
  return {
    lines,
    totalKg: lines.reduce((sum, line) => sum + line.kg, 0),
    total: lines.reduce((sum, line) => sum + line.amount, 0),
  };
}

export const sumKg = (quantities: Quantities) =>
  Object.values(quantities).reduce((sum, kg) => sum + kg, 0);
