import { expect, it } from "vitest";
import { parseNumber } from "./NumberField";

it("reads numbers the way people type and paste them", () => {
  expect(["3 000៛", "3,000", "៣០០០", "0", "", "kg"].map(parseNumber)).toEqual([3000, 3000, 3000, 0, null, null]);
});
