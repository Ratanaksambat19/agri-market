"use client";

import { ApiError } from "@agri/api";
import { AlertIcon, Button, Message } from "@agri/ui";
import { Screen } from "@/components/Screen";
import { t } from "@/lib/i18n";

/** The session did not start. Telegram's data is only valid for a while, so then the app must be opened again. */
export function SessionErrorScreen({ error, onRetry }: { error: Error; onRetry: () => void }) {
  return (
    <Screen title={t("app.name")} subtitle={t("app.miniService")} first>
      <div role="alert">
        <Message icon={<AlertIcon className="size-12" />} title={t("session.failed")} text={whatToDo(error)}>
          {/* Another screen takes the place of this one at once, so the button is never busy. */}
          <Button loading={false} onClick={onRetry}>{t("common.tryAgain")}</Button>
        </Message>
      </div>
    </Screen>
  );
}

function whatToDo(error: Error): string {
  const code = error instanceof ApiError ? error.code : "UNKNOWN";
  if (code === "INVALID_TELEGRAM_DATA") return t("session.openAgain");
  // Only without an answer is it the connection.
  return code === "NETWORK" ? t("error.text") : t("error.UNKNOWN");
}
