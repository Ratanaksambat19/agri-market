"use client";

import type { Item } from "@agri/api";
import { ScreenLayout } from "@agri/ui";
import { t } from "@/lib/i18n";
import { StubNote } from "@/shell/StubNote";

/** Without an item it is a new one. */
export function ItemForm({ item }: { item?: Item }) {
  return (
    <ScreenLayout title={item ? t("itemForm.titleEdit") : t("itemForm.titleNew")} subtitle={item?.name} back="/items">
      <StubNote task="STAFF-13" />
    </ScreenLayout>
  );
}
