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

/** Empties the new sale. With a number when it became that draft. */
export const forgetNewSale = (draft: string | null = null) => {
  useNewSale.setState({}, true);
  useMadeDraft.setState({ number: draft });
};

/**
 * The draft that the last new sale became. The phone's back button can still open /sales/new after that,
 * and an empty page there looks as if everything is lost. The list of sales forgets it, so the next new sale is empty.
 */
export const useMadeDraft = create<{ number: string | null }>(() => ({ number: null }));
export const forgetMadeDraft = () => useMadeDraft.setState({ number: null });
