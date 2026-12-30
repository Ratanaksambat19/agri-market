import type { IsoDate } from "@agri/api";
import { formatDate } from "@agri/shared";
import { t } from "@/lib/i18n";

/** "29 and 30 December", or "31 December and 1 January". The month stands once when it is the same. */
export function pickupDays(dates: IsoDate[]): string {
  const days = [...new Set(dates)].sort();
  const names = days.map((day, index) =>
    days[index + 1]?.slice(0, 7) === day.slice(0, 7) ? String(Number(day.slice(8))) : formatDate(day),
  );
  const last = names.pop() ?? "";
  return names.length === 0 ? last : t("ordersList.twoDays", { first: names.join(", "), last });
}
