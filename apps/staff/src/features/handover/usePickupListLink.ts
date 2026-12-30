import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import type { PickupRow } from "@agri/api";
import { keys } from "@/queries/keys";

interface Order {
  pointId: string;
  orderNumber: string;
  /** Of its ready goods. Left out when the order did not load. */
  saleNumbers?: string[];
}

/**
 * The pickup list to go back to. One order can be in the lists of two sales, and it can be opened by its code from
 * the Delivery tab. So: the list with this order that was open last, then the list of its first sale.
 * It stays the same while the screen is open, also when the lists load again after a payment.
 */
export function usePickupListLink({ pointId, orderNumber, saleNumbers }: Order): string {
  const client = useQueryClient();
  const [link] = useState(() => {
    const [last] = client
      .getQueryCache()
      .findAll({ queryKey: keys.pickupList() })
      .map(({ queryKey, state }) => ({
        sale: String(queryKey[1]),
        point: queryKey[2],
        hasOrder: ((state.data ?? []) as PickupRow[]).some((row) => row.orderNumber === orderNumber),
        at: state.dataUpdatedAt,
      }))
      .filter(({ sale, point, at }) => point === pointId && at > 0 && (saleNumbers?.includes(sale) ?? true))
      .sort((a, b) => Number(b.hasOrder) - Number(a.hasOrder) || b.at - a.at);
    const sale = last?.sale ?? saleNumbers?.[0];
    return sale ? `/deliveries/${sale}/${pointId}` : "/deliveries";
  });
  return link;
}
