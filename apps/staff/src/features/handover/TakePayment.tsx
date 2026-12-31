"use client";

import type { UseQueryResult } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import type { Handover, HandoverResult, PaymentMethod } from "@agri/api";
import { formatRiel } from "@agri/shared";
import { AlertIcon, Button, ButtonLink, CheckIcon, GO_BACK, Notice, OptionButtons, PullToRefresh, ScreenLayout, showToast } from "@agri/ui";
import { ActionButton } from "@/access";
import { t } from "@/lib/i18n";
import { useTakePayment } from "@/queries/pickup";
import { CannotPay } from "./CannotPay";
import { LaterGoods, ReadyGoods } from "./Goods";
import { codeOf, isFinal, mayBeSaved, savedEarlier } from "./handoverErrors";
import { ScanOther } from "./ScanOther";
import { usePickupListLink } from "./usePickupListLink";

interface Props {
  pointId: string;
  pointName?: string;
  handover: Handover;
  /** The one that `handover` comes from. It loads again by itself, and can then say that someone else took the payment. */
  query: UseQueryResult<Handover>;
}

export function TakePayment({ pointId, pointName, handover, query }: Props) {
  const { orderNumber, buyerName, amount, packs, parts, laterParts } = handover;
  const router = useRouter();
  const list = usePickupListLink({ pointId, orderNumber, saleNumbers: parts.map(({ saleNumber }) => saleNumber) });
  const payment = useTakePayment(pointId, handover);

  // A choice is for the amount that was on screen. When that changes in any way, it does not count any more.
  const goods = [amount, ...parts.map(({ id }) => id)].join(" ");
  const [firstGoods] = useState(goods);
  const [choice, setChoice] = useState<{ goods: string; method: PaymentMethod } | null>(null);
  const method = choice?.goods === goods ? choice.method : null;
  /** An earlier payment without an answer, which was saved after all. */
  const [saved, setSaved] = useState<HandoverResult | null>(null);

  const { error, data: paid } = payment;
  // After a success the pickup list is on its way. Nobody can press again until then.
  const isBusy = payment.isPending || payment.isSuccess;
  const isUnsure = error !== null && !isFinal(error) && codeOf(error) !== "AMOUNT_CHANGED";
  /** The amount on screen is still the old one, because the new one did not load. */
  const isOld = codeOf(error) === "AMOUNT_CHANGED" && query.isError;
  const isChanged = goods !== firstGoods || codeOf(error) === "AMOUNT_CHANGED";

  const final = isFinal(error) ? error : isFinal(query.error) ? query.error : null;
  // While nobody knows whether the payment was saved, only "already paid" is an answer to that.
  if (final && !isBusy && (!isUnsure || final.code === "ALREADY_PAID")) {
    return (
      <CannotPay
        pointId={pointId}
        orderNumber={orderNumber}
        pointName={pointName}
        error={final}
        back={list}
        hasLater={laterParts.length > 0}
      />
    );
  }

  function send(method: PaymentMethod) {
    payment.mutate(method, {
      // The answer tells what was saved. That can be an earlier try, with the other method.
      onSuccess: (paid) => {
        const values = { order: paid.orderNumber, amount: formatRiel(paid.amount) };
        if (paid.method === method) showToast(paid.method === "CASH" ? t("handover.paidCash", values) : t("handover.paidKhqr", values));
        else showToast(paid.method === "CASH" ? t("handover.savedAsCash", values) : t("handover.savedAsKhqr", values), "warning");
        // Not "push", so the phone's back button does not open an order that is done.
        router.replace(list, GO_BACK);
      },
      onError: (error) => {
        if (codeOf(error) !== "AMOUNT_CHANGED") return;
        // The new amount is on screen by now.
        setChoice(null);
        setSaved(savedEarlier(error));
      },
    });
  }

  function label(): string {
    if (payment.isPending) return t("handover.saving");
    const received = paid?.method ?? method;
    if (!received) return t("handover.choose");
    if (isUnsure) return t("common.tryAgain");
    return received === "CASH" ? t("handover.receivedCash") : t("handover.receivedKhqr");
  }

  return (
    <ScreenLayout
      title={t("handover.title")}
      subtitle={pointName}
      back={list}
      onBack={() => {
        // The answer comes when this screen is gone, so nothing here can tell about it any more.
        if (payment.isPending) showToast(t("handover.leftEarly", { order: orderNumber }), "warning");
        return true;
      }}
      bottom={
        <>
          {isUnsure && (
            <Notice tone="warning" title={t("handover.notSaved")}>
              {mayBeSaved(error) ? t("handover.noAnswer") : t("error.UNKNOWN")}
            </Notice>
          )}
          {isOld ? (
            <Button loading={query.isFetching} onClick={() => void query.refetch()}>{t("common.tryAgain")}</Button>
          ) : (
            <ActionButton
              action="pickup.handover"
              pointId={pointId}
              status={parts[0]?.status ?? ""}
              icon={(method || paid) && !isUnsure ? <CheckIcon /> : undefined}
              loading={isBusy}
              disabled={!method}
              onClick={() => method && send(method)}
            >
              {label()}
            </ActionButton>
          )}
          {isUnsure ? (
            <ButtonLink variant="secondary" href={list} {...GO_BACK}>{t("handover.toList")}</ButtonLink>
          ) : (
            <ScanOther pointId={pointId} disabled={isBusy} />
          )}
        </>
      }
    >
      <PullToRefresh onRefresh={() => query.refetch()}>
        <div className="flex flex-col gap-3">
          {/* Green would look like "go on" next to the warning. */}
          <div className={`flex items-center gap-2.5 rounded-button px-3.5 py-3 ${isUnsure ? "bg-waiting-bg text-waiting" : "bg-ready-bg text-ready"}`}>
            {isUnsure ? <AlertIcon className="size-6 shrink-0" /> : <CheckIcon className="size-6 shrink-0" />}
            <p className="min-w-0 flex-1 font-semibold">{isUnsure ? t("handover.notYet") : t("status.order.ready_for_pickup")}</p>
            <p className="min-w-0 text-right font-bold break-words">{orderNumber} {buyerName}</p>
          </div>

          {isOld ? (
            <Seen><Notice tone="warning" title={t("handover.amountChanged")}>{t("handover.oldAmount")}</Notice></Seen>
          ) : isChanged && (
            <Seen>
              {saved ? (
                <Notice
                  tone="warning"
                  title={t(saved.method === "CASH" ? "handover.alreadyTakenCash" : "handover.alreadyTakenKhqr", { amount: formatRiel(saved.amount) })}
                >
                  {t("handover.alreadyTakenText")}
                </Notice>
              ) : (
                <Notice tone="warning" title={t("handover.amountChanged")}>{t("handover.amountChangedText")}</Notice>
              )}
            </Seen>
          )}

          <div
            className={`flex flex-col items-center rounded-card border p-3.5 text-center ${isChanged ? "border-attention bg-waiting-bg ring-1 ring-attention ring-inset" : "border-line bg-white"}`}
          >
            <p className="text-sm leading-5.5 text-muted">{t("handover.toCollect")}</p>
            <p className={`max-w-full text-4xl leading-13.5 font-bold break-words ${isOld ? "text-muted line-through" : ""}`}>{formatRiel(amount)}</p>
            <p className="text-sm leading-5.5 text-muted">
              {t("handover.fromSales", { count: parts.length, packs: t("handover.packs", { count: packs }) })}
            </p>
          </div>

          {/* While it is sending, a new choice would not count. */}
          <fieldset disabled={isBusy || isOld} className="min-w-0">
            <OptionButtons
              label={t("handover.paysWith")}
              columns={2}
              value={paid?.method ?? method}
              onChange={(value) => setChoice({ goods, method: value === "CASH" ? "CASH" : "KHQR" })}
              options={[{ value: "CASH", label: t("handover.cash") }, { value: "KHQR", label: t("handover.khqr") }]}
            />
          </fieldset>
          {(paid?.method ?? method) === "KHQR" && <Notice tone="warning">{t("handover.khqrNote")}</Notice>}

          <ReadyGoods parts={parts} />
          {laterParts.length > 0 && <LaterGoods parts={laterParts} />}
          <p className="text-sm/normal text-muted">{t("handover.message")}</p>
        </div>
      </PullToRefresh>
    </ScreenLayout>
  );
}

const scrollHere = (box: HTMLElement | null) => box?.scrollIntoView({ block: "center" });

/** Scrolls to what is inside when it appears. The person may be looking at the goods below. */
function Seen({ children }: { children: ReactNode }) {
  return <div ref={scrollHere}>{children}</div>;
}
