import type { SaleSummary } from "@agri/api";
import { formatDate } from "@agri/shared";
import { t } from "./i18n";

/** The selling day and the pickup day: "28/12/2026 to 29/12/2026". */
export const saleDays = ({ sellingDate, pickupDate }: Pick<SaleSummary, "sellingDate" | "pickupDate">): string =>
  t("parts.days", { from: formatDate(sellingDate), to: formatDate(pickupDate) });
