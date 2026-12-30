import type { BuyerMe, BuyerOrder, BuyerOrderPart, BuyerSale, DropoffPoint, OrderStatus } from "@agri/api";
import { isoTime } from "../clock";
import { photoUrl } from "../photos";
import { itemName, type View } from "../request";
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

/** Not for drafts. A buyer never sees those. */
export function buyerSale(view: View, sale: StoredSale): BuyerSale {
  const { state, text } = view;
  const closing = closesAt(sale);
  return {
    number: sale.number,
    name: text(sale.name),
    province: provinceRef(view, sale.provinceId).name,
    sellingDate: sale.sellingDate,
    pickupDate: pickupDate(sale),
    closesAt: isoTime(closing),
    isOpen: sale.status === "open" && state.clock.now() < closing,
    items: sale.items.map(({ id, name, photoKey, pricePerKg, offeredKg, orderedKg }) => ({
      id,
      name: itemName(view, name),
      photoUrl: photoUrl(photoKey),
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

function orderPart(view: View, part: StoredPart): BuyerOrderPart {
  const { state, text } = view;
  const sale = findSale(state, part.saleNumber);
  const payment = state.payments.find(({ id }) => id === part.paymentId);
  return {
    saleNumber: sale.number,
    saleName: text(sale.name),
    pickupDate: pickupDate(sale),
    status: part.status,
    totalKg: partKg(part),
    amount: partAmount(part),
    readyAt: part.readyAt === null ? null : isoTime(part.readyAt),
    paidAt: payment ? isoTime(payment.takenAt) : null,
    paymentMethod: payment?.method ?? null,
    lines: part.lines.map(({ saleItemId, kg, pricePerKg }) => {
      const { name, photoKey } = sale.items.find(({ id }) => id === saleItemId)!;
      return { saleItemId, name: itemName(view, name), photoUrl: photoUrl(photoKey), kg, pricePerKg, amount: kg * pricePerKg };
    }),
  };
}

export function buyerOrder(view: View, order: StoredOrder): BuyerOrder {
  const ready = order.parts.filter((part) => part.status === "ready_for_pickup");
  return {
    number: order.number,
    status: orderStatus(order.parts),
    dropoffPoint: dropoffPoint(view, findPoint(view.state, order.pointId)),
    phone: order.phone,
    placedAt: isoTime(order.placedAt),
    totalKg: sum(order.parts, partKg),
    totalAmount: sum(order.parts, partAmount),
    readyKg: sum(ready, partKg),
    readyAmount: sum(ready, partAmount),
    parts: order.parts.map((part) => orderPart(view, part)),
  };
}
