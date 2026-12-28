"use client";

import type { SaleDetail } from "@agri/api";
import { ScreenLayout } from "@agri/ui";
import { t } from "@/lib/i18n";
import { StubNote } from "@/shell/StubNote";
import { DraftMenu } from "./DraftMenu";

/** Step 3. */
export function CheckStep({ sale }: { sale: SaleDetail }) {
  return (
    <ScreenLayout
      title={t("draftCheck.title")}
      subtitle={sale.number}
      back={`/sales/${sale.number}/edit/details`}
      end={<DraftMenu sale={sale} />}
    >
      <StubNote task="STAFF-5" />
    </ScreenLayout>
  );
}
