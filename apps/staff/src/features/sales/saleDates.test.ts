import { expect, it } from "vitest";
import { setLocale } from "@/lib/i18n";
import { saleDates } from "./saleDates";

it("names the month once, or twice when the pickup day is in the next one", () => {
  setLocale("en");
  expect(saleDates({ sellingDate: "2026-12-08", pickupDate: "2026-12-09" })).toEqual({ start: "8", end: "9 December" });
  expect(saleDates({ sellingDate: "2026-12-31", pickupDate: "2027-01-01" })).toEqual({ start: "31 December", end: "1 January" });
});
