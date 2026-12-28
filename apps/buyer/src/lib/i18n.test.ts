import { expect, it } from "vitest";
import en from "@/locales/en.json";
import km from "@/locales/km.json";
import { setLocale, t } from "./i18n";

type Tree = { [key: string]: string | string[] | Tree };

/** Every key with the {{names}} and bold marks in its text. */
function shape(tree: Tree, path = ""): string[] {
  return Object.entries(tree).flatMap(([key, value]) => {
    if (Array.isArray(value)) return [`${path}${key}: ${value.length} entries`];
    if (typeof value === "object") return shape(value, `${path}${key}.`);
    if (!value.trim()) return [`${path}${key}: empty`];
    return [`${path}${key}: ${(value.match(/\{\{\w+\}\}|\*\*/g) ?? []).sort().join(" ")}`];
  });
}

it("has the same keys and the same {{names}} in both languages", () => {
  expect(shape(km).sort()).toEqual(shape(en).sort());
});

it("switches language at once and fills in values as they are", () => {
  setLocale("en");
  expect(t("sale.left", { kg: "A & B" })).toBe("A & B left");
  setLocale("km");
  expect(t("sale.left", { kg: "5 គីឡូ" })).toBe("នៅសល់ 5 គីឡូ");
});
