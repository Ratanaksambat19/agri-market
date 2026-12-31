import { beforeEach, expect, it } from "vitest";
import { atTime } from "./clock";
import { setLocale } from "./i18n";
import {
  formatCountdown,
  formatDate,
  formatDayNumbers,
  formatKg,
  formatLongDay,
  formatRelativeDay,
  formatRiel,
  formatShortDay,
  formatTime,
  formatTimeLeft,
  isValidPhone,
} from "./format";

beforeEach(() => setLocale("en"));

it("uses Phnom Penh days and times", () => {
  // 18:30 UTC on 23 December is already 24 December in Phnom Penh.
  const late = Date.UTC(2026, 11, 23, 18, 30);
  expect(formatTime(late)).toBe("01:30");
  expect(formatTime(atTime(late, 0, 11, 40))).toBe("11:40");
  expect(formatShortDay(atTime(late, 0))).toBe("Thu 24 December");
  expect(formatLongDay(atTime(late, 1))).toBe("Friday 25 December");
});

it("takes the API's times and dates", () => {
  expect(formatTime("2026-12-28T08:00:00Z")).toBe("15:00");
  expect(formatLongDay("2026-12-28T18:30:00Z")).toBe("Tuesday 29 December");
  expect(formatDate("2026-12-29")).toBe("29 December");
  expect(formatDayNumbers("2026-12-29")).toBe("29/12/2026");
  expect(formatRelativeDay("2026-12-29", "2026-12-28T04:40:00Z")).toBe("Tomorrow");
});

it("formats money and time left", () => {
  expect(formatRiel(15_500)).toBe("15,500 ៛");
  expect(formatTimeLeft(200 * 60_000 - 5_000)).toBe("3 h 20 min left");
  expect(formatCountdown(582_000)).toBe("9:42");
});

it("checks phone numbers", () => {
  for (const good of ["012 345 678", "+855 12 345 678", "12345678"]) expect(isValidPhone(good)).toBe(true);
  for (const bad of ["", "1234567", "1234567890123456", "01234567a", "012+345678"]) expect(isValidPhone(bad)).toBe(false);
});

it("writes dates and quantities in Khmer", () => {
  setLocale("km");
  const day = atTime(Date.UTC(2026, 11, 24), 0);
  expect(formatLongDay(day)).toBe("ថ្ងៃព្រហស្បតិ៍ ទី24 ខែធ្នូ");
  expect(formatTimeLeft(200 * 60_000)).toBe("នៅសល់ 3 ម៉ោង 20 នាទី");
  expect(formatKg(5)).toBe("5 គីឡូ");
});
