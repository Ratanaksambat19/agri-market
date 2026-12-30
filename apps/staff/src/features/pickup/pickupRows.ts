import type { PickupRow } from "@agri/api";

export const isCollected = ({ status }: PickupRow) => status === "paid";
export const isWaiting = ({ status }: PickupRow) => status === "ready_for_pickup";

/** Orders still to collect first, in the order of the server. Then the paid ones, newest first. */
export function inOrder(rows: PickupRow[]): PickupRow[] {
  const paidAt = (row: PickupRow) => (row.paidAt ? Date.parse(row.paidAt) : 0);
  return [...rows.filter(isWaiting), ...rows.filter((row) => !isWaiting(row)).sort((a, b) => paidAt(b) - paidAt(a))];
}
