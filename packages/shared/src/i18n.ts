import { createInstance } from "i18next";
import { create } from "zustand";
import { safeStorage } from "./storage";
import { en, km, type SharedWords } from "./words";

// All interface text is in language files: src/locales in each app, and locales here for shared words.
// There is one file for each feature and language, and each file is one top-level key.
// Each entry is a whole sentence, so it can be translated as one unit.
// {{name}} is filled in by the app. Text between ** is shown in bold by <RichText>.

export type Locale = "km" | "en";

const KEY = "agri-locale";

/** Each language in its own words, so people can find theirs. */
export const languages: { locale: Locale; name: string }[] = [
  { locale: "km", name: "ភាសាខ្មែរ" },
  { locale: "en", name: "English" },
];

// One instance for the app and all packages, so everything switches language together.
const i18n = createInstance();
// Khmer first. The server always renders Khmer.
void i18n.init({
  lng: "km",
  fallbackLng: "en",
  resources: { km: { translation: km }, en: { translation: en } },
  initAsync: false, // The text is bundled, so t works at once.
  interpolation: { escapeValue: false }, // React already escapes.
});

const translate = (key: string, values: Record<string, string | number> = {}): string => i18n.t(key, values);

/** The path of every text. Counted texts, such as "buyers_one" and "buyers_other", are one key: "buyers". */
type Key<T> = {
  [K in keyof T & string]: T[K] extends string
    ? K extends `${infer Base}_${"one" | "other"}` ? Base : K
    : T[K] extends readonly unknown[] ? never : `${K}.${Key<T[K]>}`;
}[keyof T & string];

/** TypeScript rejects keys that do not exist. */
export type Translate<Words> = (key: Key<Words>, values?: Record<string, string | number>) => string;

/** app.name is the page title. The names of the shared files are taken. */
type AppWords = { app: { name: string } } & { [File in keyof SharedWords]?: never };

/**
 * Adds the app's language files to the shared words. Call it once in each app.
 *
 * Returns `t`, the text for a key in the current language. The app draws all screens again
 * after a switch, so call it while rendering, never into a constant at the top of a file.
 */
export function createI18n<Words extends AppWords>(files: {
  en: Words;
  km: NoInfer<Words>;
}): { t: Translate<SharedWords & Words> } {
  i18n.addResourceBundle("en", "translation", files.en);
  i18n.addResourceBundle("km", "translation", files.km);
  return { t: translate };
}

/** The same `t`, for packages. It only knows the shared words. */
export const t: Translate<SharedWords> = translate;

/** The names of days or months. */
export const dateNames = (key: "weekdays" | "weekdaysShort" | "months") =>
  i18n.t(`date.${key}`, { returnObjects: true }) as string[];

export const useLocale = create<{ locale: Locale }>(() => ({ locale: "km" }));
export const getLocale = () => useLocale.getState().locale;

export function setLocale(locale: Locale): void {
  void i18n.changeLanguage(locale); // Takes effect at once, because the text is bundled.
  safeStorage.setItem(KEY, locale);
  if (typeof document !== "undefined") {
    document.documentElement.lang = locale;
    document.title = i18n.t("app.name");
  }
  useLocale.setState({ locale });
}

/** Uses the language chosen last time. */
export function startLocale(): void {
  if (safeStorage.getItem(KEY) === "en") setLocale("en");
}
