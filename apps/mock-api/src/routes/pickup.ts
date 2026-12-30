import type { HandoverInput, HandoverResult, PartStatus, ScanInput } from "@agri/api";
import { Hono } from "hono";
import { requires } from "../auth";
import { isoTime } from "../clock";
import { Failure } from "../errors";
import { page, readBody, requireKey, type Env, type View } from "../request";
import {
  addMessage,
  findDelivery,
  findOrder,
  findSale,
  move,
  partAmount,
  partKg,
  requireStatus,
  sum,
  type State,
  type StoredDelivery,
  type StoredOrder,
  type StoredPart,
  type StoredPayment,
} from "../state";
import { handoverView, pickupRows, pickupSummary } from "../views/pickup";
import { pointRef } from "../views/sales";

const readyParts = ({ parts }: StoredOrder) => parts.filter(({ status }) => status === "ready_for_pickup");

const paymentResult = (state: State, { id, orderNumber, method, amount, takenAt }: StoredPayment): HandoverResult => ({
  paymentId: id,
  orderNumber,
  method,
  amount,
  packs: sum(findOrder(state, orderNumber).parts.filter(({ paymentId }) => paymentId === id), partKg),
  paidAt: isoTime(takenAt),
});

/** Why these parts cannot be handed over (SRS 8.5). Only when none of them is ready. */
function refusal(state: State, parts: StoredPart[]): Failure {
  const has = (status: PartStatus) => parts.some((part) => part.status === status);
  // What is still to come counts most, then what nobody collected. "Already paid" is only right when everything is paid.
  if (has("ordered")) return new Failure("NOT_READY");
  if (has("not_collected")) return new Failure("PICKUP_FINISHED");
  const last = state.payments
    .filter(({ id }) => parts.some(({ paymentId }) => paymentId === id))
    .reduce((a, b) => (b.takenAt > a.takenAt ? b : a));
  return new Failure("ALREADY_PAID", { paidAt: isoTime(last.takenAt), paidBy: last.takenBy });
}

/**
 * The payment this key already made. A key is for one payment of the same goods, so with another order or other parts
 * it is a mistake. The old answer would then say "paid" for goods that are not.
 */
function findPayment(state: State, order: StoredOrder, key: string, partIds: string[]): StoredPayment | undefined {
  const payment = state.payments.find((one) => one.key === key);
  if (!payment) return undefined;
  const paid = order.parts.filter(({ paymentId }) => paymentId === payment.id);
  const isSame = paid.length > 0 && paid.length === partIds.length && paid.every(({ id }) => partIds.includes(id));
  if (!isSame) throw new Failure("INVALID_INPUT", { fields: ["Idempotency-Key"] });
  return payment;
}

/** The parts staff want to hand over. At least one of them is ready. */
function findParts(state: State, order: StoredOrder, partIds: string[]): StoredPart[] {
  const parts = order.parts.filter(({ id }) => partIds.includes(id));
  // Also refuses an unknown part, and the same one twice.
  if (parts.length === 0 || parts.length !== partIds.length) throw new Failure("INVALID_INPUT", { fields: ["partIds"] });
  if (!parts.some(({ status }) => status === "ready_for_pickup")) throw refusal(state, parts);
  return parts;
}

/** A22. Also for the demo panel (MOCK-6). One payment, the parts become paid, and one bot message (SRS 8.5). */
export function takePayment(
  state: State,
  order: StoredOrder,
  { method, partIds, by, key }: Omit<HandoverInput, "expectedAmount"> & { by: string; key: string },
): HandoverResult {
  const repeated = findPayment(state, order, key, partIds);
  if (repeated) return paymentResult(state, repeated);

  const parts = findParts(state, order, partIds);
  // Before anything changes, so a part that is not ready leaves the others as they are.
  for (const part of parts) requireStatus(part, "ready_for_pickup");
  const count = state.payments.filter(({ orderNumber }) => orderNumber === order.number).length;
  const payment: StoredPayment = {
    id: `pay_${order.number}_${count + 1}`,
    orderNumber: order.number,
    pointId: order.pointId,
    method,
    amount: sum(parts, partAmount),
    takenAt: state.clock.now(),
    takenBy: by,
    key,
  };
  state.payments.push(payment);
  for (const part of parts) {
    move("part", part, "paid");
    part.paymentId = payment.id;
  }
  addMessage(state, { key: `paid:${payment.id}`, type: "paid", buyerId: order.buyerId, orderNumber: order.number });
  return paymentResult(state, payment);
}

