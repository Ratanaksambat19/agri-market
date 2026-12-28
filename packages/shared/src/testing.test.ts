import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, it } from "vitest";
import { languageProblems } from "./testing";

let folder: string;
const write = (file: string, words: object) => writeFileSync(join(folder, file), JSON.stringify(words));

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), "locales-"));
  mkdirSync(join(folder, "km"));
  mkdirSync(join(folder, "en"));
  write("km/basket.json", { total: "សរុប", item: { left: "នៅសល់ {{kg}}" }, days: ["ចន្ទ"] });
  write("en/basket.json", { total: "Total", item: { left: "{{kg}} left" }, days: ["Mon"] });
});
afterEach(() => rmSync(folder, { recursive: true }));

it("finds nothing when both languages have the same keys", () => {
  expect(languageProblems(folder)).toEqual([]);
});

it("names the file and the key that is missing", () => {
  write("en/basket.json", { total: "Total", item: {}, days: ["Mon"], add: "Add" });
  expect(languageProblems(folder)).toEqual([
    'km/basket.json: "add" is missing',
    'en/basket.json: "item.left" is missing',
  ]);
});

it("names a missing file", () => {
  write("km/scan.json", {});
  expect(languageProblems(folder)).toEqual(["en/scan.json: the file is missing"]);
});

it("finds other {{names}}, lists of another length and empty text", () => {
  write("en/basket.json", { total: " ", item: { left: "{{weight}} left" }, days: ["Mon", "Tue"] });
  expect(languageProblems(folder)).toEqual([
    'basket.json: "item.left" has "{{kg}}" in km, but "{{weight}}" in en',
    'basket.json: "days" has "1 entries" in km, but "2 entries" in en',
    'en/basket.json: "total" is empty',
  ]);
});
