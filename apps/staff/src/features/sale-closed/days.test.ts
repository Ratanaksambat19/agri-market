import { expect, it } from "vitest";
import { setLocale } from "@/lib/i18n";
import { saleDays } from "./days";

it("names the month once, or both months when the sale goes over the end of one", () => {
  const inside = { sellingDate: "2026-12-08", pickupDate: "2026-12-09" };
  const over = { sellingDate: "2026-12-31", pickupDate: "2027-01-01" };
  setLocale("en");
  expect([inside, over].map(saleDays)).toEqual(["8 to 9 December", "31 December to 1 January"]);
});
