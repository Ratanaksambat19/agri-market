import Link from "next/link";
import { formatDate } from "@agri/shared";
import { Card, ProgressBar, StatusChip } from "@agri/ui";
import { ActionLink } from "@/access";
import { t } from "@/lib/i18n";
import type { DeliveryRow } from "@/queries/deliveries";

/** One sale at a drop-off point where this person works, with the next thing to do. */
export function PointCard({ delivery }: { delivery: DeliveryRow }) {
  const { saleNumber, saleName, pickupDate, point, status, expectedPacks, orders, ordersCollected } = delivery;
  const href = `/deliveries/${saleNumber}/${point.id}`;
  const isReady = status === "ready_for_pickup";
  const isFinished = status === "finished";
  const content = (
    <>
      {/* With large text the status goes below the name. */}
      <div className="flex flex-wrap items-start gap-x-2.5 gap-y-1">
        <h3 className="min-w-0 flex-1 basis-32 text-[17px] leading-6.5 font-bold break-words">{saleName}</h3>
        <StatusChip kind="delivery" status={status} />
      </div>
      <p className="text-sm leading-5.5 text-muted">{t("deliveries.details", { number: saleNumber, day: formatDate(pickupDate) })}</p>
      <p className="text-[15px] leading-6">
        {isReady || isFinished
          ? t("deliveries.collected", { collected: ordersCollected, count: orders })
          : t("deliveries.both", {
              first: t("deliveries.packs", { count: expectedPacks }),
              second: t("deliveries.orders", { count: orders }),
            })}
      </p>
    </>
  );
  const box = "flex flex-col gap-1.5 p-3.5";

  // Nothing left to do, so no button. The card opens how it went.
  if (isFinished) {
    return (
      <Link href={href} className={`${box} rounded-card border border-line bg-white active:bg-primary-tint`}>
        {content}
      </Link>
    );
  }
  return (
    <Card className={box}>
      {content}
      {isReady && <ProgressBar label={t("deliveries.collectedBar")} value={ordersCollected} max={orders} />}
      {/* Each one is only there in its own status, so never both. */}
      <div className="mt-1 empty:hidden">
        <ActionLink action="delivery.arrive" pointId={point.id} status={status} href={href} variant="secondary">
          {t("deliveries.receive")}
        </ActionLink>
        <ActionLink action="pickup.list" pointId={point.id} status={status} href={href} variant="secondary">
          {t("deliveries.continue")}
        </ActionLink>
      </div>
    </Card>
  );
}
