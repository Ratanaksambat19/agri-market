import type { Item } from "@agri/api";
import { photoUrl } from "../photos";
import type { StoredItem } from "../state";

export const itemView = ({ name, ...item }: StoredItem): Item => ({
  ...item,
  nameKm: name.km,
  nameEn: name.en,
  photoUrl: photoUrl(item.photoKey),
});
