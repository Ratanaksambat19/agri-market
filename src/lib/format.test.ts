import { expect, it } from "vitest";
import { atTime } from "./clock";
import { formatCountdown, formatLongDay, formatRiel, formatShortDay, formatTime, formatTimeLeft, isValidPhone } from "./format";

it("uses Phnom Penh days and times", () => {
  // 18:30 UTC on 23 December is already 24 December in Phnom Penh.
  const late = Date.UTC(2026, 11, 23, 18, 30);
  expect(formatTime(late)).toBe("01:30");
  expect(formatTime(atTime(late, 0, 11, 40))).toBe("11:40");
  expect(formatShortDay(atTime(late, 0))).toBe("Thu 24 December");
  expect(formatLongDay(atTime(late, 1))).toBe("Friday 25 December");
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
