"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";
import { Card, ChatIcon, ProductPicture, showToast, UserIcon } from "@agri/ui";
import { ActionButton } from "@/access";
import { Screen } from "@/components/Screen";
import { usePreload } from "@/components/usePreload";
import { getLocale, t } from "@/lib/i18n";
import { safePath } from "@/lib/safePath";
import { requestWriteAccess } from "@/lib/telegram";
import { useSaveBuyer, useStartSession } from "@/queries/session";
import cucumber from "./products/cucumber.webp";
import longBeans from "./products/long-beans.webp";
import morningGlory from "./products/morning-glory.webp";
import { rememberBuyer } from "./returning";
import { SessionErrorScreen } from "./SessionErrorScreen";

/** Only the first time on a phone. Signs in, asks Telegram whether the bot may write, then opens the page the buyer wanted. */
export function WelcomeScreen() {
  const router = useRouter();
  // Read again each time, not kept in a state. Next.js shows this same screen again, and then for another page.
  const next = safePath(useSearchParams().get("next"));
  const session = useStartSession();
  const messages = useSaveBuyer();
  const language = useSaveBuyer();
  const [isAsking, setAsking] = useState(false);
  const [isLeaving, startLeaving] = useTransition();
  usePreload(false);

  async function askAndLeave() {
    // From here the buyer is signed in, and does not need this screen again if they close the app now.
    rememberBuyer();
    setAsking(true);
    const canMessage = await requestWriteAccess();
    setAsking(false);
    // The buyer does not wait for the answers. They also come when this screen is gone, unlike the callbacks of mutate().
    messages.mutateAsync({ canMessage }).catch(() => {
      if (canMessage) showToast(t("session.messagesNotSaved"), "warning");
    });
    // The menu here can change the language before anybody is signed in. It sends nothing when the server has the same.
    language.mutate({ locale: getLocale() });
    if (!canMessage) showToast(t("session.noMessages"), "warning");
    startLeaving(() => router.replace(next));
  }

  const start = () => session.mutate(undefined, { onSuccess: () => void askAndLeave() });

  if (session.isError) return <SessionErrorScreen error={session.error} onRetry={start} />;
  return (
    <Screen
      title={t("app.name")}
      subtitle={t("app.miniService")}
      first
      back={process.env.NEXT_PUBLIC_DEMO === "true" ? "/demo/channel" : undefined}
      backIcon="close"
      bottom={
        <ActionButton action="session.start" loading={session.isPending || isAsking || isLeaving} onClick={start}>
          {t("session.button")}
        </ActionButton>
      }
    >
      <div className="mt-11 flex justify-center gap-2.5">
        {[morningGlory, longBeans, cucumber].map(({ src }) => <ProductPicture key={src} photoUrl={src} size="large" />)}
      </div>
      <h2 className="mt-4 text-center text-[26px] leading-9 font-bold">{t("session.title")}</h2>
      <p className="mx-6 mt-5 text-center text-muted">{t("session.text")}</p>
      <Card className="mt-10 flex flex-col gap-4 p-3.5">
        <h3 className="text-[15px] font-semibold">{t("session.whenYouContinue")}</h3>
        {[
          { Icon: UserIcon, text: t("session.nameUse") },
          { Icon: ChatIcon, text: t("session.messages") },
        ].map(({ Icon, text }) => (
          <p key={text} className="flex items-center gap-3.5 text-[15px]/normal">
            <span className="text-primary"><Icon className="size-5" /></span>
            {text}
          </p>
        ))}
      </Card>
    </Screen>
  );
}
