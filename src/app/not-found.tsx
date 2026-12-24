"use client";

import { GO_BACK } from "@/components/ScreenTransition";
import { ButtonLink } from "@/components/Button";
import { AlertIcon } from "@/components/icons";
import { Message } from "@/components/Message";
import { Screen } from "@/components/Screen";
import { t } from "@/lib/i18n";

export default function NotFound() {
  return (
    <Screen title={t("appName")} subtitle={t("miniService")} back="/sales">
      <Message icon={<AlertIcon className="size-12" />} title={t("error.pageNotFound")} text={t("error.notFoundText")}>
        <ButtonLink href="/sales" {...GO_BACK}>{t("sale.seeAll")}</ButtonLink>
      </Message>
    </Screen>
  );
}
