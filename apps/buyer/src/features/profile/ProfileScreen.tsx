"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";
import type { BuyerMe } from "@agri/api";
import { Card, ChatIcon, oneLine, PullToRefresh, QueryState, showToast, TextField } from "@agri/ui";
import { Can } from "@/access";
import { Avatar } from "@/components/Avatar";
import { Screen } from "@/components/Screen";
import { compactPhone, isPhone, showPhone } from "@/features/checkout/phone";
import { PickupPoints } from "@/features/checkout/PickupPoints";
import { t } from "@/lib/i18n";
import { safePath } from "@/lib/safePath";
import { requestWriteAccess } from "@/lib/telegram";
import { useBuyer, useDropoffPoints, useSaveBuyer } from "@/queries/session";

export function ProfileScreen() {
  const from = safePath(useSearchParams().get("from"));
  const query = useBuyer();
  const points = useDropoffPoints();
  return (
    <Screen title={t("profile.title")} subtitle={t("app.miniService")} back={from}>
      <PullToRefresh onRefresh={() => Promise.all([query.refetch(), points.refetch()])}>
        <QueryState query={query} skeleton={["h-24", "h-20", "h-40"]}>
          {(buyer) => (
            <>
              <Card className="flex items-center gap-3.5 p-3.5">
                <Avatar buyer={buyer} className="size-16 text-2xl" />
                <div className="min-w-0">
                  <h2 className={`text-lg leading-7 font-bold ${oneLine}`}>{buyer.name}</h2>
                  <p className="text-sm/normal text-muted">{t("profile.fromTelegram")}</p>
                </div>
              </Card>
              {!buyer.canMessage && <TurnOnMessages />}
              <div className="mt-3"><Phone buyer={buyer} /></div>
              <div className="mt-3.5"><DefaultPoint buyer={buyer} points={points} /></div>
              <p className="mt-3 text-sm/normal text-muted">{t("profile.saved")}</p>
            </>
          )}
        </QueryState>
      </PullToRefresh>
    </Screen>
  );
}

// These save with mutateAsync(), not mutate(): the buyer can have left the page before a save fails, and is told anyway.

function Phone({ buyer }: { buyer: BuyerMe }) {
  const save = useSaveBuyer();
  /** Null shows what is saved. */
  const [typed, setTyped] = useState<string | null>(null);
  const [hasLeft, setHasLeft] = useState(false);

  function leave() {
    if (typed === null) return;
    setHasLeft(true);
    if (!isPhone(typed)) return;
    const showSaved = () => setTyped((now) => (now === typed ? null : now));
    save.mutateAsync({ phone: compactPhone(typed) }).then(showSaved, () => {
      showSaved();
      showToast(t("profile.phoneNotSaved"), "error");
    });
  }

  return (
    // TextField has no onBlur of its own.
    <div onBlur={leave}>
      <TextField
        type="tel"
        label={t("profile.phone")}
        value={typed ?? showPhone(buyer.phone ?? "")}
        onChange={setTyped}
        error={hasLeft && typed !== null && !isPhone(typed) ? t("profile.phoneError") : undefined}
      />
    </div>
  );
}

function DefaultPoint({ buyer, points }: { buyer: BuyerMe; points: ReturnType<typeof useDropoffPoints> }) {
  const save = useSaveBuyer();
  /** Shown at once, before the server has saved it. */
  const [chosen, setChosen] = useState<string | null>(null);

  function choose(id: string) {
    setChosen(id);
    const showSaved = () => setChosen((now) => (now === id ? null : now));
    save.mutateAsync({ defaultPointId: id }).then(showSaved, () => {
      showSaved();
      showToast(t("profile.pointNotSaved"), "error");
    });
  }

  return (
    <PickupPoints
      label={t("profile.defaultPoint")}
      points={points}
      chosen={points.data?.find(({ id }) => id === (chosen ?? buyer.defaultPointId))}
      onChoose={choose}
    />
  );
}

/** Goes away when the server knows that the bot may write. */
function TurnOnMessages() {
  const save = useSaveBuyer();
  const [isAsking, setAsking] = useState(false);

  async function ask() {
    setAsking(true);
    const canMessage = await requestWriteAccess();
    if (canMessage) await save.mutateAsync({ canMessage }).catch(() => showToast(t("profile.messagesNotSaved"), "error"));
    setAsking(false);
  }

  return (
    <Can action="profile.edit">
      <button
        type="button"
        disabled={isAsking}
        aria-busy={isAsking}
        onClick={ask}
        className="mt-3 flex min-h-12 w-full items-center gap-3 rounded-button border border-control bg-white px-3 py-2 text-left active:bg-primary-tint disabled:opacity-60"
      >
        <span className="text-primary"><ChatIcon className="size-5.5" /></span>
        <span className="min-w-0 break-words">
          <span className="block font-semibold">{t("profile.messagesOn")}</span>
          <span className="block text-sm/normal text-muted">{t("profile.messagesWhy")}</span>
        </span>
      </button>
    </Can>
  );
}
