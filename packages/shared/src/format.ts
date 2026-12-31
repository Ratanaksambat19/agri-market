import { daysBetween, toMs, type Time } from "./clock";
import { dateNames, t } from "./i18n";

// Dates and times take epoch milliseconds or the API's text, such as "2026-12-28T08:00:00Z" or "2026-12-28".

const timeZone = "Asia/Phnom_Penh";

export const formatRiel = (riel: number) => `${riel.toLocaleString("en-US")} ៛`;
export const formatKg = (kg: number) => t("common.kg", { kg });

export const formatTime = (time: Time) =>
  new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", minute: "2-digit" }).format(toMs(time));

// Cambodia is UTC+7 all year. Weekday and month names come from the language files,
// because not every phone has Khmer date names.
function dateParts(time: Time, weekdays: "weekdays" | "weekdaysShort" = "weekdaysShort") {
  const local = new Date(toMs(time) + 7 * 60 * 60_000);
  return {
    weekday: dateNames(weekdays)[local.getUTCDay()],
    day: local.getUTCDate(),
    month: dateNames("months")[local.getUTCMonth()],
  };
}

/** 24 December */
export const formatDate = (time: Time) => t("date.dayMonth", dateParts(time));
/** Thu 24 December */
export const formatShortDay = (time: Time) => t("date.short", dateParts(time));
/** Thursday 24 December */
export const formatLongDay = (time: Time) => t("date.long", dateParts(time, "weekdays"));
/** Thu 14:00 */
export const formatWeekdayTime = (time: Time) => t("date.weekdayTime", { ...dateParts(time), time: formatTime(time) });

/** Today, Tomorrow, Yesterday or a date. */
export function formatRelativeDay(time: Time, now: Time): string {
  const days = daysBetween(now, time);
  if (days === 0) return t("time.today");
  if (days === 1) return t("time.tomorrow");
  if (days === -1) return t("time.yesterday");
  return formatShortDay(time);
}

/** 29/12/2026, in both languages. */
export const formatDayNumbers = (date: string): string => date.split("-").reverse().join("/");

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
