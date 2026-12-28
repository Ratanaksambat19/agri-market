import type { DeliveryDetail, DeliverySummary } from "@agri/api";
import { isoTime } from "../clock";
import type { View } from "../request";
import { findSale, partsOfSale, sum, type StoredDelivery } from "../state";
import { pickupDate, pointRef, provinceRef } from "./sales";

export function deliverySummary(view: View, delivery: StoredDelivery): DeliverySummary {
  const { state, text } = view;
  const { saleNumber, pointId, status, expectedPacks, receivedPacks } = delivery;
  const sale = findSale(state, saleNumber);
  const parts = partsOfSale(state, saleNumber, pointId);
  return {
    saleNumber,
    saleName: text(sale.name),
    // A sale cannot open without a province and a selling day, so a delivery always has both.
    province: provinceRef(view, sale.provinceId)!,
    pickupDate: pickupDate(sale)!,
    point: pointRef(view, pointId),
    status,
    expectedPacks,
    receivedPacks,
    orders: parts.length,
    ordersPaid: parts.filter(({ part }) => part.status === "paid").length,
  };
}

export function deliveryDetail(view: View, delivery: StoredDelivery): DeliveryDetail {
  const { state, text } = view;
  const { saleNumber, pointId, arrivedAt, arrivedBy } = delivery;
  const lines = partsOfSale(state, saleNumber, pointId).flatMap(({ part }) => part.lines);
  const items = findSale(state, saleNumber).items.map(({ id, name, photoUrl }) => ({
    name: text(name),
    photoUrl,
    packs: sum(lines.filter((line) => line.saleItemId === id), (line) => line.kg),
  }));
  return {
    ...deliverySummary(view, delivery),
    items: items.filter(({ packs }) => packs > 0),
    arrivedAt: arrivedAt === null ? null : isoTime(arrivedAt),
    arrivedBy,
  };
}
