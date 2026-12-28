"use client";

import { AlertIcon, ButtonLink, GO_BACK, Message } from "@agri/ui";
import { t } from "@/lib/i18n";
import { Screen } from "./Screen";

/** For RequireAccess on every page. A buyer who is not signed in goes to the welcome screen before this. */
export function NoAccessScreen() {
  return (
    <Screen title={t("app.name")} subtitle={t("app.miniService")} back="/sales">
      <div role="alert">
        <Message icon={<AlertIcon className="size-12" />} title={t("error.noAccess")}>
          <ButtonLink href="/sales" {...GO_BACK}>{t("app.notFound.seeSales")}</ButtonLink>
        </Message>
      </div>
    </Screen>
  );
}
