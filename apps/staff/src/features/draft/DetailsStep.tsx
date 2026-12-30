"use client";

import type { SaleDetail } from "@agri/api";
import { QueryState, ScreenLayout } from "@agri/ui";
import { ActionLink } from "@/access";
import { t } from "@/lib/i18n";
import { useProvinces } from "@/queries/sales";
import { StubNote } from "@/shell/StubNote";
import { DraftMenu } from "./DraftMenu";

/** Step 2. Without a sale it is a new one, which becomes a draft here, when every field is filled in. */
export function DetailsStep({ sale }: { sale?: SaleDetail }) {
  const provinces = useProvinces();
  return (
    <ScreenLayout
      title={t("draftDetails.title")}
      subtitle={sale?.number}
      back={sale ? `/sales/${sale.number}/edit/items` : "/sales/new"}
      end={sale && <DraftMenu sale={sale} />}
    >
      <QueryState query={provinces}>
        {() => (
          <StubNote task="STAFF-4">
            {sale && (
              <ActionLink action="sales.edit" status={sale.status} href={`/sales/${sale.number}/edit/check`}>
                {t("draftCheck.title")}
              </ActionLink>
            )}
          </StubNote>
        )}
      </QueryState>
    </ScreenLayout>
  );
}
