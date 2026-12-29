import type { ArriveInput, ArriveResult } from "@agri/api";
import { Hono } from "hono";
import { can, requires } from "../auth";
import { Failure } from "../errors";
import { readBody, type Env } from "../request";
import { addMessage, findDelivery, findSale, move, partsOfSale, requireStatus, type State, type StoredDelivery } from "../state";
import { deliveryDetail, deliverySummary } from "../views/deliveries";

/** Everything Arrived does today (DELIVERY_MODE=SIMPLE). Staff press only one of them, and the others follow. */
const STEPS = ["packing", "on_the_way", "arrived", "ready_for_pickup"] as const;
const PRESSED = "arrived";

/** A delivery is made when the sale closes. Before that, the sale has the wrong status, and nothing is missing. */
function findClosedDelivery(state: State, saleNumber: string, pointId: string): StoredDelivery {
  requireStatus(findSale(state, saleNumber), "closed", "completed");
  return findDelivery(state, saleNumber, pointId);
}

/** A18. Also for the demo panel (MOCK-6). All the steps, the order parts and the bot messages at once (SRS 8.4). */
export function arrive(state: State, delivery: StoredDelivery, receivedPacks: number, by: string): ArriveResult {
  // Pressing Arrived twice is not an error. The first count stays, and nothing happens again.
  requireStatus(delivery, "waiting_goods", "ready_for_pickup");
  const { saleNumber, pointId, expectedPacks } = delivery;
  const rows = partsOfSale(state, saleNumber, pointId);
  if (delivery.status === "waiting_goods") {
    const at = state.clock.now();
    for (const status of STEPS) {
      move("delivery", delivery, status);
      delivery.events.push({ status, automatic: status !== PRESSED, at, by });
    }
    // The number may be different from the packs expected. Both are kept.
    Object.assign(delivery, { receivedPacks, arrivedAt: at, arrivedBy: by });
    for (const { order, part } of rows) {
      move("part", part, "ready_for_pickup");
      part.readyAt = at;
      addMessage(state, { key: `ready:${part.id}`, type: "ready", buyerId: order.buyerId, orderNumber: order.number });
    }
  }
  return {
    status: delivery.status,
    expectedPacks,
    receivedPacks: delivery.receivedPacks ?? receivedPacks,
    // One message for each order, also when Telegram could not deliver it.
    buyersNotified: rows.length,
  };
}

/** A24. What nobody collected stays uncollected, and the last point to finish completes the sale (SRS 8.6). */
function finish(state: State, delivery: StoredDelivery, by: string): void {
  const { saleNumber, pointId } = delivery;
  requireStatus(delivery, "ready_for_pickup");
  for (const { part } of partsOfSale(state, saleNumber, pointId)) {
    if (part.status === "ready_for_pickup") move("part", part, "not_collected");
  }
  const at = state.clock.now();
  move("delivery", delivery, "finished");
  delivery.events.push({ status: "finished", automatic: false, at, by });
  Object.assign(delivery, { finishedAt: at, finishedBy: by });

  const all = state.deliveries.filter((one) => one.saleNumber === saleNumber);
  if (all.every(({ status }) => status === "finished" || status === "skipped")) {
    const sale = findSale(state, saleNumber);
    move("sale", sale, "completed");
    sale.version++;
  }
}

export const deliveries = new Hono<Env>()
  // A16. Finished ones last, then the earliest pickup day first. A point with no orders has nothing to deliver.
  .get("/deliveries", requires("DELIVERY.VIEW"), (c) => {
    const { state, staff } = c.var;
    const rows = state.deliveries
      .filter(({ pointId, status }) => status !== "skipped" && can(state, staff, "DELIVERY.VIEW", pointId))
      .map((delivery) => deliverySummary(c.var, delivery))
      .sort(
        (a, b) =>
          Number(a.status === "finished") - Number(b.status === "finished") ||
          a.pickupDate.localeCompare(b.pickupDate) ||
          a.saleNumber.localeCompare(b.saleNumber),
      );
    return c.json(rows);
  })
  // A17
  .get("/deliveries/:saleNumber/:pointId", requires("DELIVERY.VIEW", { point: true }), (c) => {
    const { saleNumber, pointId } = c.req.param();
    return c.json(deliveryDetail(c.var, findClosedDelivery(c.var.state, saleNumber, pointId)));
  })
  // A18
  .post("/deliveries/:saleNumber/:pointId/arrive", requires("DELIVERY.ARRIVE", { point: true }), async (c) => {
    const { saleNumber, pointId } = c.req.param();
    const { state, staff } = c.var;
    const { receivedPacks } = await readBody<ArriveInput>(c, ["receivedPacks"]);
    if (!Number.isInteger(receivedPacks) || receivedPacks < 0) throw new Failure("INVALID_INPUT", { fields: ["receivedPacks"] });
    return c.json(arrive(state, findClosedDelivery(state, saleNumber, pointId), receivedPacks, staff.name));
  })
  // A24
  .post("/deliveries/:saleNumber/:pointId/finish", requires("DELIVERY.HANDOVER", { point: true }), (c) => {
    const { saleNumber, pointId } = c.req.param();
    const { state, staff } = c.var;
    const delivery = findClosedDelivery(state, saleNumber, pointId);
    finish(state, delivery, staff.name);
    return c.json(deliveryDetail(c.var, delivery));
  });
