import { beforeEach, expect, it } from "vitest";
import { setLocale } from "@/lib/i18n";
import { pickupDays } from "./pickupDays";

beforeEach(() => setLocale("en"));

it.each([
  [["2026-12-29"], "29/12/2026"],
  [["2026-12-29", "2026-12-29"], "29/12/2026"],
  [["2026-12-30", "2026-12-29"], "29/12/2026 and 30/12/2026"],
  [["2027-01-01", "2026-12-31"], "31/12/2026 and 01/01/2027"],
  [["2026-12-30", "2026-12-28", "2026-12-29"], "28/12/2026, 29/12/2026 and 30/12/2026"],
])("%j is %s", (dates, text) => expect(pickupDays(dates)).toBe(text));

it("is in Khmer too", () => {
  setLocale("km");
  expect(pickupDays(["2026-12-29", "2026-12-30"])).toBe("29/12/2026 និង 30/12/2026");
});
