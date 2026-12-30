import { create } from "zustand";
import type { Item, SaleDetail, SaleItemInput } from "@agri/api";
import { useSession } from "@/auth";
import { changeNewSale, useNewSale } from "@/lib/newSale";

interface Choice {
  checked: boolean;
  /** Null while the box is empty. */
  kg: number | null;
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

/** What the sale gets. */
const chosenOf = (rows: ItemChoice[]): SaleItemInput[] =>
  rows.flatMap(({ item, checked, kg }) => (checked && kg ? [{ itemId: item.id, offeredKg: kg }] : []));

const sameItems = (a: SaleItemInput[], b: SaleItemInput[]) =>
  a.length === b.length && a.every((one) => b.some(({ itemId, offeredKg }) => itemId === one.itemId && offeredKg === one.offeredKg));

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

  const rowsWith = (typed: Typed): ItemChoice[] => {
    const toRow = (item: ItemChoice["item"], hidden: boolean): ItemChoice => {
      const start = saved.find(({ itemId }) => itemId === item.id);
      return { item, hidden, ...(typed[item.id] ?? { checked: start !== undefined, kg: start?.offeredKg ?? item.usualKg }) };
    };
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
    isChanged: !sameItems(chosen, saved),
    /** An empty box gets the usual amount, because a ticked row needs one. */
    tick: ({ item, kg }: ItemChoice, checked: boolean) => change(item.id, { checked, kg: checked ? kg || item.usualKg : kg }),
    type: ({ item }: ItemChoice, kg: number | null) => change(item.id, { checked: Boolean(kg), kg }),
    /** Shows what the server has. */
    startAgain: () => useTyped.setState({ [key]: NOTHING }),
  };
}
