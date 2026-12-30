import type { Delivery, DeliveryDetail } from "@agri/api";
import { isoTime } from "../clock";
import { itemName, type View } from "../request";
import { findSale, partsOfSale, sum, type State, type StoredDelivery } from "../state";
import { pickupDate, pointRef } from "./sales";

const time = (at: number | null) => (at === null ? null : isoTime(at));

/** Different people. Someone who ordered twice gets one message. */
export const countBuyers = (state: State, saleNumber: string, pointId?: string) =>
  new Set(partsOfSale(state, saleNumber, pointId).map(({ order }) => order.buyerId)).size;

export function deliveryView(view: View, delivery: StoredDelivery): Delivery {
  const { state } = view;
  const { saleNumber, pointId, status, expectedPacks, receivedPacks, arrivedAt, arrivedBy, finishedAt, finishedBy } = delivery;
  const parts = partsOfSale(state, saleNumber, pointId);
  return {
    point: pointRef(view, pointId),
    status,
    expectedPacks,
    receivedPacks,
    arrivedAt: time(arrivedAt),
    arrivedBy,
    finishedAt: time(finishedAt),
    finishedBy,
    orders: parts.length,
    ordersCollected: parts.filter(({ part }) => part.status === "paid").length,
    buyers: countBuyers(state, saleNumber, pointId),
  };
}

export function deliveryDetail(view: View, delivery: StoredDelivery): DeliveryDetail {
  const { state, text } = view;
  const { saleNumber, pointId } = delivery;
  const sale = findSale(state, saleNumber);
  const lines = partsOfSale(state, saleNumber, pointId).flatMap(({ part }) => part.lines);
  const items = sale.items.map(({ id, name }) => ({
    name: itemName(view, name),
    packs: sum(lines.filter((line) => line.saleItemId === id), (line) => line.kg),
  }));
  return {
    ...deliveryView(view, delivery),
    saleNumber,
    saleName: text(sale.name),
    pickupDate: pickupDate(sale),
    items: items.filter(({ packs }) => packs > 0),
  };
}
