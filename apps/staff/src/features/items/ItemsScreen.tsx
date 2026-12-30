"use client";

import { Card, QueryState, ScreenLayout } from "@agri/ui";
import { ActionLink, Can } from "@/access";
import { t } from "@/lib/i18n";
import { itemName } from "@/lib/itemName";
import { useItems } from "@/queries/items";
import { StaffTabs } from "@/shell/StaffTabs";
import { StubNote } from "@/shell/StubNote";

export function ItemsScreen() {
  const items = useItems({ includeHidden: true });
  return (
    <ScreenLayout title={t("itemList.title")} tabs={<StaffTabs current="items" />}>
      <StubNote task="STAFF-12">
        <ActionLink action="items.create" href="/items/new">{t("itemForm.titleNew")}</ActionLink>
        <QueryState query={items}>
          {(rows) =>
            rows.map((item) => (
              <Can key={item.id} action="items.edit" fallback={<Card>{itemName(item)}</Card>}>
                <ActionLink action="items.edit" href={`/items/${item.id}`} variant="secondary">{itemName(item)}</ActionLink>
              </Can>
            ))
          }
        </QueryState>
      </StubNote>
    </ScreenLayout>
  );
}
