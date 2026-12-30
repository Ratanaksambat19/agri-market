// @vitest-environment happy-dom
import type { DeliveryStatus, OrderStatus, PartStatus, SaleStatus, ShownStatus } from "@agri/api";
import { setLocale } from "@agri/shared";
import { afterEach, expect, expectTypeOf, it } from "vitest";
import { show, text, withPage } from "../test/render";
import { StatusChip, statusTones, type StatusTones } from "./StatusChip";

withPage();
afterEach(() => setLocale("km"));

const all = Object.entries(statusTones).flatMap(([kind, tones]) =>
  Object.keys(tones).map((status) => [kind as keyof StatusTones, status] as const),
);

it.each([
  ["delivery", "waiting_goods", "Waiting for goods"],
  ["sale", "closed", "Closed"],
  ["order", "partly_ready", "Partly ready"],
] as const)("%s %s reads %s", (kind, status, words) => {
  setLocale("en");
  show(<StatusChip kind={kind} status={status} />);
  expect(text()).toBe(words);
});

it("has a text for every status, in both languages", () => {
  for (const locale of ["km", "en"] as const) {
    setLocale(locale);
    for (const [kind, status] of all) {
      show(<StatusChip key={`${kind} ${status}`} kind={kind} status={status} />);
      expect(text(), `${kind} ${status}`).toMatch(locale === "km" ? /^[\u1780-\u17ff\u200b ]+$/ : /^[A-Z][a-z ]+$/);
    }
  }
});

it("shows a status that this app does not know yet", () => {
  // The second is a name that every object has.
  for (const status of ["on_hold", "constructor"]) {
    show(<StatusChip kind="sale" status={status} />);
    expect(text()).toBe(status);
  }
});

// Checked by "pnpm typecheck".
it("needs a colour for every status of the API", () => {
  expectTypeOf<keyof StatusTones["sale"]>().toEqualTypeOf<SaleStatus | ShownStatus>();
  expectTypeOf<keyof StatusTones["delivery"]>().toEqualTypeOf<DeliveryStatus>();
  expectTypeOf<keyof StatusTones["order"]>().toEqualTypeOf<OrderStatus | PartStatus>();

  const { packing, ...others } = statusTones.delivery;
  expect(packing).toBeDefined();
  // @ts-expect-error A status without a colour.
  others satisfies StatusTones["delivery"];
});
