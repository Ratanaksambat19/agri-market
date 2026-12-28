"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { ActionButton } from "@/access";
import { Screen } from "@/components/Screen";
import { StubNote } from "@/components/StubNote";
import { usePreload } from "@/components/usePreload";
import { DEMO } from "@/features/demo/config";
import { t } from "@/lib/i18n";
import { safePath } from "@/lib/safePath";
import { useStartSession } from "@/queries/session";
import { rememberBuyer } from "./returning";
import { SessionErrorScreen } from "./SessionErrorScreen";

/** BUYER-1 builds this. */
export function WelcomeScreen() {
  const router = useRouter();
  const next = safePath(useSearchParams().get("next"));
  const session = useStartSession();
  usePreload(false);

  const start = () =>
    session.mutate(undefined, {
      onSuccess: () => {
        rememberBuyer();
        router.replace(next);
      },
    });

  if (session.isError) return <SessionErrorScreen error={session.error} onRetry={start} />;
  return (
    <Screen
      title={t("app.name")}
      subtitle={t("app.miniService")}
      first
      back={DEMO ? "/demo/channel" : undefined}
      backIcon="close"
      bottom={
        <ActionButton action="session.start" loading={session.isPending} onClick={start}>{t("session.button")}</ActionButton>
      }
    >
      <h2 className="mt-11 text-center text-[26px] leading-9 font-bold">{t("session.title")}</h2>
      <p className="mx-6 mt-5 text-center text-muted">{t("session.text")}</p>
      <StubNote task="BUYER-1" />
    </Screen>
  );
}
