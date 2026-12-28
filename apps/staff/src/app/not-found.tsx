"use client";

import { AlertIcon, ButtonLink, GO_BACK, Message, ScreenLayout } from "@agri/ui";
import { t } from "@/lib/i18n";

export default function NotFound() {
  return (
    <ScreenLayout title={t("app.name")}>
      <Message icon={<AlertIcon className="size-12" />} title={t("shell.pageNotFound")} text={t("shell.linkText")}>
        <ButtonLink href="/" {...GO_BACK}>{t("shell.toHome")}</ButtonLink>
      </Message>
    </ScreenLayout>
  );
}
