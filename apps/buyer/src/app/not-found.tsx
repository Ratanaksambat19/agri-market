"use client";

import { GO_BACK } from "@/components/ScreenTransition";
import { ButtonLink } from "@/components/Button";
import { AlertIcon } from "@/components/icons";
import { Message } from "@/components/Message";
import { Screen } from "@/components/Screen";
import { t } from "@/lib/i18n";

export default function NotFound() {
  return (
    <Screen title={t("app.name")} subtitle={t("app.miniService")} back="/sales">
      <Message icon={<AlertIcon className="size-12" />} title={t("notFound.page")} text={t("notFound.text")}>
        <ButtonLink href="/sales" {...GO_BACK}>{t("sale.seeAll")}</ButtonLink>
      </Message>
    </Screen>
  );
}
