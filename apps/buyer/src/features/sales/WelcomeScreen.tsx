"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { ChatIcon, UserIcon } from "@/components/icons";
import { ProductPicture } from "@/components/ProductPicture";
import { Screen } from "@/components/Screen";
import { usePreload } from "@/components/usePreload";
import { showToast } from "@/components/Toast";
import { DEMO } from "@/features/demo/config";
import { useSignIn } from "@/lib/api/hooks";
import { t } from "@/lib/i18n";
import { safePath } from "@/lib/safePath";
import { getTelegramUser, requestWriteAccess } from "@/lib/telegram";

export function WelcomeScreen() {
  const router = useRouter();
  const next = safePath(useSearchParams().get("next"));
  const signIn = useSignIn();
  usePreload(false);
  const [asking, setAsking] = useState(false);

  async function start() {
    setAsking(true);
    try {
      const canMessage = await requestWriteAccess();
      const user = getTelegramUser() ?? { name: "Dara", username: null };
      await signIn.mutateAsync({ ...user, canMessage });
      if (!canMessage) showToast(t("welcome.noMessages"));
      router.replace(next);
    } catch {
      showToast(t("error.text"));
    } finally {
      setAsking(false);
    }
  }

  return (
    <Screen
      title={t("app.name")}
      subtitle={t("app.miniService")}
      first
      back={DEMO ? "/demo/channel" : undefined}
      backIcon="close"
      signedIn={false}
      bottom={
        <Button onClick={start} disabled={asking}>
          {t("welcome.button")}
        </Button>
      }
    >
      <div className="mt-11 flex justify-center gap-2.5">
        {["morning-glory", "long-beans", "cucumber"].map((id) => (
          <ProductPicture key={id} image={`/products/${id}.webp`} size="large" />
        ))}
      </div>
      <h2 className="mt-4 text-center text-[26px] leading-9 font-bold">{t("welcome.title")}</h2>
      <p className="mx-6 mt-5 text-center text-muted">{t("welcome.text")}</p>
      <Card className="mt-10 flex flex-col gap-4 p-3.5">
        <h3 className="text-[15px] font-semibold">{t("welcome.whenYouContinue")}</h3>
        {[
          { icon: <UserIcon className="size-5" />, text: t("welcome.nameUse") },
          { icon: <ChatIcon className="size-5" />, text: t("welcome.messages") },
        ].map(({ icon, text }) => (
          <p key={text} className="flex items-center gap-3.5 text-[15px] leading-[21px]">
            <span className="text-primary">{icon}</span>
            {text}
          </p>
        ))}
      </Card>
    </Screen>
  );
}
