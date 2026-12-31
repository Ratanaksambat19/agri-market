import type { IsoDate } from "@agri/api";
import { formatDate } from "@agri/shared";
import { t } from "@/lib/i18n";

/** "29/12/2026", or "29/12/2026 and 30/12/2026" when the goods come on more than one day. */
export function pickupDays(dates: IsoDate[]): string {
  const days = [...new Set(dates)].sort().map((day) => formatDate(day));
  const last = days.pop() ?? "";
  return days.length === 0 ? last : t("ordersList.twoDays", { first: days.join(", "), last });
}
