"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ApiError, type DeliveryDetail } from "@agri/api";
import { Card, CheckIcon, ConfirmSheet, GO_BACK, ItemRow, Notice, NumberField, PullToRefresh, Row, ScreenLayout } from "@agri/ui";
import { ActionButton, Can, useAccess } from "@/access";
import { t } from "@/lib/i18n";
import { useArrive } from "@/queries/deliveries";
import { keys } from "@/queries/keys";
import { useTellResult } from "./useTellResult";

/** No delivery comes near it, and the box has room for four digits. */
const MOST = 9999;

/**
 * While the point waits for the goods. After Arrived, the same page becomes the pickup list by itself.
 * Someone who may not press Arrived sees what is expected.
 */
export function ArriveScreen({ delivery }: { delivery: DeliveryDetail }) {
  const { saleNumber, saleName, point, status, expectedPacks, buyers, items } = delivery;
  // Empty at first, so people count.
  const [packs, setPacks] = useState<number | null>(null);
  const [asking, setAsking] = useState(false);
  const client = useQueryClient();
  const router = useRouter();
  const { can } = useAccess();
  const arrive = useArrive(delivery);
  const { tell, sending } = useTellResult(delivery);
  const { error, reset } = arrive;
  // Next.js keeps this screen when it is left. An old error must not show when the person comes back.
  useEffect(() => reset, [reset]);

  // Also after it worked, until the pickup list is there. Then nobody can press again.
  const busy = arrive.isPending || arrive.isSuccess;

  function send(receivedPacks: number) {
    sending(receivedPacks);
    arrive.mutate({ receivedPacks }, {
      onSuccess: (result) => {
        tell({ ...result, buyers: result.buyersNotified });
        setAsking(false);
        // The page becomes the pickup list, which not everyone may open.
        if (!can("pickup.list", { pointId: point.id, status: result.status })) router.replace("/deliveries", GO_BACK);
      },
      onError: (error) => {
        // Nothing in the sheet can help then. Without an answer, "Try again" does.
        if (!isLost(error)) setAsking(false);
      },
    });
  }

  const problem = error && !busy && (
    isLost(error) ? (
      <Notice tone="warning" title={t("arrive.notSaved")}>{t("arrive.notSavedText")}</Notice>
    ) : (
      <Notice tone="warning">{t("arrive.failed")}</Notice>
    )
  );

  return (
    <ScreenLayout
      title={saleName}
      subtitle={t("arrive.subtitle", { number: saleNumber, point: point.name })}
      back="/deliveries"
      bottom={
        can("delivery.arrive", { pointId: point.id, status }) && (
          <>
            {!asking && problem}
            <ActionButton
              action="delivery.arrive"
              pointId={point.id}
              status={status}
              icon={<CheckIcon />}
              disabled={!packs}
              loading={busy}
              onClick={() => setAsking(true)}
            >
              {t("arrive.button")}
            </ActionButton>
          </>
        )
      }
    >
      <PullToRefresh onRefresh={() => client.invalidateQueries({ queryKey: keys.delivery(saleNumber, point.id) })}>
        <div className="flex flex-col gap-3">
          <Can
            action="delivery.arrive"
            pointId={point.id}
            status={status}
            fallback={<Card className="p-3.5 font-bold">{t("arrive.expected", { count: expectedPacks })}</Card>}
          >
            <Card className="flex items-center gap-2.5 p-3.5">
              <div className="min-w-0 flex-1">
                <p className="font-bold break-words">{t("arrive.counted")}</p>
                <p className="text-sm/normal break-words text-muted">{t("arrive.expected", { count: expectedPacks })}</p>
              </div>
              {/* The one number of this screen, so larger than in a list. */}
              <div className="w-23 shrink-0 [&_input]:h-13 [&_input]:max-w-none [&_input]:text-[22px] [&_input]:font-bold">
                <NumberField compact label={t("arrive.counted")} value={packs} onChange={setPacks} max={MOST} />
              </div>
            </Card>
            <Difference packs={packs} expected={expectedPacks} />
          </Can>
          <Card className="flex flex-col gap-2.5 p-3.5">
            <h2 className="font-bold">{t("arrive.items")}</h2>
            {items.map(({ name, packs }, index) => (
              <ItemRow
                key={index}
                photoUrl={null}
                name={name}
                end={<span className="text-[15px] font-semibold">{t("arrive.packs", { count: packs })}</span>}
              />
            ))}
          </Card>
          <Can action="delivery.arrive" pointId={point.id} status={status}>
            <Notice tone="info">{t("arrive.note")}</Notice>
          </Can>
        </div>
      </PullToRefresh>
      <ConfirmSheet
        open={asking && Boolean(packs)}
        title={t("arrive.askTitle")}
        onClose={() => setAsking(false)}
        confirm={
          <ActionButton action="delivery.arrive" pointId={point.id} status={status} loading={busy} onClick={() => send(packs ?? 0)}>
            {error && !busy ? t("common.tryAgain") : t("arrive.confirm")}
          </ActionButton>
        }
        cancelLabel={t("arrive.cancel")}
      >
        <div className="flex flex-col gap-1.5 rounded-card border border-line bg-page p-3.5 text-[15px]">
          <Row label={t("arrive.received")} value={t("arrive.receivedPacks", { received: packs ?? 0, count: expectedPacks })} />
          {packs !== null && packs !== expectedPacks && (
            <p className="text-right font-semibold text-waiting">{differenceText(packs, expectedPacks)}</p>
          )}
          <Row label={t("arrive.toMessage")} value={t("arrive.buyers", { count: buyers })} />
        </div>
        <Notice tone="warning">{t("arrive.warning")}</Notice>
        {problem}
      </ConfirmSheet>
    </ScreenLayout>
  );
}

/** No answer, or a broken server in between. It may have been saved, and sending it again is safe. */
const isLost = (error: Error) => error instanceof ApiError && (error.status === 0 || error.status >= 500);

const differenceText = (packs: number, expected: number) =>
  packs < expected ? t("arrive.short", { count: expected - packs }) : t("arrive.extra", { count: packs - expected });

/** Waits until the person stops typing. Otherwise the 1 of 121 already says "120 packs short", also to a screen reader. */
function Difference({ packs, expected }: { packs: number | null; expected: number }) {
  const [settled, setSettled] = useState(packs);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(packs), 500);
    return () => clearTimeout(timer);
  }, [packs]);
  if (packs === null || packs !== settled || packs === expected) return null;
  if (packs === 0) return <Notice tone="warning">{t("arrive.nothing")}</Notice>;
  return <Notice tone="warning" title={differenceText(packs, expected)}>{t("arrive.differenceText")}</Notice>;
}
