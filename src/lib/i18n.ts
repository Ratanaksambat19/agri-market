import { createInstance } from "i18next";
import { create } from "zustand";
import en from "@/locales/en.json";
import km from "@/locales/km.json";
import { safeStorage } from "./storage";

// All interface text is in src/locales, one file per language with the same keys.
// Each entry is a whole sentence, so it can be translated as one unit.
// {{name}} is filled in by the app. Text between ** is shown in bold by <RichText>.

export type Locale = "km" | "en";

const KEY = "agri-locale";

/** Each language in its own words, so people can find theirs. */
export const languages: { locale: Locale; name: string }[] = [
  { locale: "km", name: "ភាសាខ្មែរ" },
  { locale: "en", name: "English" },
];

const i18n = createInstance();
// Khmer first. The server always renders Khmer.
void i18n.init({
  lng: "km",
  fallbackLng: "en",
  resources: { km: { translation: km }, en: { translation: en } },
  initAsync: false, // The text is bundled, so t works at once.
  interpolation: { escapeValue: false }, // React already escapes.
});

/**
 * The text for a key in the current language. AppGate draws all screens again after a
 * switch, so call it while rendering, never into a constant at the top of a file.
 */
export const t = i18n.t;

export const useLocale = create<{ locale: Locale }>(() => ({ locale: "km" }));
export const getLocale = () => useLocale.getState().locale;

export function setLocale(locale: Locale): void {
  void i18n.changeLanguage(locale); // Takes effect at once, because the text is bundled.
  safeStorage.setItem(KEY, locale);
  if (typeof document !== "undefined") {
    document.documentElement.lang = locale;
    document.title = t("appName");
  }
  useLocale.setState({ locale });
}

/** Uses the language the buyer chose last time. */
export function startLocale(): void {
  if (safeStorage.getItem(KEY) === "en") setLocale("en");
}
