import { afterEach, expect, it } from "vitest";
import type { BuyerSale } from "@agri/api";
import { findLowered, keepLowered, withLowered } from "./left";
import { clear, setKg, useBasket } from "./store";

const sale = (number: string, isOpen: boolean, left: Record<string, number>) =>
  ({ number, isOpen, items: Object.entries(left).map(([id, leftKg]) => ({ id, leftKg })) }) as BuyerSale;

afterEach(clear);

it("lowers only goods of open sales, and only when fewer are left", () => {
  const basket = { A: { a1: 3, a2: 2, a3: 1 }, B: { b1: 5 } };
  const lowered = findLowered(basket, [sale("A", true, { a1: 1, a2: 2, a3: 0, a4: 0 }), sale("B", false, { b1: 0 })]);
  expect(lowered.map(({ saleItemId, wantedKg, leftKg }) => [saleItemId, wantedKg, leftKg])).toEqual([["a1", 3, 1], ["a3", 1, 0]]);
  expect(withLowered(basket, lowered)).toEqual({ A: { a1: 1, a2: 2, a3: 0 }, B: { b1: 5 } });
});

it("never puts goods back that are gone, or adds to what the buyer lowered", () => {
  setKg("A", "a1", 1);
  keepLowered([
    { reason: "NOT_ENOUGH_LEFT", saleNumber: "A", saleItemId: "a1", wantedKg: 5, leftKg: 2 },
    { reason: "NOT_ENOUGH_LEFT", saleNumber: "A", saleItemId: "a2", wantedKg: 5, leftKg: 2 },
  ]);
  expect(useBasket.getState()).toEqual({ A: { a1: 1 } });
  keepLowered([{ reason: "NOT_ENOUGH_LEFT", saleNumber: "A", saleItemId: "a1", wantedKg: 1, leftKg: 0 }]);
  expect(useBasket.getState()).toEqual({});
});
