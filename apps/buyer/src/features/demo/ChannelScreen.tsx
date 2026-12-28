"use client";

import { ButtonLink } from "@agri/ui";
import { Screen } from "@/components/Screen";
import { StubNote } from "@/components/StubNote";
import { t } from "@/lib/i18n";

/** BUYER-10 builds this. */
export function ChannelScreen() {
  return (
    <Screen title={t("app.name")} subtitle={t("demo.channel.subtitle")} variant="chat" back="/">
      <StubNote task="BUYER-10" />
      <ButtonLink href="/sales" variant="secondary">{t("demo.channel.seeAll")}</ButtonLink>
    </Screen>
  );
}
