"use client";

import type { SaleDetail } from "@agri/api";
import { QueryState, ScreenLayout } from "@agri/ui";
import { ActionLink } from "@/access";
import { t } from "@/lib/i18n";
import { useItems } from "@/queries/items";
import { StubNote } from "@/shell/StubNote";
import { DraftMenu } from "./DraftMenu";

/** Step 1. Without a sale it is a new one, which is saved when the person continues. */
export function ItemsStep({ sale }: { sale?: SaleDetail }) {
  const items = useItems();
  return (
    <ScreenLayout
      title={t("draftItems.title")}
      subtitle={sale?.number}
      back="/sales"
      end={sale && <DraftMenu sale={sale} />}
    >
      <QueryState query={items}>
        {() => (
          <StubNote task="STAFF-3">
            <ActionLink action="items.create" href="/items/new" variant="secondary">{t("itemForm.titleNew")}</ActionLink>
            {sale && (
              <ActionLink action="sales.edit" status={sale.status} href={`/sales/${sale.number}/edit/details`}>
                {t("draftDetails.title")}
              </ActionLink>
            )}
          </StubNote>
        )}
      </QueryState>
    </ScreenLayout>
  );
}
