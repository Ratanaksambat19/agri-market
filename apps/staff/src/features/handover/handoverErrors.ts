import { ApiError, type HandoverResult } from "@agri/api";
import { formatTime } from "@agri/shared";
import { t } from "@/lib/i18n";

export const codeOf = (error: unknown) => (error instanceof ApiError ? error.code : "UNKNOWN");

/** After one of these, nobody can pay for this order here. The screen says why instead of asking for money. */
const FINAL = ["ALREADY_PAID", "NOT_READY", "WRONG_POINT", "PICKUP_FINISHED", "NOT_FOUND"];
export const isFinal = (error: unknown): error is ApiError => error instanceof ApiError && FINAL.includes(error.code);

/** The server gave no clear answer, so the payment may have been saved all the same. */
export const mayBeSaved = (error: unknown) =>
  error instanceof ApiError && (error.status === 0 || error.status >= 500 || error.code === "UNKNOWN");

/** The earlier payment that turned out to be saved. See useTakePayment. */
export function savedEarlier(error: unknown): HandoverResult | null {
  if (codeOf(error) !== "AMOUNT_CHANGED") return null;
  const { saved }: { saved?: HandoverResult } = Object((error as ApiError).details);
  return saved ?? null;
}

const words = (value: unknown) => (typeof value === "string" && value ? value : undefined);

/** What to say about an error of the kind above. `hasLater`: the screen showed goods that had not arrived. */
export function explain(error: ApiError, hasLater: boolean): { title: string; text?: string } {
  const { paidAt, paidBy, moreToCome, point } = Object(error.details);
  switch (error.code) {
    case "ALREADY_PAID": {
      const time = words(paidAt);
      const name = words(paidBy);
      const lines = [name && t("handover.takenBy", { name }), (moreToCome === true || hasLater) && t("handover.moreToCome")];
      return {
        title: time ? t("pickupResult.ALREADY_PAID", { time: formatTime(time) }) : t("handover.alreadyPaid"),
        text: lines.filter(Boolean).join("\n") || undefined,
      };
    }
    case "WRONG_POINT": {
      const name = words(Object(point).name);
      return { title: name ? t("pickupResult.WRONG_POINT", { point: name }) : t("handover.otherPoint") };
    }
    case "NOT_READY":
      return { title: t("pickupResult.NOT_READY") };
    case "PICKUP_FINISHED":
      return { title: t("pickupResult.PICKUP_FINISHED") };
    default:
      return { title: t("pickupResult.NOT_FOUND") };
  }
}
