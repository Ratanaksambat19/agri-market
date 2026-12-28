import type { ArriveInput, ArriveResult } from "@agri/api";
import { Hono } from "hono";
import { can, requires } from "../auth";
import { Failure } from "../errors";
import { readBody, type Env } from "../request";
import { findDelivery, partsOfSale, requireStatus, type State, type StoredDelivery } from "../state";
import { deliveryDetail, deliverySummary } from "../views/deliveries";

// MOCK-4: save the changes here. Until then the answers are right, but the deliveries stay the same.

/** A18. Also for the demo panel (MOCK-6). MOCK-4: record all four steps, and add the bot messages (SRS 8.4). */
export function arrive(state: State, delivery: StoredDelivery, receivedPacks: number, by: string): ArriveResult {
  void by;
  const { saleNumber, pointId, status, expectedPacks } = delivery;
  requireStatus(delivery, "waiting_goods", "ready_for_pickup");
  return {
    status: "ready_for_pickup",
    expectedPacks,
    // Pressing Arrived twice is not an error. The first count stays.
    receivedPacks: status === "waiting_goods" ? receivedPacks : (delivery.receivedPacks ?? receivedPacks),
    buyersNotified: partsOfSale(state, saleNumber, pointId).length,
  };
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
    return c.json(deliveryDetail(c.var, findDelivery(c.var.state, saleNumber, pointId)));
  })
  // A18
  .post("/deliveries/:saleNumber/:pointId/arrive", requires("DELIVERY.ARRIVE", { point: true }), async (c) => {
    const { saleNumber, pointId } = c.req.param();
    const { state, staff } = c.var;
    const delivery = findDelivery(state, saleNumber, pointId);
    const { receivedPacks } = await readBody<ArriveInput>(c, ["receivedPacks"]);
    if (!Number.isInteger(receivedPacks) || receivedPacks < 0) throw new Failure("INVALID_INPUT", { fields: ["receivedPacks"] });
    return c.json(arrive(state, delivery, receivedPacks, staff.name));
  })
  // A24
  .post("/deliveries/:saleNumber/:pointId/finish", requires("DELIVERY.HANDOVER", { point: true }), (c) => {
    const { saleNumber, pointId } = c.req.param();
    const delivery = findDelivery(c.var.state, saleNumber, pointId);
    requireStatus(delivery, "ready_for_pickup");
    return c.json(deliveryDetail(c.var, { ...delivery, status: "finished" }));
  });
