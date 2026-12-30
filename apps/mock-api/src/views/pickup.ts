import type { Handover, HandoverPart, PickupRow, PickupSummary } from "@agri/api";
import { isoTime } from "../clock";
import { itemName, type View } from "../request";
import {
  findBuyer,
  findSale,
  partAmount,
  partKg,
  partsOfSale,
  sum,
  type State,
  type StoredDelivery,
  type StoredOrder,
  type StoredPart,
} from "../state";

const paymentOf = (state: State, part: StoredPart) => state.payments.find(({ id }) => id === part.paymentId);

/** Orders still to collect first, by number. Then the others, newest payment first. */
export function pickupRows({ state }: View, { saleNumber, pointId }: StoredDelivery): PickupRow[] {
  const failed = new Set(state.messages.filter((message) => message.failed).map(({ key }) => key));
  return partsOfSale(state, saleNumber, pointId)
    .map(({ order, part }) => ({ order, part, payment: paymentOf(state, part) }))
    .sort((a, b) => {
      const waiting = Number(b.part.status === "ready_for_pickup") - Number(a.part.status === "ready_for_pickup");
      const newest = (b.payment?.takenAt ?? 0) - (a.payment?.takenAt ?? 0);
      return waiting || newest || a.order.number.localeCompare(b.order.number);
    })
    .map(({ order, part, payment }) => {
      const messageFailed = failed.has(`ready:${part.id}`);
      return {
        orderNumber: order.number,
        buyerName: findBuyer(state, order.buyerId).name,
        packs: partKg(part),
        amount: partAmount(part),
        status: part.status,
        method: payment?.method ?? null,
        paidAt: payment ? isoTime(payment.takenAt) : null,
        messageFailed,
        phone: messageFailed ? order.phone : null,
      };
    });
}

function handoverPart(view: View, part: StoredPart): HandoverPart {
  const { state, text } = view;
  const sale = findSale(state, part.saleNumber);
  return {
    id: part.id,
    saleNumber: sale.number,
    saleName: text(sale.name),
    status: part.status,
    amount: partAmount(part),
    lines: part.lines.map(({ saleItemId, kg }) => {
      const { name } = sale.items.find(({ id }) => id === saleItemId)!;
      return { name: itemName(view, name), kg };
    }),
  };
}

/** The amount and packs count only the parts that are ready. */
export function handoverView(view: View, order: StoredOrder): Handover {
  const ready = order.parts.filter((part) => part.status === "ready_for_pickup");
  const later = order.parts.filter((part) => part.status === "ordered");
  return {
    orderNumber: order.number,
    buyerName: findBuyer(view.state, order.buyerId).name,
    amount: sum(ready, partAmount),
    packs: sum(ready, partKg),
    parts: ready.map((part) => handoverPart(view, part)),
    laterParts: later.map((part) => handoverPart(view, part)),
  };
}

/** Adds up the paid parts, not the payments, because one payment can cover two sales (SRS 8.6). */
export function pickupSummary({ state }: View, { saleNumber, pointId }: StoredDelivery): PickupSummary {
  const parts = partsOfSale(state, saleNumber, pointId);
  const paid = parts.filter(({ part }) => part.status === "paid").map(({ part }) => part);
  const cash = sum(paid.filter((part) => paymentOf(state, part)?.method === "CASH"), partAmount);
  const khqr = sum(paid.filter((part) => paymentOf(state, part)?.method === "KHQR"), partAmount);
  return {
    ordersCollected: paid.length,
    money: { cash, khqr, total: cash + khqr },
    ordersLeft: parts
      .filter(({ part }) => part.status === "ready_for_pickup")
      .map(({ order, part }) => ({
        orderNumber: order.number,
        buyerName: findBuyer(state, order.buyerId).name,
        phone: order.phone,
        packs: partKg(part),
        amount: partAmount(part),
      })),
  };
}
