import { beforeEach, expect, it } from "vitest";
import { setLocale } from "@/lib/i18n";
import { pickupDays } from "./pickupDays";

beforeEach(() => setLocale("en"));

it.each([
  [["2026-12-29"], "29 December"],
  [["2026-12-29", "2026-12-29"], "29 December"],
  [["2026-12-30", "2026-12-29"], "29 and 30 December"],
  [["2027-01-01", "2026-12-31"], "31 December and 1 January"],
  [["2026-12-30", "2026-12-28", "2026-12-29"], "28, 29 and 30 December"],
])("%j is %s", (dates, text) => expect(pickupDays(dates)).toBe(text));

it("is in Khmer too", () => {
  setLocale("km");
  expect(pickupDays(["2026-12-29", "2026-12-30"])).toBe("29 និង 30 ធ្នូ");
});
