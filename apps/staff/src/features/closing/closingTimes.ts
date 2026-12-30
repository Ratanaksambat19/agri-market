import type { SaleSummary } from "@agri/api";
import { atTime, formatTime, toMs } from "@agri/shared";

/** The same hours as for a new sale. */
const FIRST = 10;
const LAST = 18;
/** Two rows of three. */
const COUNT = 6;

/**
 * The times to choose from, such as "16:00": six around the present one, on the selling day and later than now.
 * The present one is always there, also when it is not on the hour. Late in the day there are fewer than six.
 */
export function closingTimes({ sellingDate, closesAt }: Pick<SaleSummary, "sellingDate" | "closesAt">, now: number): string[] {
  const hours = Array.from({ length: LAST - FIRST + 1 }, (_, index) => atTime(sellingDate, 0, FIRST + index));
  const present = toMs(closesAt);
  const times = [...new Set([...hours.filter((time) => time > now), present])].sort((a, b) => a - b);
  const start = Math.max(0, Math.min(times.indexOf(present) - COUNT / 2, times.length - COUNT));
  return times.slice(start, start + COUNT).map(formatTime);
}
