"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ApiError, type DeliveryDetail, type Money, type OrderLeft } from "@agri/api";
import { formatRiel } from "@agri/shared";
import { AlertIcon, Button, ButtonLink, Card, Chip, ConfirmSheet, GO_BACK, Message, Notice, ProgressBar, PullToRefresh, Row, ScreenLayout, showToast, Skeleton } from "@agri/ui";
import { ActionButton, ActionLink } from "@/access";
import { t } from "@/lib/i18n";
import { keys } from "@/queries/keys";
import { useFinishPickup, usePickupSummary } from "@/queries/pickup";

export function FinishScreen({ delivery }: { delivery: DeliveryDetail }) {
  const { saleNumber, saleName, point, status } = delivery;
  const router = useRouter();
  const client = useQueryClient();
  const query = usePickupSummary(delivery);
  const finish = useFinishPickup(delivery);
  const [asking, setAsking] = useState(false);
  const { reset } = finish;
  // Next.js keeps this screen when it is left. An old error must not show when the person comes back.
  useEffect(() => reset, [reset]);

  // The packs and the status come with the delivery.
  const refresh = () => Promise.all([query.refetch(), client.invalidateQueries({ queryKey: keys.delivery(saleNumber, point.id) })]);

  function ask() {
    setAsking(true);
    // A colleague may have handed over more goods, and the sheet says how many orders are left.
    void query.refetch();
  }

  function send() {
    // After a lost answer, "already finished" most likely means that this person's own try worked.
    const triedBefore = finish.isError;
    const leave = () => {
      setAsking(false);
      router.replace("/deliveries", GO_BACK);
    };
    finish.mutate(undefined, {
      onSuccess: () => {
        showToast(t("finish.done"));
        leave();
      },
      onError: (error) => {
        if (!isFinished(error)) return;
        if (triedBefore) showToast(t("finish.done"));
        else showToast(t("finish.alreadyDone"), "warning");
        leave();
      },
    });
  }

  const summary = query.data;
  const left = summary?.ordersLeft ?? [];
  const { error } = finish;

  return (
    <ScreenLayout
      title={t("finish.title")}
      subtitle={`${saleName}, ${point.name}`}
      back={`/deliveries/${saleNumber}/${point.id}`}
      bottom={
        summary && (
          <ActionButton action="pickup.finish" pointId={point.id} status={status} onClick={ask}>{t("finish.finish")}</ActionButton>
        )
      }
    >
      {summary ? (
        <PullToRefresh onRefresh={refresh}>
          <div className="flex flex-col gap-3">
            <Collected collected={summary.ordersCollected} all={summary.orders} packs={summary.packsHandedOver} />
            <MoneyReceived money={summary.money} />
            {left.length > 0 && (
              <>
                <OrdersLeft orders={left} pointId={point.id} status={status} />
                <Notice tone="warning">{t("finish.warning")}</Notice>
              </>
            )}
          </div>
        </PullToRefresh>
      ) : isFinished(query.error) ? (
        <Message icon={<AlertIcon className="size-12" />} title={t("finish.alreadyDone")}>
          <ButtonLink href="/deliveries" {...GO_BACK}>{t("finish.toDeliveries")}</ButtonLink>
        </Message>
      ) : query.isError || query.isPaused ? (
        <div role="alert">
          <Message icon={<AlertIcon className="size-12" />} title={t("finish.loadTitle")} text={t("finish.loadText")}>
            <Button loading={false} onClick={() => void query.refetch()}>{t("common.tryAgain")}</Button>
          </Message>
        </div>
      ) : (
        <Skeleton blocks={["h-19", "h-40", "h-44"]} />
      )}
      <ConfirmSheet
        open={asking}
        title={t("finish.askTitle")}
        onClose={() => {
          setAsking(false);
          reset();
        }}
        confirm={
          <ActionButton action="pickup.finish" pointId={point.id} status={status} loading={finish.isPending} onClick={send}>
            {t("finish.confirm")}
          </ActionButton>
        }
        cancelLabel={t("finish.cancel")}
      >
        <p className="font-semibold">{left.length > 0 ? t("finish.askLeft", { count: left.length }) : t("finish.askNoneLeft")}</p>
        <p>{t("finish.askText")}</p>
        {error && !isFinished(error) && (
          <Notice tone="warning">{error instanceof ApiError && error.code === "NETWORK" ? t("error.NETWORK") : t("error.UNKNOWN")}</Notice>
        )}
      </ConfirmSheet>
    </ScreenLayout>
  );
}

/** Someone finished it already, or an earlier try worked and its answer got lost. */
const isFinished = (error: unknown) =>
  error instanceof ApiError && error.code === "INVALID_STATUS" && Object(error.details).status === "finished";

function Collected({ collected, all, packs }: { collected: number; all: number; packs: number }) {
  const text = t("finish.collected", { count: collected, all });
  return (
    <Card className="flex flex-col gap-2 p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-x-2.5">
        <h2 className="text-[17px] leading-6.5 font-bold">{text}</h2>
        <p className="text-sm leading-5.5 text-muted">{t("finish.packs", { count: packs })}</p>
      </div>
      <ProgressBar label={text} value={collected} max={all} />
    </Card>
  );
}

function MoneyReceived({ money }: { money: Money }) {
  return (
    <Card className="flex flex-col gap-2 p-3.5 text-[15px]">
      <h2 className="text-base font-bold">{t("finish.money")}</h2>
      <Row label={t("finish.cash")} value={formatRiel(money.cash)} />
      <Row label={t("finish.khqr")} value={formatRiel(money.khqr)} />
      <div className="border-t border-line pt-2">
        <Row label={t("finish.total")} value={<span className="font-bold">{formatRiel(money.total)}</span>} />
      </div>
    </Card>
  );
}

function OrdersLeft({ orders, pointId, status }: { orders: OrderLeft[]; pointId: string; status: string }) {
  return (
    <Card className="p-3.5">
      <h2 className="mb-2.5 font-bold">{t("finish.left", { count: orders.length })}</h2>
      <ul className="flex flex-col gap-3 divide-y divide-line">
        {orders.map(({ orderNumber, buyerName, phone, packs, amount }) => (
          <li key={orderNumber} className="flex flex-col gap-2.5 not-last:pb-3">
            <div className="flex flex-wrap items-center justify-between gap-x-2.5 gap-y-1">
              <div className="min-w-0">
                <h3 className="font-semibold break-words">{orderNumber} {buyerName}</h3>
                <p className="text-sm leading-5.5 text-muted">
                  {t("finish.leftDetail", { packs: t("finish.packs", { count: packs }), amount: formatRiel(amount) })}
                </p>
              </div>
              <Chip tone="waiting">{t("finish.notYet")}</Chip>
            </div>
            {phone && (
              <ActionLink
                action="pickup.finish"
                pointId={pointId}
                status={status}
                variant="secondary"
                href={`tel:${phone.replace(/\s/g, "")}`}
                aria-label={t("finish.callName", { order: orderNumber, name: buyerName })}
              >
                {t("finish.call")}
              </ActionLink>
            )}
          </li>
        ))}
      </ul>
    </Card>
  );
}
