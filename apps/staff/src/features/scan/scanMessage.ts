import { ApiError } from "@agri/api";
import { formatTime } from "@agri/shared";
import { t } from "@/lib/i18n";

/** Why a scan did not open an order (SRS 8.5). */
export function scanMessage(error: Error): string {
  if (!(error instanceof ApiError)) return t("scan.failed");
  const details = (error.details ?? {}) as { point?: { name?: string }; paidAt?: string };
  switch (error.code) {
    case "WRONG_POINT":
      return details.point?.name ? t("pickupResult.WRONG_POINT", { point: details.point.name }) : t("scan.failed");
    case "ALREADY_PAID":
      return details.paidAt ? t("pickupResult.ALREADY_PAID", { time: formatTime(details.paidAt) }) : t("scan.failed");
    case "NOT_READY":
      return t("pickupResult.NOT_READY");
    case "PICKUP_FINISHED":
      return t("pickupResult.PICKUP_FINISHED");
    case "CODE_NOT_FOUND":
    case "NOT_FOUND":
    // Any code can be in front of the camera, such as a long link. The server may refuse its form before it looks for it.
    case "INVALID_INPUT":
      return t("pickupResult.CODE_NOT_FOUND");
    case "NETWORK":
      return t("scan.notChecked");
    default:
      return t("scan.failed");
  }
}
