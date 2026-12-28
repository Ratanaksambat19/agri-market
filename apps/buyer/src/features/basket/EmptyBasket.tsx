"use client";

import { BasketIcon, ButtonLink, GO_BACK, Message } from "@agri/ui";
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
        <ButtonLink href="/sales" {...GO_BACK}>{t("basketGoods.seeSales")}</ButtonLink>
      </ScreenBottom>
    </>
  );
}
