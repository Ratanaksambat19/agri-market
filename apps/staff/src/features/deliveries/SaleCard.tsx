import Link from "next/link";
import { ProgressBar, StatusChip } from "@agri/ui";
import { t } from "@/lib/i18n";
import type { DeliveryRow } from "@/queries/deliveries";

/** One sale at the points of other people. The whole card opens the progress. */
export function SaleCard({ rows }: { rows: DeliveryRow[] }) {
  const { saleNumber, saleName } = rows[0];
  return (
    <Link
      href={`/deliveries/${saleNumber}`}
      className="flex flex-col gap-2.5 rounded-card border border-line bg-white p-3.5 active:bg-primary-tint"
    >
      <div className="flex flex-wrap items-baseline gap-x-2.5">
        <h3 className="min-w-0 flex-1 basis-32 text-[17px] leading-6.5 font-bold break-words">{saleName}</h3>
        <span className="text-sm/normal text-muted">{saleNumber}</span>
      </div>
      <ul className="flex flex-col gap-2.5 divide-y divide-line">
        {rows.map((row) => <PointLine key={row.point.id} row={row} />)}
      </ul>
    </Link>
  );
}

function PointLine({ row: { point, status, orders, ordersCollected, expectedPacks } }: { row: DeliveryRow }) {
  const isReady = status === "ready_for_pickup";
  return (
    <li className="flex flex-col gap-1 not-last:pb-2.5">
      <div className="flex flex-wrap items-center justify-between gap-x-2.5 gap-y-1">
        <span className="min-w-0 font-semibold break-words">{point.name}</span>
        <StatusChip kind="delivery" status={status} />
      </div>
      <p className="text-sm/normal text-muted">
        {isReady || status === "finished"
          ? t("deliveries.collected", { collected: ordersCollected, count: orders })
          : t("deliveries.both", {
              first: t("deliveries.orders", { count: orders }),
              second: t("deliveries.packs", { count: expectedPacks }),
            })}
      </p>
      {isReady && <ProgressBar label={t("deliveries.collectedBar")} value={ordersCollected} max={orders} />}
    </li>
  );
}
