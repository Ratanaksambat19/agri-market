"use client";

import { RequireAccess } from "@/access";
import { ItemForm } from "@/features/items/ItemForm";
import { t } from "@/lib/i18n";
import { useItem } from "@/queries/items";
import { NoAccessScreen } from "./NoAccessScreen";
import { notFound } from "./notFound";
import { QueryScreen } from "./QueryScreen";
import { useRouteParams } from "./useRouteParams";

/** /items/[id]. Loading the item needs its own permission. */
export function ItemRoute() {
  return (
    <RequireAccess action="items.view" fallback={<NoAccessScreen />}>
      <LoadItem />
    </RequireAccess>
  );
}

/** The form gets the item when it is there, so its fields can start with it. */
function LoadItem() {
  const { id } = useRouteParams<{ id: string }>();
  return (
    <QueryScreen
      query={useItem(id)}
      title={t("itemForm.titleEdit")}
      back="/items"
      notFound={notFound(t("shell.itemNotFound"), "/items")}
    >
      {(item) => <ItemForm key={item.id} item={item} />}
    </QueryScreen>
  );
}
