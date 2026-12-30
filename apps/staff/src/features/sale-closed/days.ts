import type { SaleSummary } from "@agri/api";
import { formatDate } from "@agri/shared";
import { t } from "@/lib/i18n";

/** The selling day and the pickup day: "28 to 29 December", or "31 December to 1 January". */
export function saleDays({ sellingDate, pickupDate }: Pick<SaleSummary, "sellingDate" | "pickupDate">): string {
  const isSameMonth = sellingDate.slice(0, 7) === pickupDate.slice(0, 7);
  const from = isSameMonth ? String(Number(sellingDate.slice(8))) : formatDate(sellingDate);
  return t("saleClosed.days", { from, to: formatDate(pickupDate) });
}
