import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { DraftInput, SaleDetail, SaleSummary } from "@agri/api";
import { atTime, formatTime, type Time } from "@agri/shared";
import { useSession } from "@/auth";
import { t } from "@/lib/i18n";
import { changeNewSale, useNewSale } from "@/lib/newSale";

/** What step 2 asks for. "" is not chosen yet. */
export type Details = Omit<DraftInput, "items">;

const USUAL_CLOSING = "15:00";
const HOURS = [10, 11, 12, 13, 14, 15, 16, 17, 18];
const LONGEST_NAME = 100;

// ---------- What is in the form ----------

export const detailsOf = ({ name, province, sellingDate, closesAt }: SaleSummary): Details => ({
  name,
  provinceId: province.id,
  sellingDate,
  closingTime: formatTime(closesAt),
});

/** A new sale. Every change goes to useNewSale at once, so going back or a reload loses nothing. */
export function useNewDetails(today: string): Details {
  const { name = "", provinceId = "", sellingDate = today, closingTime = USUAL_CLOSING } = useNewSale();
  return { name, provinceId, sellingDate, closingTime };
}

/** What someone changed in each draft and did not save yet. Not in the screen, because Next.js only keeps the last three of those. */
const useTyped = create<Record<string, Partial<Details>>>(() => ({}));

// The next person may be someone else.
useSession.subscribe(({ signedIn, comeBack }) => {
  if (!signedIn && !comeBack) useTyped.setState({}, true);
});

/** A draft: what the server has, and on top of it what was changed here. */
export function useDraftDetails(sale: SaleDetail) {
  const typed = useTyped((all) => all[sale.number]);
  return {
    values: { ...detailsOf(sale), ...typed },
    change: (more: Partial<Details>) => useTyped.setState({ [sale.number]: { ...typed, ...more } }),
    /** Shows what the server has. */
    startAgain: () => useTyped.setState({ [sale.number]: {} }),
  };
}

// ---------- A new draft whose answer got lost ----------

/**
 * The new draft that was sent, until the server says whether it has it. It stays after a reload. While it is here,
 * the screen looks for the draft in the list before it sends another one.
 */
export const useSentDraft = create(
  persist((): { sent: DraftInput | null } => ({ sent: null }), { name: "agri-sent-draft", storage: createJSONStorage(() => sessionStorage) }),
);

const forgetWithNewSale = (sale: object) => {
  if (Object.keys(sale).length === 0 && useSentDraft.getState().sent) useSentDraft.setState({ sent: null });
};
forgetWithNewSale(useNewSale.getState());
useNewSale.subscribe(forgetWithNewSale);

export const sendingDraft = (sent: DraftInput) => {
  changeNewSale(sent);
  useSentDraft.setState({ sent });
};
/** The server refused it, so it is certain that there is no draft. */
export const draftRefused = () => useSentDraft.setState({ sent: null });

/** The list has no items, but the same name, place, times and amounts on one day are not two sales. */
export const isSameDraft = (sale: SaleSummary, { items, ...sent }: DraftInput) => {
  const has = detailsOf(sale);
  return (
    sale.status === "draft" &&
    (Object.keys(sent) as (keyof Details)[]).every((field) => has[field] === sent[field]) &&
    sale.itemCount === items.length &&
    sale.offeredKg === items.reduce((sum, { offeredKg }) => sum + offeredKg, 0)
  );
};

// ---------- What can be chosen, and what is wrong ----------

/** The date in Cambodia, as the API writes it. */
const isoDay = (time: Time) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Phnom_Penh" }).format(atTime(time, 0));

/** Today and the next 6 days. */
export const sellingDays = (now: number) => Array.from({ length: 7 }, (_, day) => isoDay(atTime(now, day)));

/** On the hour, and also the time that a draft already has. */
export const closingTimes = (current: string) =>
  [...new Set([...HOURS.map((hour) => `${hour}:00`), current])].filter(Boolean).sort();

export type Errors = Partial<Record<keyof Details, string>>;

export function errorsOf({ name, provinceId, sellingDate, closingTime }: Details, provinces: { id: string }[], now: number): Errors {
  const days = sellingDays(now);
  const [hours, minutes] = closingTime.split(":").map(Number);
  const errors: Errors = {};
  if (name.trim() === "") errors.name = t("draftDetails.nameMissing");
  else if (name.trim().length > LONGEST_NAME) errors.name = t("draftDetails.nameLong", { most: LONGEST_NAME });
  if (!provinces.some(({ id }) => id === provinceId)) errors.provinceId = t("draftDetails.provinceMissing");
  if (!days.includes(sellingDate)) errors.sellingDate = t("draftDetails.dayMissing");
  // Such a sale could never open.
  if (sellingDate === days[0] && atTime(now, 0, hours, minutes) <= now) errors.closingTime = t("draftDetails.timePassed");
  return errors;
}

/** The draft waited too long. The field is empty then, so it says why. */
export const dayPassed = ({ sellingDate }: Details, now: number) => sellingDate !== "" && sellingDate < isoDay(now);
