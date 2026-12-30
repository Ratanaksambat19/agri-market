import type { ArriveInput } from "@agri/api";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Scenario } from "../fixtures";
import { getSession } from "../sessions";
import { findDelivery, findOrder, type State } from "../state";
import { as, control, outcome, request } from "../testing";

// Arrived and Finish pickup (SRS 7.2, 8.4 and 8.6) through the real API client.

// One session for this file, because the steps and the bot messages are not in any answer yet, only in the state.
const COOKIE = "deliveries";
beforeEach(() => {
  vi.stubGlobal("fetch", (url: string, init?: RequestInit) => request(url, init, COOKIE));
  return () => vi.unstubAllGlobals();
});
async function start(scenario: Scenario): Promise<State> {
  await control("reset", { scenario }, COOKIE);
  return getSession(COOKIE).state;
}

const SS = "sen_sok";
const PP = "phnom_penh";
const { staff: sophea } = as("dropoff-sen-sok");
const { staff: chenda } = as("dropoff-both");
const { staff: vichea } = as("distributor");
const { buyer: dara } = as("dara");

const invalidStatus = (status: string) => expect.objectContaining({ status: 409, code: "INVALID_STATUS", details: { status } });
const readyKeys = ({ messages }: State, saleNumber: string) =>
  messages.filter(({ key }) => key.startsWith("ready:") && key.endsWith(saleNumber.slice(2).replace("-", "_"))).map(({ key }) => key);

describe("Arrived", () => {
  it("records all four steps, and only the pressed one is not automatic", async () => {
    const state = await start("day2");
    const answer = await sophea.arrive("SO-0031", SS, { receivedPacks: 121 });
    expect(answer).toEqual({ status: "ready_for_pickup", expectedPacks: 121, receivedPacks: 121, buyersNotified: 29 });
    const { events, arrivedAt } = findDelivery(state, "SO-0031", SS);
    expect(events).toEqual([
      { status: "packing", automatic: true, at: arrivedAt, by: "Sophea" },
      { status: "on_the_way", automatic: true, at: arrivedAt, by: "Sophea" },
      { status: "arrived", automatic: false, at: arrivedAt, by: "Sophea" },
      { status: "ready_for_pickup", automatic: true, at: arrivedAt, by: "Sophea" },
    ]);
    expect(await sophea.getDelivery("SO-0031", SS)).toMatchObject({
      status: "ready_for_pickup",
      receivedPacks: 121,
      arrivedAt: new Date(arrivedAt!).toISOString(),
      arrivedBy: "Sophea",
      ordersCollected: 0,
      orders: 29,
      buyers: 29,
    });
  });

  it("makes only this point's orders ready, and messages each of them once", async () => {
    const state = await start("day2");
    expect(readyKeys(state, "SO-0031")).toEqual([]);
    await sophea.arrive("SO-0031", SS, { receivedPacks: 121 });
    const statuses = (point: string) =>
      [...new Set(state.orders.filter(({ pointId }) => pointId === point).flatMap(({ parts }) => parts.filter(({ saleNumber }) => saleNumber === "SO-0031")).map(({ status }) => status))];
    expect([statuses(SS), statuses(PP)]).toEqual([["ready_for_pickup"], ["ordered"]]);
    expect(await vichea.getDelivery("SO-0031", PP)).toMatchObject({ status: "waiting_goods", receivedPacks: null });

    const keys = readyKeys(state, "SO-0031");
    expect([keys.length, new Set(keys).size]).toEqual([29, 29]);
    expect(state.messages.filter(({ key }) => key === "ready:op_0147_0031")).toMatchObject([
      { type: "ready", buyerId: "dara", orderNumber: "0147", failed: false },
    ]);
    // Mealea blocked the bot. Staff see it in the pickup list, with a number to call.
    const { orders: rows } = await sophea.getPickupList("SO-0031", SS);
    expect(rows.filter(({ messageFailed }) => messageFailed).map(({ buyerName, phone }) => [buyerName, phone !== null])).toEqual([["Mealea", true]]);
  });

  it("twice adds each message once, and keeps the first count, time and person", async () => {
    const state = await start("day2");
    await sophea.arrive("SO-0031", SS, { receivedPacks: 119 });
    const before = structuredClone({ deliveries: state.deliveries, orders: state.orders, messages: state.messages });
    const again = await chenda.arrive("SO-0031", SS, { receivedPacks: 121 });
    expect(again).toEqual({ status: "ready_for_pickup", expectedPacks: 121, receivedPacks: 119, buyersNotified: 29 });
    expect({ deliveries: state.deliveries, orders: state.orders, messages: state.messages }).toEqual(before);
    // Also when two phones press at the same moment.
    const [one, two] = await Promise.all([1, 2].map((receivedPacks) => chenda.arrive("SO-0031", PP, { receivedPacks })));
    expect(one).toEqual(two);
    expect(readyKeys(state, "SO-0031")).toHaveLength(29 + 23);
  });

  it("saves a different number of packs", async () => {
    await start("day2");
    await sophea.arrive("SO-0031", SS, { receivedPacks: 0 });
    expect(await sophea.getDelivery("SO-0031", SS)).toMatchObject({ expectedPacks: 121, receivedPacks: 0 });
  });

  it.each([{}, { receivedPacks: -1 }, { receivedPacks: 1.5 }, { receivedPacks: "121" }])("needs a whole number: %j", async (body) => {
    const state = await start("day2");
    await expect(sophea.arrive("SO-0031", SS, body as ArriveInput)).rejects.toMatchObject({
      status: 400,
      code: "INVALID_INPUT",
      details: { fields: ["receivedPacks"] },
    });
    expect(findDelivery(state, "SO-0031", SS).status).toBe("waiting_goods");
  });
});

