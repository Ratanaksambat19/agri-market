import type { Item } from "@agri/api";
import { getLocale } from "@agri/shared";

/** The name of an item in the language of the app. Not every item has an English name. */
export const itemName = ({ nameKm, nameEn }: Pick<Item, "nameKm" | "nameEn">): string =>
  (getLocale() === "en" && nameEn) || nameKm;
