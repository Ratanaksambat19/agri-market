import type { BasketChange, PickupCode, PlaceOrderInput } from "@agri/api";
import { Hono } from "hono";
import { Failure } from "../errors";
import { page, readBody, requireKey, type Env } from "../request";
import { findOrder, findSale, partAmount, sum, type State, type StoredBuyer, type StoredOrder } from "../state";
import { buyerOrder } from "../views/buyer";
import { closesAt } from "../views/sales";

type Basket = PlaceOrderInput["sales"];

/** The same rule as the profile, and as isValidPhone in @agri/shared. */
const PHONE = /^\+?\d{8,15}$/;
const MINUTE = 60_000;
/** For each buyer (SRS 9.1). */
const ORDERS_A_MINUTE = 10;

/** When each buyer pressed Order in the last minute. A reset makes new buyers, so it starts again too. */
const presses = new WeakMap<StoredBuyer, number[]>();

function limitOrders(state: State, buyer: StoredBuyer): void {
  const now = state.clock.now();
  const recent = (presses.get(buyer) ?? []).filter((at) => at > now - MINUTE);
  if (recent.length >= ORDERS_A_MINUTE) throw new Failure("TOO_MANY_REQUESTS");
  presses.set(buyer, [...recent, now]);
}

const hasRepeats = (ids: unknown[]) => new Set(ids).size < ids.length;

/** Only the shape. A draft counts as unknown, so nobody can learn that it exists. */
function isBasket(state: State, sales: unknown): sales is Basket {
  if (!Array.isArray(sales) || sales.length === 0 || hasRepeats(sales.map((group) => group?.saleNumber))) return false;
  return sales.every((group) => {
    const sale = state.sales.find(({ number, status }) => number === group?.saleNumber && status !== "draft");
    const items: unknown = group?.items;
    if (!sale || !Array.isArray(items) || items.length === 0 || hasRepeats(items.map((item) => item?.saleItemId))) return false;
    return items.every((item) => Number.isInteger(item?.kg) && item.kg > 0 && sale.items.some(({ id }) => id === item.saleItemId));
  });
}

/** Names every wrong field at once, so the basket can show them all. */
function checkInput(state: State, { dropoffPointId, phone, sales }: Partial<PlaceOrderInput>): PlaceOrderInput {
  const point = state.points.find(({ id }) => id === dropoffPointId);
  // Saved without spaces, so staff always call a number that works.
  const compact = typeof phone === "string" ? phone.replace(/\s/g, "") : "";
  const phoneIsRight = PHONE.test(compact);
  const basketIsRight = isBasket(state, sales);
  if (point && phoneIsRight && basketIsRight) return { dropoffPointId: point.id, phone: compact, sales };
  const fields = [!point && "dropoffPointId", !phoneIsRight && "phone", !basketIsRight && "sales"].filter(Boolean);
  throw new Failure("INVALID_INPUT", { fields });
}

const findSaleItem = (state: State, saleNumber: string, saleItemId: string) =>
  findSale(state, saleNumber).items.find(({ id }) => id === saleItemId)!;

/** Everything that stops this order, so the buyer sees all of it at once. A closed sale is one change, whatever is in it. */
function findChanges(state: State, sales: Basket): BasketChange[] {
  return sales.flatMap(({ saleNumber, items }): BasketChange[] => {
    const sale = findSale(state, saleNumber);
    // Also checks the time itself, in case closing the sale is late.
    if (sale.status !== "open" || state.clock.now() >= closesAt(sale)) return [{ reason: "SALE_CLOSED", saleNumber }];
    return items.flatMap(({ saleItemId, kg }): BasketChange[] => {
      const { offeredKg, orderedKg } = findSaleItem(state, saleNumber, saleItemId);
      const leftKg = offeredKg - orderedKg;
      return kg > leftKg ? [{ reason: "NOT_ENOUGH_LEFT", saleNumber, saleItemId, wantedKg: kg, leftKg }] : [];
    });
  });
}

/** All or nothing (SRS 8.2). There is no await in here, so no other order can come between the check and taking the goods. */
function placeOrder(state: State, buyer: StoredBuyer, { dropoffPointId, phone, sales }: PlaceOrderInput, key: string): StoredOrder {
  const changes = findChanges(state, sales);
  if (changes.length > 0) throw new Failure("BASKET_CHANGED", { changes });

  const number = String(state.next.order++).padStart(4, "0");
  const order: StoredOrder = {
    number,
    buyerId: buyer.id,
    pointId: dropoffPointId,
    phone,
    placedAt: state.clock.now(),
    // The real one is random. This one is easy to use in a test, like the ones in the sample data.
    pickupToken: `mock-pickup-${number}`,
    key,
    parts: sales.map(({ saleNumber, items }) => ({
      id: `op_${number}_${saleNumber.slice(3)}`,
      saleNumber,
      status: "ordered",
      lines: items.map(({ saleItemId, kg }) => {
        const item = findSaleItem(state, saleNumber, saleItemId);
        item.orderedKg += kg;
        // A price sent by the browser is ignored.
        return { saleItemId, kg, pricePerKg: item.pricePerKg };
      }),
      readyAt: null,
      paymentId: null,
    })),
  };
  state.orders.push(order);
  return order;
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
    const { state, buyer } = c.var;
    limitOrders(state, buyer);
    const key = requireKey(c);
    const input = await readBody<Partial<PlaceOrderInput>>(c);
    // The key alone decides, as in the SRS: the same key gives the same order, whatever is in the basket now.
    const placed = state.orders.find((order) => order.buyerId === buyer.id && order.key === key);
    if (placed) return c.json(buyerOrder(c.var, placed));
    return c.json(buyerOrder(c.var, placeOrder(state, buyer, checkInput(state, input), key)), 201);
  })
  // B07. Newest first.
  .get("/orders", (c) => {
    const { state, buyer } = c.var;
    const own = state.orders
      .filter(({ buyerId }) => buyerId === buyer.id)
      .sort((a, b) => b.placedAt - a.placedAt || b.number.localeCompare(a.number));
    const { rows, nextCursor } = page(c, own, ({ number }) => Number(number), 20);
    return c.json({ orders: rows.map((order) => buyerOrder(c.var, order)), nextCursor });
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
