import type { BuyerMe, BuyerOrder, BuyerOrderPart, BuyerSale, DropoffPoint, OrderStatus } from "@agri/api";
import { isoTime } from "../clock";
import type { View } from "../request";
import {
  findPoint,
  findSale,
  partAmount,
  partKg,
  sum,
  type StoredBuyer,
  type StoredOrder,
  type StoredPart,
  type StoredPoint,
  type StoredSale,
} from "../state";
import { closesAt, pickupDate, provinceRef } from "./sales";

export const buyerMe = ({ name, username, phone, defaultPointId, locale, canMessage }: StoredBuyer): BuyerMe => ({
  name,
  username,
  photoUrl: null,
  phone,
  defaultPointId,
  locale,
  canMessage,
});

export const dropoffPoint = ({ text }: View, { id, name, address, hours, mapUrl }: StoredPoint): DropoffPoint => ({
  id,
  name: text(name),
  address: text(address),
  hours: text(hours),
  mapUrl,
});

/** Not for drafts. A buyer never sees those, and they can miss a province or a date. */
export function buyerSale(view: View, sale: StoredSale): BuyerSale {
  const { state, text } = view;
  const closing = closesAt(sale)!;
  return {
    number: sale.number,
    name: text(sale.name),
    province: provinceRef(view, sale.provinceId)!.name,
    closesAt: isoTime(closing),
    pickupDate: pickupDate(sale)!,
    isOpen: sale.status === "open" && state.clock.now() < closing,
    items: sale.items.map(({ id, name, photoUrl, pricePerKg, offeredKg, orderedKg }) => ({
      id,
      name: text(name),
      photoUrl,
      pricePerKg,
      offeredKg,
      leftKg: offeredKg - orderedKg,
    })),
  };
}

/** An order has no status of its own (SRS 7.3). */
function orderStatus(parts: StoredPart[]): OrderStatus {
  const has = (status: StoredPart["status"]) => parts.some((part) => part.status === status);
  if (has("ready_for_pickup")) return has("ordered") ? "partly_ready" : "ready_for_pickup";
  if (has("ordered")) return "ordered";
  return has("not_collected") ? "past" : "paid";
}

function orderPart({ state, text }: View, part: StoredPart): BuyerOrderPart {
  const sale = findSale(state, part.saleNumber);
  const payment = state.payments.find(({ id }) => id === part.paymentId);
  return {
    saleNumber: sale.number,
    saleName: text(sale.name),
    pickupDate: pickupDate(sale)!,
    status: part.status,
    amount: partAmount(part),
    kg: partKg(part),
    readyAt: part.readyAt === null ? null : isoTime(part.readyAt),
    paidAt: payment ? isoTime(payment.takenAt) : null,
    method: payment?.method ?? null,
    lines: part.lines.map(({ saleItemId, kg, pricePerKg }) => {
      const { name, photoUrl } = sale.items.find(({ id }) => id === saleItemId)!;
      return { name: text(name), photoUrl, kg, amount: kg * pricePerKg };
    }),
  };
}

export function buyerOrder(view: View, order: StoredOrder): BuyerOrder {
  const ready = order.parts.filter((part) => part.status === "ready_for_pickup");
  return {
    number: order.number,
    status: orderStatus(order.parts),
    dropoffPoint: dropoffPoint(view, findPoint(view.state, order.pointId)),
    placedAt: isoTime(order.placedAt),
    totalKg: sum(order.parts, partKg),
    totalAmount: sum(order.parts, partAmount),
    readyKg: sum(ready, partKg),
    readyAmount: sum(ready, partAmount),
    parts: order.parts.map((part) => orderPart(view, part)),
  };
}
