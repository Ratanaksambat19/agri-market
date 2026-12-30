"use client";

import Link from "next/link";
import type { BuyerOrder } from "@agri/api";
import { formatKg, formatRiel } from "@agri/shared";
import { StatusChip } from "@agri/ui";
import { t } from "@/lib/i18n";
import { pickupDays } from "./pickupDays";

export function OrderCard({ order }: { order: BuyerOrder }) {
  const { number, status, dropoffPoint, parts, totalKg, totalAmount } = order;
  // Without what was paid on an earlier visit, or can no longer be collected.
  const open = parts.filter((part) => part.status === "ordered" || part.status === "ready_for_pickup");
  const kg = open.reduce((sum, part) => sum + part.totalKg, 0);
  const total = open.reduce((sum, part) => sum + part.amount, 0);
  return (
    <Link href={`/orders/${number}`} className="block rounded-card border border-line bg-white p-3.5 active:bg-primary-tint">
      <span className="flex items-start justify-between gap-3">
        <span className="min-w-0 text-[17px] leading-6.5 font-bold break-words">
          {parts.map(({ saleNumber, saleName }) => <span key={saleNumber} className="block">{saleName}</span>)}
        </span>
        <span className="shrink-0"><StatusChip kind="order" status={status} /></span>
      </span>
      <span className="mt-1 block text-[15px]/normal break-words text-muted">
        {t("ordersList.line", { number, point: dropoffPoint.name, days: pickupDays(parts.map(({ pickupDate }) => pickupDate)) })}
      </span>
      <span className="mt-0.5 block text-[15px]/normal font-semibold">
        {open.length > 0
          ? t("ordersList.toPay", { kg: formatKg(kg), total: formatRiel(total) })
          : t("ordersList.amounts", { kg: formatKg(totalKg), total: formatRiel(totalAmount) })}
      </span>
    </Link>
  );
}
