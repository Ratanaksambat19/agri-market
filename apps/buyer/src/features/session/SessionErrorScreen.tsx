"use client";

import { ApiError } from "@agri/api";
import { AlertIcon, Button, Message } from "@agri/ui";
import { Screen } from "@/components/Screen";
import { t } from "@/lib/i18n";

/** The session did not start. Telegram's data is only valid for a while, so then the app must be opened again. */
export function SessionErrorScreen({ error, onRetry }: { error: Error; onRetry: () => void }) {
  const isOld = error instanceof ApiError && error.code === "INVALID_TELEGRAM_DATA";
  return (
    <Screen title={t("app.name")} subtitle={t("app.miniService")} first>
      <div role="alert">
        <Message
          icon={<AlertIcon className="size-12" />}
          title={t("error.title")}
          text={isOld ? t("session.openAgain") : t("error.text")}
        >
          <Button onClick={onRetry}>{t("common.tryAgain")}</Button>
        </Message>
      </div>
    </Screen>
  );
}
