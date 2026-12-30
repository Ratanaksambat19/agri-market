"use client";

import type { Item } from "@agri/api";
import { ScreenLayout } from "@agri/ui";
import { t } from "@/lib/i18n";
import { itemName } from "@/lib/itemName";
import { StubNote } from "@/shell/StubNote";

/** Without an item it is a new one. */
export function ItemForm({ item }: { item?: Item }) {
  return (
    <ScreenLayout title={item ? t("itemForm.titleEdit") : t("itemForm.titleNew")} subtitle={item && itemName(item)} back="/items">
      <StubNote task="STAFF-13" />
    </ScreenLayout>
  );
}
