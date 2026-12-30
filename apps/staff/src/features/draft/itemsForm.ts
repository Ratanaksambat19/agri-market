import { create } from "zustand";
import type { Item, SaleDetail, SaleItemInput } from "@agri/api";
import { useSession } from "@/auth";
import { changeNewSale, useNewSale } from "@/lib/newSale";

interface Choice {
  checked: boolean;
  /** Null while the box is empty. */
  kg: number | null;
  /** For 1 kg, in this sale only. Null while the box is empty. */
  price: number | null;
}

export interface ItemChoice extends Choice {
  item: Pick<Item, "id" | "nameKm" | "nameEn" | "photoUrl" | "pricePerKg" | "usualKg"> & { code?: string };
  /** In this draft, but hidden since. The sale cannot open with it. */
  hidden: boolean;
}

/** What someone ticked or typed and did not save yet, by item. */
type Typed = Record<string, Choice>;

const NEW = "new";
const NOTHING: Typed = {};

/** For each draft, and one for the new sale. Not in the screen, because Next.js only keeps the last three of those. */
const useTyped = create<Record<string, Typed>>(() => ({}));

// The next person may be someone else.
useSession.subscribe(({ signedIn, comeBack }) => {
  if (!signedIn && !comeBack) useTyped.setState({}, true);
});

/** What the sale gets. The price only when it is not the usual one, so a draft follows the item until someone types a price. */
const chosenOf = (rows: ItemChoice[]): SaleItemInput[] =>
  rows.flatMap(({ item, checked, kg, price }) =>
    checked && kg ? [{ itemId: item.id, offeredKg: kg, ...(price && price !== item.pricePerKg && { pricePerKg: price }) }] : [],
  );

/**
 * The ticks and numbers of step 1. A new sale writes each change to useNewSale, so nothing is lost with a reload.
 * A draft keeps them here until they are saved, on top of what the server has.
 */
export function useItemsForm(items: Item[], sale?: SaleDetail) {
  const key = sale?.number ?? NEW;
  const newItems = useNewSale((state) => state.items);
  const allTyped = useTyped();
  // Without items the new sale is another one than the last time, so what was typed then does not count.
  const typed = (sale || newItems ? allTyped[key] : undefined) ?? NOTHING;
  const saved: SaleItemInput[] = sale?.items ?? newItems ?? [];

  const startOf = (item: ItemChoice["item"]): Choice => {
    const start = saved.find(({ itemId }) => itemId === item.id);
    return { checked: start !== undefined, kg: start?.offeredKg ?? item.usualKg, price: start?.pricePerKg ?? item.pricePerKg };
  };
  const rowsWith = (typed: Typed): ItemChoice[] => {
    const toRow = (item: ItemChoice["item"], hidden: boolean): ItemChoice => ({ item, hidden, ...(typed[item.id] ?? startOf(item)) });
    const hidden = (sale?.items ?? []).filter(({ itemId }) => !items.some(({ id }) => id === itemId));
    return [
      // First, because something has to be done about them.
      ...hidden.map((item) => toRow({ ...item, id: item.itemId, usualKg: item.offeredKg }, true)),
      ...items.map((item) => toRow(item, false)),
    ];
  };

  function change(id: string, choice: Choice) {
    const next = { ...typed, [id]: choice };
    useTyped.setState({ [key]: next });
    if (!sale) changeNewSale({ items: chosenOf(rowsWith(next)) });
  }

  const rows = rowsWith(typed);
  const chosen = chosenOf(rows);
  return {
    rows,
    chosen,
    isChanged: rows.some(({ item, checked, kg, price }) => {
      const start = startOf(item);
      return checked !== start.checked || (checked && (kg !== start.kg || price !== start.price));
    }),
    /** A ticked item without a price. */
    needsPrice: rows.some(({ checked, price }) => checked && !price),
    /** An empty box gets the usual number, because a ticked row needs both. */
    tick: ({ item, kg, price }: ItemChoice, checked: boolean) =>
      change(item.id, checked ? { checked, kg: kg || item.usualKg, price: price || item.pricePerKg } : { checked, kg, price }),
    type: ({ item, price }: ItemChoice, kg: number | null) => change(item.id, { checked: Boolean(kg), kg, price: price || item.pricePerKg }),
    typePrice: ({ item, checked, kg }: ItemChoice, price: number | null) => change(item.id, { checked, kg, price }),
    /** Shows what the server has. */
    startAgain: () => useTyped.setState({ [key]: NOTHING }),
  };
}
