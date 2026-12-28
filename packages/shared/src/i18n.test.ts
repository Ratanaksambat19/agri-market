import { fileURLToPath } from "node:url";
import { expect, it } from "vitest";
import { createI18n, setLocale, t as sharedT } from "./i18n";
import { languageProblems } from "./testing";

const { t } = createI18n({
  en: { app: { name: "Shop" }, sale: { left: "{{kg}} left", buyers_one: "{{count}} buyer", buyers_other: "{{count}} buyers" } },
  km: { app: { name: "ហាង" }, sale: { left: "នៅសល់ {{kg}}", buyers_one: "អ្នកទិញ {{count}}", buyers_other: "អ្នកទិញ {{count}}" } },
});

it("has the same keys and the same {{names}} in both languages", () => {
  expect(languageProblems(fileURLToPath(new URL("../locales", import.meta.url)))).toEqual([]);
});

it("switches language at once and fills in values as they are", () => {
  setLocale("en");
  expect(t("sale.left", { kg: "A & B" })).toBe("A & B left");
  setLocale("km");
  expect(t("sale.left", { kg: "5 គីឡូ" })).toBe("នៅសល់ 5 គីឡូ");
});

it("gives an app its own text and the shared words", () => {
  setLocale("en");
  expect(t("common.tryAgain")).toBe("Try again");
  expect(sharedT("pickupResult.WRONG_POINT", { point: "Sen Sok" })).toBe("This order is for Sen Sok");
  expect([1, 34].map((count) => t("sale.buyers", { count }))).toEqual(["1 buyer", "34 buyers"]);
});

it("rejects wrong keys and files when compiling", () => {
  // @ts-expect-error No such key.
  t("sale.right");
  // @ts-expect-error The shared `t` does not know the app's text.
  sharedT("sale.left");
  // Never called: a second createI18n would change the text above.
  const wrong = () => {
    // @ts-expect-error A key is missing in Khmer.
    createI18n({ en: { app: { name: "Shop" }, sale: { left: "" } }, km: { app: { name: "ហាង" }, sale: {} } });
    // @ts-expect-error "status" is the name of a shared file.
    createI18n({ en: { app: { name: "Shop" }, status: {} }, km: { app: { name: "ហាង" }, status: {} } });
  };
  expect(wrong).toBeTypeOf("function");
});

// Every status in Appendix A of the task list. Order parts use the order names.
const statuses = {
  sale: ["draft", "open", "closed", "completed", "packing", "on_the_way", "arrived", "ready_for_pickup"],
  delivery: ["waiting_goods", "packing", "on_the_way", "arrived", "ready_for_pickup", "finished", "skipped"],
  order: ["ordered", "partly_ready", "ready_for_pickup", "paid", "past", "not_collected"],
} as const;

it("has a name for every status", () => {
  for (const kind of ["sale", "delivery", "order"] as const) {
    for (const status of statuses[kind]) {
      const key = `status.${kind}.${status}`;
      expect(sharedT(key as "status.sale.open")).not.toBe(key);
    }
  }
});
