import { expect, it } from "vitest";
import { compactPhone, isPhone, showPhone } from "./phone";

it.each([
  ["+85512345678", "012 345 678"],
  ["012345678", "012 345 678"],
  ["+855961234567", "096 123 4567"],
  ["+66812345678", "+66812345678"],
  ["", ""],
])("shows %s as %s", (saved, shown) => expect(showPhone(saved)).toBe(shown));

it("accepts 8 to 15 digits, however they are written", () => {
  expect(["012 345 678", "+855 (12) 345-678", "12345678"].map(isPhone)).toEqual([true, true, true]);
  expect(["", "12", "1234567", "1234567890123456", "012 345 67a", "012+345678"].map(isPhone)).toEqual(Array(6).fill(false));
  expect(compactPhone("+855 (12) 345-678")).toBe("+85512345678");
});
