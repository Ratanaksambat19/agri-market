import type { Kg } from "@agri/api";
import { create } from "zustand";
import type { Basket } from "@/features/basket/store";

/**
 * What the buyer changed on the screen of a sale and has not put in the basket yet. It is kept outside of the screen,
 * so it is still there when the buyer comes back from another one, and it lasts until the app closes.
 * An item that is not in here shows what the basket has. 0 means that the buyer took it out.
 */
export const useChoices = create<Basket>()(() => ({}));

export const choose = (saleNumber: string, saleItemId: string, kg: Kg) =>
  useChoices.setState((choices) => ({ [saleNumber]: { ...choices[saleNumber], [saleItemId]: kg } }));

/** After the choices went into the basket. */
export const forgetChoices = (saleNumber: string) => useChoices.setState({ [saleNumber]: {} });
