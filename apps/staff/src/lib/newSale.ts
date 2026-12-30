import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { DraftInput } from "@agri/api";

/** What the person has filled in so far. The server only takes a draft that has everything. */
type NewSale = Partial<DraftInput>;

/** In session storage, so a reload keeps it and each browser tab has its own. Where that is blocked, it stays in memory. */
const storage = {
  getItem: (name: string) => {
    try {
      return sessionStorage.getItem(name);
    } catch {
      return null;
    }
  },
  setItem: (name: string, value: string) => {
    try {
      sessionStorage.setItem(name, value);
    } catch {
      // Lost with a reload.
    }
  },
  removeItem: (name: string) => {
    try {
      sessionStorage.removeItem(name);
    } catch {
      // It was never there.
    }
  },
};

/**
 * A new sale during steps 1 and 2, before it is a draft on the server. useCreateDraft empties it after a success.
 * Read it once, to fill the form, and write with changeNewSale.
 */
export const useNewSale = create<NewSale>()(
  persist(() => ({}), { name: "agri-new-sale", storage: createJSONStorage(() => storage) }),
);

export const changeNewSale = (more: NewSale) => useNewSale.setState(more);
export const forgetNewSale = () => useNewSale.setState({}, true);
