import { createI18n } from "@agri/shared";
import { en } from "@/locales/en";
import { km } from "@/locales/km";

// Import language functions from here, so the app's text is always loaded with them.
export { getLocale, languages, setLocale, startLocale, useLocale, type Locale } from "@agri/shared";

/** The text for a key in the current language. Call it while rendering. */
export const { t } = createI18n({ en, km });
