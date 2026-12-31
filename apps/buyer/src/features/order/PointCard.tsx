"use client";

import type { BuyerOrder } from "@agri/api";
import { formatLongDay } from "@agri/shared";
import { Card, PinIcon } from "@agri/ui";
import { t } from "@/lib/i18n";
import { openLink } from "@/lib/telegram";

/** Where to pick up, and when. `withMap` is for a screen that has its own button for the map. */
export function PointCard({ order: { dropoffPoint, parts }, withMap = true }: { order: BuyerOrder; withMap?: boolean }) {
  const { name, address, hours, mapUrl } = dropoffPoint;
  const days = [...new Set(parts.map(({ pickupDate }) => pickupDate))].sort();
  return (
    <Card className="flex items-center gap-3.5 p-3.5">
      <PinIcon className="size-5.5 text-primary" />
      <div className="min-w-0 flex-1 break-words">
        <p className="font-semibold">{name}</p>
        {/* Without a map, the address is all there is to find it. */}
        {!mapUrl && <p className="text-sm/normal text-muted">{address}</p>}
        {days.map((day) => (
          <p key={day} className="text-sm/normal text-muted">{t("order.pickupTime", { day: formatLongDay(day), hours })}</p>
        ))}
        {withMap && mapUrl && (
          <button
            type="button"
            onClick={() => openLink(mapUrl)}
            className="-mb-2.5 flex min-h-11 items-center font-semibold text-primary underline underline-offset-4 active:opacity-70"
          >
            {t("order.openInMaps")}
          </button>
        )}
      </div>
    </Card>
  );
}