it("an order from two sales is partly ready until the second one arrives", async () => {
  const state = await start("day1-closed");
  expect((await dara.getOrder("0147")).status).toBe("ordered");
  await sophea.arrive("SO-0032", SS, { receivedPacks: 1 });
  expect(await dara.getOrder("0147")).toMatchObject({
    status: "partly_ready",
    readyKg: 3,
    readyAmount: 6_800,
    parts: [
      { saleNumber: "SO-0031", status: "ordered", readyAt: null },
      { saleNumber: "SO-0032", status: "ready_for_pickup", readyAt: expect.any(String) },
    ],
  });
  expect((await dara.getPickupCode("0147")).readyAmount).toBe(6_800);
  await sophea.arrive("SO-0031", SS, { receivedPacks: 121 });
  expect(await dara.getOrder("0147")).toMatchObject({ status: "ready_for_pickup", readyKg: 8, readyAmount: 22_300 });
  // One message for each sale, not one for the order.
  const keys = state.messages.filter(({ orderNumber }) => orderNumber === "0147").map(({ key }) => key);
  expect(keys).toEqual(["ready:op_0147_0032", "ready:op_0147_0031"]);
});

describe("Finish pickup", () => {
  it("marks what is left as not collected, and sends no message", async () => {
    const state = await start("day2-finish");
    const messages = state.messages.length;
    // SO-0031 at the other point finished at 17:15, so this was the last one.
    const answer = await sophea.finishPickup("SO-0031", SS);
    expect(answer).toEqual({
      status: "finished",
      ordersCollected: 28,
      ordersNotCollected: 1,
      money: { cash: 214_000, khqr: 147_500, total: 361_500 },
      saleCompleted: true,
    });
    expect(await sophea.getDelivery("SO-0031", SS)).toMatchObject({ status: "finished", finishedAt: expect.any(String), finishedBy: "Sophea" });
    expect(findOrder(state, "0136").parts.map(({ status }) => status)).toEqual(["not_collected"]);
    expect((await as("mealea").buyer.getOrder("0136")).status).toBe("past");
    expect(findOrder(state, "0147").parts.map(({ status }) => status)).toEqual(["paid", "paid"]);
    expect(state.messages).toHaveLength(messages);
    const delivery = findDelivery(state, "SO-0031", SS);
    expect(delivery).toMatchObject({ finishedAt: expect.any(Number), finishedBy: "Sophea" });
    expect(delivery.events.at(-1)).toEqual({ status: "finished", automatic: false, at: delivery.finishedAt, by: "Sophea" });
    expect(await vichea.getSale("SO-0031")).toMatchObject({ status: "completed", collectedCount: 51, orderCount: 52 });
  });

  it("completes the sale when every point has finished", async () => {
    await start("day2");
    const { version } = await vichea.getSale("SO-0032");
    expect(await chenda.finishPickup("SO-0032", PP)).toMatchObject({ ordersNotCollected: 3, saleCompleted: false });
    expect(await vichea.getSale("SO-0032")).toMatchObject({ version, status: "ready_for_pickup" });
    expect((await sophea.getDelivery("SO-0032", SS)).status).toBe("ready_for_pickup");
    await chenda.finishPickup("SO-0032", SS);
    expect(await vichea.getSale("SO-0032")).toMatchObject({ version: version + 1, status: "completed", collectedCount: 34, orderCount: 40 });
    const completed = await vichea.getSales({ tab: "completed" });
    expect(completed.sales.map(({ number }) => number)).toContain("SO-0032");
    // The rest of an order in another sale is not touched.
    expect(await dara.getOrder("0147")).toMatchObject({ status: "ordered", parts: [{ status: "ordered" }, { status: "not_collected" }] });
  });

  it("does not wait for a point with no orders", async () => {
    const state = await start("day2");
    state.deliveries = state.deliveries.map((one) => (one.saleNumber === "SO-0032" && one.pointId === PP ? { ...one, status: "skipped" } : one));
    await expect(chenda.arrive("SO-0032", PP, { receivedPacks: 1 })).rejects.toEqual(invalidStatus("skipped"));
    await sophea.finishPickup("SO-0032", SS);
    expect((await vichea.getSale("SO-0032")).status).toBe("completed");
  });
});

