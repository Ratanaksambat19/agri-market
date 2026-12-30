"use client";

import Link from "next/link";
import type { SaleDetail, SalePoint } from "@agri/api";
import { Card, StatusChip } from "@agri/ui";
import { useAccess } from "@/access";
import { t } from "@/lib/i18n";
import { useDelivery } from "@/queries/deliveries";

/** Every drop-off point with orders. It opens the progress of the delivery, for someone who may see that. */
export function PointsCard({ sale }: { sale: SaleDetail }) {
  // Without a point it asks "at any point?". The next page shows every point the person may see.
  const canOpen = useAccess().can("delivery.view");
  const content = (
    <>
      <h2 className="font-bold">{t("saleClosed.points")}</h2>
      <ul className="divide-y divide-line">
        {sale.points.map((point) => (
          <PointRow key={point.id} saleNumber={sale.number} point={point} />
        ))}
      </ul>
    </>
  );
  if (!canOpen) return <Card>{content}</Card>;
  return (
    <Link href={`/deliveries/${sale.number}`} className="block rounded-card border border-line bg-white p-3.5 active:bg-primary-tint">
      {content}
    </Link>
  );
}

/** The sale knows the buyers and packs of a point. Its status and number of orders come with the delivery. */
function PointRow({ saleNumber, point }: { saleNumber: string; point: SalePoint }) {
  const { data: delivery, isLoading } = useDelivery(saleNumber, point.id);
  const who = delivery
    ? t("saleClosed.orders", { count: delivery.orders })
    : t("saleClosed.buyers", { count: point.buyerCount });
  // 1 kg is 1 pack.
  const packs = t("saleClosed.packs", { count: delivery?.expectedPacks ?? point.orderedKg });
  return (
    <li className="py-2.5 last:pb-0">
      <div className="flex flex-wrap items-center justify-between gap-x-2.5 gap-y-1">
        <span className="min-w-0 font-semibold break-words">{point.name}</span>
        {delivery && <StatusChip kind="delivery" status={delivery.status} />}
        {isLoading && <span className="h-6 w-20 animate-pulse rounded-full bg-line" />}
      </div>
      <p className="text-sm/normal text-muted">
        {/* Not the buyers first and then the orders: the text would change under the eyes. */}
        {isLoading ? (
          <span className="inline-block h-3 w-40 animate-pulse rounded-full bg-line" />
        ) : (
          t("saleClosed.pointDetail", { who, packs })
        )}
      </p>
    </li>
  );
}
