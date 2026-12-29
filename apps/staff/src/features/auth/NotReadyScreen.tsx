"use client";

import { AlertIcon, Button, Message, ScreenLayout } from "@agri/ui";
import { signOut } from "@/auth";
import { t } from "@/lib/i18n";

/** For ACCOUNT_NOT_SET_UP. AppShell shows it instead of every page. */
export function NotReadyScreen({ isTrying, onTryAgain }: { isTrying: boolean; onTryAgain: () => void }) {
  return (
    <ScreenLayout title={t("app.name")}>
      <div role="alert">
        <Message icon={<AlertIcon className="size-12" />} title={t("auth.notReady")} text={t("auth.contactIt")}>
          <div className="flex flex-col gap-2.5">
            <Button loading={isTrying} onClick={onTryAgain}>{t("common.tryAgain")}</Button>
            <Button variant="secondary" onClick={signOut}>{t("shell.signOut")}</Button>
          </div>
        </Message>
      </div>
    </ScreenLayout>
  );
}
