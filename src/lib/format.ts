import { daysBetween } from "./clock";
import { t } from "./i18n";

const timeZone = "Asia/Phnom_Penh";

export const formatRiel = (riel: number) => `${riel.toLocaleString("en-US")} ៛`;
export const formatKg = (kg: number) => t("kg", { kg });

export const formatTime = (ms: number) =>
  new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", minute: "2-digit" }).format(ms);

// Cambodia is UTC+7 all year. Weekday and month names come from src/locales,
// because not every phone has Khmer date names.
function dateParts(ms: number, weekdays: "date.weekdays" | "date.weekdaysShort" = "date.weekdaysShort") {
  const local = new Date(ms + 7 * 60 * 60_000);
  return {
    weekday: t(weekdays, { returnObjects: true })[local.getUTCDay()],
    day: local.getUTCDate(),
    month: t("date.months", { returnObjects: true })[local.getUTCMonth()],
  };
}

/** 24 December */
export const formatDate = (ms: number) => t("date.dayMonth", dateParts(ms));
/** Thu 24 December */
export const formatShortDay = (ms: number) => t("date.short", dateParts(ms));
/** Thursday 24 December */
export const formatLongDay = (ms: number) => t("date.long", dateParts(ms, "date.weekdays"));
/** Thu 14:00 */
export const formatWeekdayTime = (ms: number) => t("date.weekdayTime", { ...dateParts(ms), time: formatTime(ms) });

/** Today, Tomorrow, Yesterday or a date. */
export function formatRelativeDay(ms: number, now: number): string {
  const days = daysBetween(now, ms);
  if (days === 0) return t("time.today");
  if (days === 1) return t("time.tomorrow");
  if (days === -1) return t("time.yesterday");
  return formatShortDay(ms);
}

/** 3 h 20 min left. Rounds up, so the last minute still reads 1 min. */
export function formatTimeLeft(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 60_000));
  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  return hours > 0 ? t("time.leftHours", { hours, minutes }) : t("time.leftMinutes", { minutes });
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
