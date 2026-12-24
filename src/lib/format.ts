import { daysBetween } from "./clock";
import { copy } from "./copy";

const timeZone = "Asia/Phnom_Penh";

export const formatRiel = (riel: number) => `${riel.toLocaleString("en-US")} ៛`;
export const formatKg = (kg: number) => `${kg} kg`;

export const formatTime = (ms: number) =>
  new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", minute: "2-digit" }).format(ms);

// Built from parts because browsers disagree on the comma after the weekday.
function dateParts(ms: number, options: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat("en-GB", { timeZone, ...options })
    .formatToParts(ms)
    .filter((part) => part.type !== "literal")
    .map((part) => part.value)
    .join(" ");
}

/** 24 December */
export const formatDate = (ms: number) => dateParts(ms, { day: "numeric", month: "long" });
/** Thu 24 December */
export const formatShortDay = (ms: number) =>
  dateParts(ms, { weekday: "short", day: "numeric", month: "long" });
/** Thursday 24 December */
export const formatLongDay = (ms: number) =>
  dateParts(ms, { weekday: "long", day: "numeric", month: "long" });
/** Thu 14:00 */
export const formatWeekdayTime = (ms: number) =>
  `${dateParts(ms, { weekday: "short" })} ${formatTime(ms)}`;

/** Today, Tomorrow, Yesterday or a date. */
export function formatRelativeDay(ms: number, now: number): string {
  const days = daysBetween(now, ms);
  if (days === 0) return copy.time.today;
  if (days === 1) return copy.time.tomorrow;
  if (days === -1) return copy.time.yesterday;
  return formatShortDay(ms);
}

/** 3 h 20 min left. Rounds up, so the last minute still reads 1 min. */
export function formatTimeLeft(ms: number): string {
  const minutes = Math.max(0, Math.ceil(ms / 60_000));
  return copy.time.left(Math.floor(minutes / 60), minutes % 60);
}

/** 9:42 */
export function formatCountdown(ms: number): string {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

/** 8 to 15 digits, with or without spaces or a leading +. */
export function isValidPhone(phone: string): boolean {
  const compact = phone.replace(/\s/g, "");
  return /^\+?\d{8,15}$/.test(compact);
}
