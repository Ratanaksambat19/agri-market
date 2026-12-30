import { daysBetween, formatDate, formatTime, useNow } from "@agri/shared";
import { AlertIcon, Card, PinIcon, ProgressBar, Row, StatusChip } from "@agri/ui";
import { t } from "@/lib/i18n";
import type { DeliveryRow } from "@/queries/deliveries";

/** How far one drop-off point is. */
export function PointCard({ delivery }: { delivery: DeliveryRow }) {
  const { point, status, arrivedAt, arrivedBy, finishedAt, finishedBy, orders, ordersCollected } = delivery;
  const when = useWhen();
  return (
    <Card className="flex flex-col gap-2 p-3.5 text-[15px]">
      {/* With large text the status goes below the name. */}
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
        <PinIcon className="size-5.5 text-primary" />
        <h2 className="min-w-0 flex-1 basis-28 text-[17px] leading-6.5 font-bold break-words">{point.name}</h2>
        <StatusChip kind="delivery" status={status} />
      </div>
      {arrivedAt === null ? (
        <>
          <Row label={t("progress.expected")} value={t("progress.expectedPacks", { count: delivery.expectedPacks })} />
          <Row label={t("progress.orders")} value={t("progress.orderCount", { count: orders })} />
        </>
      ) : (
        <>
          <Received delivery={delivery} />
          <Row label={t("progress.arrived")} value={when(arrivedAt)} />
          {arrivedBy && <Row label={t("progress.arrivedBy")} value={arrivedBy} />}
          {finishedAt && <Row label={t("progress.finished")} value={when(finishedAt)} />}
          {finishedBy && <Row label={t("progress.finishedBy")} value={finishedBy} />}
          <Row label={t("progress.collected")} value={t("progress.collectedOrders", { collected: ordersCollected, count: orders })} />
          <ProgressBar label={t("progress.collected")} value={ordersCollected} max={orders} />
        </>
      )}
    </Card>
  );
}

function Received({ delivery: { receivedPacks, expectedPacks } }: { delivery: DeliveryRow }) {
  const received = receivedPacks ?? expectedPacks;
  const difference = received - expectedPacks;
  return (
    <div>
      <Row label={t("progress.received")} value={t("progress.receivedPacks", { received, count: expectedPacks })} />
      {difference !== 0 && (
        <p className="flex items-center justify-end gap-1 text-sm/normal font-semibold text-waiting">
          <AlertIcon className="size-4" />
          {difference < 0 ? t("progress.short", { count: -difference }) : t("progress.extra", { count: difference })}
        </p>
      )}
    </div>
  );
}

/** The time, with the day in front when that was not today. */
function useWhen() {
  const now = useNow(60_000);
  return (at: string) => {
    const time = formatTime(at);
    return daysBetween(at, now) === 0 ? t("progress.at", { time }) : t("time.dayAndTime", { day: formatDate(at), time });
  };
}
