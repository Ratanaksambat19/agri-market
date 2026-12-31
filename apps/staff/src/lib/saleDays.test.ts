import { expect, it } from "vitest";
import { setLocale } from "./i18n";
import { saleDays } from "./saleDays";

it("gives both days in full", () => {
  setLocale("en");
  expect(saleDays({ sellingDate: "2026-12-31", pickupDate: "2027-01-01" })).toBe("31/12/2026 to 01/01/2027");
});
