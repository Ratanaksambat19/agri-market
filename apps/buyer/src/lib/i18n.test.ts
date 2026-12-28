import { fileURLToPath } from "node:url";
import { languageProblems } from "@agri/shared/testing";
import { expect, it } from "vitest";
import { setLocale, t } from "./i18n";

it("has the same keys and the same {{names}} in both languages", () => {
  expect(languageProblems(fileURLToPath(new URL("../locales", import.meta.url)))).toEqual([]);
});

it("knows the app's own text and the shared words", () => {
  setLocale("en");
  expect([t("app.name"), t("common.back")]).toEqual(["Community goods", "Back"]);
  setLocale("km");
  expect([t("app.name"), t("common.back")]).toEqual(["ទំនិញសហគមន៍", "ត្រឡប់ក្រោយ"]);
});
