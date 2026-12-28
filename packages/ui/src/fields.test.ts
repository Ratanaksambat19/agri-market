import { expect, it } from "vitest";
import { parseNumber } from "./NumberField";
import { matches } from "./SearchField";

it("reads numbers the way people type and paste them", () => {
  expect(["3 000៛", "3,000", "៣០០០", "0", "", "kg"].map(parseNumber)).toEqual([3000, 3000, 3000, 0, null, null]);
});

it("finds names in Khmer and English", () => {
  expect(matches("Morning  Glory", " morning glory")).toBe(true);
  expect(matches("ត្រកួន", "ត្រក")).toBe(true);
  expect(matches("សណ្ដែក\u200bកួរ", "សណ្ដែកកួរ")).toBe(true);
  expect(matches("Pumpkin", "glory")).toBe(false);
  expect(matches("Pumpkin", "")).toBe(true);
});
