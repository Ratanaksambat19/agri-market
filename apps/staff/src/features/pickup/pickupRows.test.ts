import { expect, it } from "vitest";
import type { PickupRow } from "@agri/api";
import { inOrder } from "./pickupRows";

const row = (orderNumber: string, paidAt: string | null = null): PickupRow => ({
  orderNumber, buyerName: "Dara", packs: 1, amount: 3000, status: paidAt ? "paid" : "ready_for_pickup",
  method: paidAt ? "CASH" : null, paidAt, messageFailed: false, phone: null,
});

it("puts orders still to collect first, then the paid ones, newest first", () => {
  const rows = [
    row("0112", "2026-12-29T06:05:00Z"),
    row("0113"),
    row("0114", "2026-12-29T06:40:00Z"),
    row("0115"),
    // The same moment, written in another time zone.
    row("0116", "2026-12-29T13:20:00+07:00"),
  ];
  expect(inOrder(rows).map(({ orderNumber }) => orderNumber)).toEqual(["0113", "0115", "0114", "0116", "0112"]);
});
