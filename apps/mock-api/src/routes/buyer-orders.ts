import type { PickupCode, PlaceOrderInput } from "@agri/api";
import { Hono } from "hono";
import { Failure } from "../errors";
import { readBody, requireKey, type Env } from "../request";
import { findOrder, findPoint, findSale, partAmount, sum, type State, type StoredBuyer, type StoredOrder } from "../state";
import { buyerOrder } from "../views/buyer";

// MOCK-3: save the order here, take the goods from the sales, and check them first (SRS 8.2).
// Until then the answer is right, but the order is not in the list afterwards.

/** The order this basket would make. */
function toOrder(state: State, buyer: StoredBuyer, { dropoffPointId, phone, sales }: PlaceOrderInput, key: string): StoredOrder {
  const number = String(state.next.order).padStart(4, "0");
  return {
    number,
    buyerId: buyer.id,
    pointId: findPoint(state, dropoffPointId).id,
    phone,
    placedAt: state.clock.now(),
    pickupToken: `mock-pickup-${number}`,
    key,
    parts: sales.map(({ saleNumber, items }) => ({
      id: `op_${number}_${saleNumber.slice(3)}`,
      saleNumber,
      status: "ordered",
      lines: items.map(({ saleItemId, kg }) => {
        const item = findSale(state, saleNumber).items.find(({ id }) => id === saleItemId);
        if (!item || !Number.isInteger(kg) || kg < 1) throw new Failure("INVALID_INPUT", { fields: ["sales"] });
        // A price sent by the browser is ignored.
        return { saleItemId, kg, pricePerKg: item.pricePerKg };
      }),
      readyAt: null,
      paymentId: null,
    })),
  };
}

/** Another buyer's order is not found, so nobody can learn that it exists. */
function findOwnOrder(state: State, buyer: StoredBuyer, number: string): StoredOrder {
  const order = findOrder(state, number);
  if (order.buyerId !== buyer.id) throw new Failure("NOT_FOUND");
  return order;
}

export const buyerOrders = new Hono<Env>()
  // B06
  .post("/orders", async (c) => {
    const key = requireKey(c);
    const input = await readBody<PlaceOrderInput>(c, ["dropoffPointId", "phone", "sales"]);
    if (!Array.isArray(input.sales) || input.sales.length === 0 || input.sales.some(({ items }) => !Array.isArray(items) || items.length === 0)) {
      throw new Failure("INVALID_INPUT", { fields: ["sales"] });
    }
    return c.json(buyerOrder(c.var, toOrder(c.var.state, c.var.buyer, input, key)), 201);
  })
  // B07. Newest first.
  .get("/orders", (c) => {
    const { state, buyer } = c.var;
    const own = state.orders.filter(({ buyerId }) => buyerId === buyer.id).sort((a, b) => b.placedAt - a.placedAt);
    return c.json(own.map((order) => buyerOrder(c.var, order)));
  })
  // B08
  .get("/orders/:number", (c) =>
    c.json(buyerOrder(c.var, findOwnOrder(c.var.state, c.var.buyer, c.req.param("number")))),
  )
  // B09
  .get("/orders/:number/pickup-code", (c) => {
    const order = findOwnOrder(c.var.state, c.var.buyer, c.req.param("number"));
    const ready = order.parts.filter(({ status }) => status === "ready_for_pickup");
    if (ready.length === 0) throw new Failure("NOT_READY");
    const code: PickupCode = { token: order.pickupToken, orderNumber: order.number, readyAmount: sum(ready, partAmount) };
    return c.json(code);
  });
