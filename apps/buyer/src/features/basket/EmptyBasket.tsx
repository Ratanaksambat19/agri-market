"use client";

import { BasketIcon, GO_BACK, Message } from "@agri/ui";
import { ActionLink } from "@/access";
import { ScreenBottom } from "@/components/ScreenBottom";
import { StubNote } from "@/components/StubNote";
import { t } from "@/lib/i18n";

/** BUYER-4 builds this. */
export function EmptyBasket() {
  return (
    <>
      <Message icon={<BasketIcon className="size-14" />} title={t("basketGoods.emptyTitle")} text={t("basketGoods.emptyText")} />
      <StubNote task="BUYER-4" />
      <ScreenBottom>
        <ActionLink action="sales.view" href="/sales" {...GO_BACK}>{t("basketGoods.seeSales")}</ActionLink>
      </ScreenBottom>
    </>
  );
}
