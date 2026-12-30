import type { SaleSummary } from "@agri/api";
import { formatDate } from "@agri/shared";

/** The selling day and the pickup day: "28" and "29 December", or "31 December" and "1 January". */
export function saleDates({ sellingDate, pickupDate }: Pick<SaleSummary, "sellingDate" | "pickupDate">) {
  const isSameMonth = sellingDate.slice(0, 7) === pickupDate.slice(0, 7);
  return { start: isSameMonth ? String(Number(sellingDate.slice(8))) : formatDate(sellingDate), end: formatDate(pickupDate) };
}
