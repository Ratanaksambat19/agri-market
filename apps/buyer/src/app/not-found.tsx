"use client";

import { AlertIcon, ButtonLink, GO_BACK, Message } from "@agri/ui";
import { Screen } from "@/components/Screen";
import { t } from "@/lib/i18n";

export default function NotFound() {
  return (
    <Screen title={t("app.name")} subtitle={t("app.miniService")} back="/sales">
      <Message icon={<AlertIcon className="size-12" />} title={t("app.notFound.page")} text={t("app.notFound.text")}>
        <ButtonLink href="/sales" {...GO_BACK}>{t("app.notFound.seeSales")}</ButtonLink>
      </Message>
    </Screen>
  );
}
