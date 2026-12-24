import { create } from "zustand";
import { en } from "./copy.en";
import { km } from "./copy.km";
import { safeStorage } from "./storage";

export type Copy = typeof en;
export type Locale = "km" | "en";

const KEY = "agri-locale";
const all: Record<Locale, Copy> = { km, en };

/** Each language in its own words, so people can find theirs. */
export const languages: { locale: Locale; name: string }[] = [
  { locale: "km", name: "ភាសាខ្មែរ" },
  { locale: "en", name: "English" },
];

/** Khmer first. The server always renders Khmer. */
export const useLocale = create<{ locale: Locale }>(() => ({ locale: "km" }));
export const getLocale = () => useLocale.getState().locale;

/**
 * The text in the current language. This is a live binding: every import sees the new
 * value after a switch, and AppGate then draws all screens again. Read it while
 * rendering, never into a constant at the top of a file.
 */
export let copy: Copy = km;

export function setLocale(locale: Locale): void {
  copy = all[locale];
  safeStorage.setItem(KEY, locale);
  if (typeof document !== "undefined") {
    document.documentElement.lang = locale;
    document.title = copy.appName;
  }
  useLocale.setState({ locale });
}

/** Uses the language the buyer chose last time. */
export function startLocale(): void {
  if (safeStorage.getItem(KEY) === "en") setLocale("en");
}
