"use client";

import type { SaleDetail } from "@agri/api";
import { QueryState, ScreenLayout } from "@agri/ui";
import { ActionLink } from "@/access";
import { t } from "@/lib/i18n";
import { useProvinces } from "@/queries/sales";
import { StubNote } from "@/shell/StubNote";
import { DraftMenu } from "./DraftMenu";

/** Step 2. */
export function DetailsStep({ sale }: { sale: SaleDetail }) {
  const provinces = useProvinces();
  return (
    <ScreenLayout
      title={t("draftDetails.title")}
      subtitle={sale.number}
      back={`/sales/${sale.number}/edit/items`}
      end={<DraftMenu sale={sale} />}
    >
      <QueryState query={provinces}>
        {() => (
          <StubNote task="STAFF-4">
            <ActionLink action="sales.edit" status={sale.status} href={`/sales/${sale.number}/edit/check`}>
              {t("draftCheck.title")}
            </ActionLink>
          </StubNote>
        )}
      </QueryState>
    </ScreenLayout>
  );
}
