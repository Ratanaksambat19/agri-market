import type { HandoverInput, HandoverResult } from "@agri/api";
import { Hono } from "hono";
import { requires } from "../auth";
import { isoTime } from "../clock";
import { Failure } from "../errors";
import { readBody, requireKey, type Env } from "../request";
import { findDelivery, findOrder, partAmount, requireStatus, sum, type State, type StoredOrder } from "../state";
import { handoverView, pickupRows, pickupSummary } from "../views/pickup";

// MOCK-5: save the payment here, and give every result in the scan table of SRS 8.5.
// Until then the answers are right, but the orders stay the same, and an order for another point is just not found.

/** A22. Also for the demo panel (MOCK-6). MOCK-5: make the payment and the bot message (SRS 8.5). */
export function takePayment(
  state: State,
  order: StoredOrder,
  { method, partIds, by, key }: Omit<HandoverInput, "expectedAmount"> & { by: string; key: string },
): HandoverResult {
  void [by, key];
  const parts = partIds.map((id) => order.parts.find((part) => part.id === id));
  const known = parts.filter((part) => part !== undefined);
  if (known.length === 0 || known.length < parts.length) throw new Failure("INVALID_INPUT", { fields: ["partIds"] });
  return { orderNumber: order.number, amount: sum(known, partAmount), method, paidAt: isoTime(state.clock.now()) };
}

function findOrderAt(state: State, pointId: string, number: string): StoredOrder {
  const order = findOrder(state, number);
  if (order.pointId !== pointId) throw new Failure("NOT_FOUND");
  return order;
}

export const pickup = new Hono<Env>()
  // A19
  .get("/deliveries/:saleNumber/:pointId/orders", requires("DELIVERY.HANDOVER", { point: true }), (c) => {
    const { saleNumber, pointId } = c.req.param();
    const delivery = findDelivery(c.var.state, saleNumber, pointId);
    requireStatus(delivery, "ready_for_pickup");
    return c.json(pickupRows(c.var, delivery));
  })
  // A20
  .post("/points/:pointId/scan", requires("DELIVERY.HANDOVER", { point: true }), async (c) => {
    const { token } = await readBody<{ token: string }>(c, ["token"]);
    const order = c.var.state.orders.find(
      ({ pickupToken, pointId }) => pickupToken === token && pointId === c.req.param("pointId"),
    );
    if (!order) throw new Failure("CODE_NOT_FOUND");
    return c.json(handoverView(c.var, order));
  })
  // A21
  .get("/points/:pointId/orders/:orderNumber/handover", requires("DELIVERY.HANDOVER", { point: true }), (c) => {
    const { pointId, orderNumber } = c.req.param();
    return c.json(handoverView(c.var, findOrderAt(c.var.state, pointId, orderNumber)));
  })
  // A22
  .post("/points/:pointId/orders/:orderNumber/handover", requires("DELIVERY.HANDOVER", { point: true }), async (c) => {
    const { pointId, orderNumber } = c.req.param();
    const { state, staff } = c.var;
    const key = requireKey(c);
    const { method, partIds } = await readBody<HandoverInput>(c, ["method", "partIds", "expectedAmount"]);
    if (method !== "CASH" && method !== "KHQR") throw new Failure("INVALID_INPUT", { fields: ["method"] });
    if (!Array.isArray(partIds)) throw new Failure("INVALID_INPUT", { fields: ["partIds"] });
    const order = findOrderAt(state, pointId, orderNumber);
    return c.json(takePayment(state, order, { method, partIds, by: staff.name, key }));
  })
  // A23
  .get("/deliveries/:saleNumber/:pointId/summary", requires("DELIVERY.HANDOVER", { point: true }), (c) => {
    const { saleNumber, pointId } = c.req.param();
    const delivery = findDelivery(c.var.state, saleNumber, pointId);
    requireStatus(delivery, "ready_for_pickup");
    return c.json(pickupSummary(c.var, delivery));
  });
