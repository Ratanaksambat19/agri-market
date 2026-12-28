import { expect, it } from "vitest";
import { matches } from "./SearchField";

it("finds names in Khmer and English", () => {
  expect(matches("Morning  Glory", " morning glory")).toBe(true);
  expect(matches("ត្រកួន", "ត្រក")).toBe(true);
  expect(matches("សណ្ដែក\u200bកួរ", "សណ្ដែកកួរ")).toBe(true);
  expect(matches("Pumpkin", "glory")).toBe(false);
  expect(matches("Pumpkin", "")).toBe(true);
});
