import type { Item } from "@agri/api";
import type { View } from "../request";
import type { StoredItem } from "../state";

export const itemView = ({ text }: View, item: StoredItem): Item => ({ ...item, name: text(item.name) });
