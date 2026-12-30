"use client";

import { BasketIcon, GO_BACK, Message } from "@agri/ui";
import { ActionLink } from "@/access";
import { ScreenBottom } from "@/components/ScreenBottom";
import { t } from "@/lib/i18n";

/** The only next step is to choose goods. */
export function EmptyBasket() {
  return (
    <>
      <Message icon={<BasketIcon className="size-14" />} title={t("basketGoods.emptyTitle")} text={t("basketGoods.emptyText")} />
      <ScreenBottom>
        <ActionLink action="sales.view" href="/sales" {...GO_BACK}>{t("basketGoods.seeSales")}</ActionLink>
      </ScreenBottom>
    </>
  );
}