describe("in the wrong status", () => {
  it("nothing arrives or finishes, and the answer says which status it has", async () => {
    await start("day2");
    await expect(sophea.finishPickup("SO-0031", SS)).rejects.toEqual(invalidStatus("waiting_goods"));
    await sophea.finishPickup("SO-0032", SS);
    await expect(sophea.arrive("SO-0032", SS, { receivedPacks: 1 })).rejects.toEqual(invalidStatus("finished"));
  });

  it("a sale that is still open has no deliveries yet", async () => {
    await start("day1");
    await expect(sophea.getDelivery("SO-0031", SS)).rejects.toEqual(invalidStatus("open"));
    await expect(sophea.arrive("SO-0031", SS, { receivedPacks: 1 })).rejects.toEqual(invalidStatus("open"));
    await expect(sophea.finishPickup("SO-0031", SS)).rejects.toEqual(invalidStatus("open"));
    expect((await sophea.getDeliveries()).sales.map(({ saleNumber }) => saleNumber)).not.toContain("SO-0031");
    expect(await outcome(sophea.arrive("SO-9999", SS, { receivedPacks: 1 }))).toBe("404 NOT_FOUND");
  });

  it("the permission and the point are checked first", async () => {
    await start("day1");
    const body = { receivedPacks: -1 };
    expect(await outcome(as("viewer").staff.arrive("SO-9999", SS, body))).toBe("403 FORBIDDEN");
    expect(await outcome(vichea.arrive("SO-9999", SS, body))).toBe("403 WRONG_POINT");
    expect(await outcome(sophea.arrive("SO-9999", PP, body))).toBe("403 WRONG_POINT");
    expect(await outcome(sophea.arrive("SO-9999", SS, body))).toBe("400 INVALID_INPUT");
  });
});

it("finishing twice gives the same answer, and nothing happens again", async () => {
  const state = await start("day2");
  const first = await sophea.finishPickup("SO-0032", SS);
  const before = structuredClone({ deliveries: state.deliveries, orders: state.orders, sales: state.sales });
  expect(await chenda.finishPickup("SO-0032", SS)).toEqual(first);
  expect({ deliveries: state.deliveries, orders: state.orders, sales: state.sales }).toEqual(before);
});

it("the list has the newest sale first, and can leave out what is finished", async () => {
  await start("day2");
  await sophea.finishPickup("SO-0032", SS);
  const rows = async (finished?: boolean) =>
    (await chenda.getDeliveries({ finished })).sales.map(({ saleNumber, deliveries }) => [saleNumber, ...deliveries.map(({ point }) => point.id)]);
  expect((await rows()).slice(0, 2)).toEqual([["SO-0032", SS, PP], ["SO-0031", SS, PP]]);
  expect(await rows(false)).toEqual([["SO-0032", PP], ["SO-0031", SS, PP]]);
  expect((await rows(true)).slice(0, 2)).toEqual([["SO-0032", SS], ["SO-0030", SS, PP]]);
  const page = await chenda.getDeliveries({ limit: 1 });
  expect(page.nextCursor).toBe(32);
  expect((await chenda.getDeliveries({ limit: 1, cursor: page.nextCursor })).sales).toMatchObject([{ saleNumber: "SO-0031" }]);
});
