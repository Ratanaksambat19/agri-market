"use client";

import { ChatIcon, Message } from "@agri/ui";
import { Screen } from "@/components/Screen";
import { StubNote } from "@/components/StubNote";
import { t } from "@/lib/i18n";

/** BUYER-10 builds this. */
export function BotScreen() {
  return (
    <Screen title={t("demo.bot.name")} subtitle={t("demo.bot.subtitle")} variant="chat" back="/orders">
      <Message icon={<ChatIcon className="size-14" />} title={t("demo.bot.emptyTitle")} text={t("demo.bot.emptyText")} />
      <StubNote task="BUYER-10" />
    </Screen>
  );
}