/** Staff take every ready part, so the parts and the amount on their screen must be what is ready now. */
function checkAmount(state: State, order: StoredOrder, partIds: string[], expectedAmount: number): void {
  const parts = findParts(state, order, partIds);
  if (parts.some(({ status }) => status === "ordered")) throw new Failure("NOT_READY");
  const ready = readyParts(order);
  const amount = sum(ready, partAmount);
  const isSame = ready.length === parts.length && ready.every((part) => parts.includes(part));
  if (!isSame || amount !== expectedAmount) throw new Failure("AMOUNT_CHANGED", { amount });
}

/** An order for another point says only which point, and nothing about the order. 409, because the person may work here. */
function checkPoint(view: View, order: StoredOrder, pointId: string): void {
  if (order.pointId !== pointId) throw new Failure("WRONG_POINT", { point: pointRef(view, order.pointId) }, 409);
}

/** What staff see after a scan, or after typing the number. Both have the same results. */
function openHandover(view: View, order: StoredOrder, pointId: string) {
  checkPoint(view, order, pointId);
  if (readyParts(order).length === 0) throw refusal(view.state, order.parts);
  return handoverView(view, order);
}

/** A delivery is made when the sale closes. Before that, the sale has the wrong status, and nothing is missing. */
function findReadyDelivery(state: State, saleNumber: string, pointId: string): StoredDelivery {
  requireStatus(findSale(state, saleNumber), "closed", "completed");
  const delivery = findDelivery(state, saleNumber, pointId);
  requireStatus(delivery, "ready_for_pickup");
  return delivery;
}

export const pickup = new Hono<Env>()
  // A19
  .get("/deliveries/:saleNumber/:pointId/orders", requires("DELIVERY.HANDOVER", { point: true }), (c) => {
    const { saleNumber, pointId } = c.req.param();
    const search = c.req.query("search")?.trim().toLowerCase() ?? "";
    const all = pickupRows(c.var, findReadyDelivery(c.var.state, saleNumber, pointId));
    const some = all.filter(({ orderNumber, buyerName }) => `${orderNumber} ${buyerName}`.toLowerCase().includes(search));
    const { rows, nextCursor } = page(c, some, ({ orderNumber }) => Number(orderNumber));
    return c.json({ orders: rows, nextCursor });
  })
  // A20
  .post("/points/:pointId/scan", requires("DELIVERY.HANDOVER", { point: true }), async (c) => {
    const { token } = await readBody<ScanInput>(c, ["token"]);
    const order = c.var.state.orders.find(({ pickupToken }) => pickupToken === token);
    if (!order) throw new Failure("CODE_NOT_FOUND");
    return c.json(openHandover(c.var, order, c.req.param("pointId")));
  })
  // A21
  .get("/points/:pointId/orders/:orderNumber/handover", requires("DELIVERY.HANDOVER", { point: true }), (c) => {
    const { pointId, orderNumber } = c.req.param();
    return c.json(openHandover(c.var, findOrder(c.var.state, orderNumber), pointId));
  })
  // A22
  .post("/points/:pointId/orders/:orderNumber/handover", requires("DELIVERY.HANDOVER", { point: true }), async (c) => {
    const { pointId, orderNumber } = c.req.param();
    const { state, staff } = c.var;
    const key = requireKey(c);
    const { method, partIds, expectedAmount } = await readBody<HandoverInput>(c, ["method", "partIds", "expectedAmount"]);
    const fields = [
      method !== "CASH" && method !== "KHQR" && "method",
      !Array.isArray(partIds) && "partIds",
      !Number.isInteger(expectedAmount) && "expectedAmount",
    ].filter(Boolean);
    if (fields.length > 0) throw new Failure("INVALID_INPUT", { fields });
    const order = findOrder(state, orderNumber);
    checkPoint(c.var, order, pointId);
    // The same key gives the same answer, so the amount is only checked for a new payment.
    if (!findPayment(state, order, key, partIds)) checkAmount(state, order, partIds, expectedAmount);
    return c.json(takePayment(state, order, { method, partIds, by: staff.name, key }));
  })
  // A23
  .get("/deliveries/:saleNumber/:pointId/summary", requires("DELIVERY.HANDOVER", { point: true }), (c) => {
    const { saleNumber, pointId } = c.req.param();
    return c.json(pickupSummary(c.var, findReadyDelivery(c.var.state, saleNumber, pointId)));
  });
