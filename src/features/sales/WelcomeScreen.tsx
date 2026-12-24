"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { ChatIcon, UserIcon } from "@/components/icons";
import { ProductPicture } from "@/components/ProductPicture";
import { Screen } from "@/components/Screen";
import { showToast } from "@/components/Toast";
import { DEMO } from "@/features/demo/config";
import { useSignIn } from "@/lib/api/hooks";
import { copy } from "@/lib/copy";
import { getTelegramUser, requestWriteAccess } from "@/lib/telegram";

/** Only paths inside the app, so a link cannot send the buyer to another site. */
const safePath = (path: string | null) =>
  path && /^\/(sales|basket|orders|demo)(\/[\w-]+)*$/.test(path) ? path : "/sales";

export function WelcomeScreen() {
  const router = useRouter();
  const next = safePath(useSearchParams().get("next"));
  const signIn = useSignIn();
  const [asking, setAsking] = useState(false);

  async function start() {
    setAsking(true);
    try {
      const canMessage = await requestWriteAccess();
      const user = getTelegramUser() ?? { name: "Dara", username: null };
      await signIn.mutateAsync({ ...user, canMessage });
      if (!canMessage) showToast(copy.welcome.noMessages);
      router.replace(next);
    } catch {
      showToast(copy.error.text);
    } finally {
      setAsking(false);
    }
  }

  return (
    <Screen
      title={copy.appName}
      subtitle={copy.miniService}
      first
      back={DEMO ? "/demo/channel" : undefined}
      backIcon="close"
      ordersLink={false}
      bottom={
        <Button onClick={start} disabled={asking}>
          {copy.welcome.button}
        </Button>
      }
    >
      <div className="mt-11 flex justify-center gap-2.5">
        {["morning-glory", "long-beans", "cucumber"].map((id) => (
          <ProductPicture key={id} image={`/products/${id}.svg`} size="large" />
        ))}
      </div>
      <h2 className="mt-4 text-center text-[26px] leading-9 font-bold text-balance">{copy.welcome.title}</h2>
      <p className="mx-6 mt-5 text-center text-muted">{copy.welcome.text}</p>
      <Card className="mt-10 flex flex-col gap-4 p-3.5">
        <h3 className="text-[15px] font-semibold">{copy.welcome.whenYouContinue}</h3>
        {[
          { icon: <UserIcon className="size-5" />, text: copy.welcome.nameUse },
          { icon: <ChatIcon className="size-5" />, text: copy.welcome.messages },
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
