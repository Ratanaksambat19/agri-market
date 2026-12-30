import { newKey, type HandoverInput, type PickupSummary } from "@agri/api";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Scenario } from "../fixtures";
import { getSession } from "../sessions";
import { findDelivery, findOrder, move, partsOfSale, type State } from "../state";
import { as, control, outcome, request } from "../testing";
import { takePayment } from "./pickup";

// Scanning, paying and the summary (SRS 8.5 and 8.6) through the real API client.

// One session for this file, because the tests also look at the state: the payments and the bot messages.
const COOKIE = "pickup";
beforeEach(() => {
  vi.stubGlobal("fetch", (url: string, init?: RequestInit) => request(url, init, COOKIE));
  return () => vi.unstubAllGlobals();
});
async function start(scenario: Scenario): Promise<State> {
  await control("reset", { scenario }, COOKIE);
  return getSession(COOKIE).state;
}

/** Makes goods arrive with only the rules in state.ts, so these tests do not need MOCK-4. */
function goodsArrive(state: State, saleNumber: string, pointId: string) {
  const delivery = findDelivery(state, saleNumber, pointId);
  for (const step of ["packing", "on_the_way", "arrived", "ready_for_pickup"] as const) move("delivery", delivery, step);
  for (const { part } of partsOfSale(state, saleNumber, pointId)) {
    move("part", part, "ready_for_pickup");
    part.readyAt = state.clock.now();
  }
}

const SS = "sen_sok";
const PP = "phnom_penh";
const { staff: sophea } = as("dropoff-sen-sok");
const { staff: chenda } = as("dropoff-both");
const { buyer: dara } = as("dara");
const FIRST = "op_0147_0032";
const SECOND = "op_0147_0031";

const pay = (input: Partial<HandoverInput> = {}, key = newKey(), staff = sophea) =>
  staff.handover(SS, "0147", { method: "CASH", partIds: [FIRST], expectedAmount: 6_800, ...input }, key);
const both = { partIds: [SECOND, FIRST], expectedAmount: 22_300 };
const failure = (status: number, code: string, details?: unknown) => expect.objectContaining({ status, code, details });
const paymentsOf = (state: State, order = "0147") => state.payments.filter(({ orderNumber }) => orderNumber === order);
const paidMessages = (state: State) => state.messages.filter(({ type, orderNumber }) => type === "paid" && orderNumber === "0147");

// The number can also be typed, and then the results are the same (STAFF-18).
describe.each([
  ["scan", (pointId: string, order: string) => chenda.scan(pointId, { token: `mock-pickup-${order}` })],
  ["typed number", (pointId: string, order: string) => chenda.getHandover(pointId, order)],
])("results of a %s", (_name, open) => {
  it("ready to hand over, with the parts for later apart", async () => {
    await start("day2");
    expect(await open(SS, "0147")).toMatchObject({
      orderNumber: "0147",
      buyerName: "Dara",
      amount: 6_800,
      packs: 3,
      parts: [{ id: FIRST, status: "ready_for_pickup", amount: 6_800 }],
      laterParts: [{ id: SECOND, status: "ordered", amount: 15_500 }],
    });
  });

  it("WRONG_POINT, with only the name of the right point", async () => {
    await start("day2");
    const details = { point: { id: SS, name: "Sen Sok" } };
    await expect(open(PP, "0147")).rejects.toEqual(failure(409, "WRONG_POINT", details));
    // Also when it is paid there. The status of the order is a detail too.
    await expect(open(PP, "0091")).rejects.toEqual(failure(409, "WRONG_POINT", details));
  });

  it("NOT_READY when nothing has arrived yet", async () => {
    await start("day1-closed");
    await expect(open(SS, "0147")).rejects.toEqual(failure(409, "NOT_READY"));
  });

  it("NOT_READY when one part is paid and the other has not arrived", async () => {
    await start("day2");
    await pay();
    await expect(open(SS, "0147")).rejects.toEqual(failure(409, "NOT_READY"));
  });

  it("ALREADY_PAID, with the time and the name", async () => {
    const state = await start("day2");
    const paidAt = new Date(paymentsOf(state, "0091")[0].takenAt).toISOString();
    expect(paidAt).toMatch(/T05:17:00/); // 12:17 in Cambodia
    await expect(open(SS, "0091")).rejects.toEqual(failure(409, "ALREADY_PAID", { paidAt, paidBy: "Sophea" }));
  });

  it("ALREADY_PAID has the last payment, when there were two", async () => {
    const state = await start("day2");
    await pay();
    goodsArrive(state, "SO-0031", SS);
    const { paidAt } = await pay({ partIds: [SECOND], expectedAmount: 15_500 }, newKey(), chenda);
    paymentsOf(state)[0].takenAt -= 60_000;
    await expect(open(SS, "0147")).rejects.toEqual(failure(409, "ALREADY_PAID", { paidAt, paidBy: "Chenda" }));
  });

  it("PICKUP_FINISHED when nobody collected it", async () => {
    await start("day2");
    await expect(open(SS, "0012")).rejects.toEqual(failure(409, "PICKUP_FINISHED"));
  });

  it("PICKUP_FINISHED when only one part was collected", async () => {
    const state = await start("day2");
    await pay();
    goodsArrive(state, "SO-0031", SS);
    move("part", findOrder(state, "0147").parts[0], "not_collected");
    await expect(open(SS, "0147")).rejects.toEqual(failure(409, "PICKUP_FINISHED"));
  });
});

it("an unknown code or number is not found", async () => {
  await start("day2");
  await expect(sophea.scan(SS, { token: "0147" })).rejects.toEqual(failure(404, "CODE_NOT_FOUND"));
  await expect(sophea.getHandover(SS, "9999")).rejects.toEqual(failure(404, "NOT_FOUND"));
  await expect(sophea.scan(SS, { token: "" })).rejects.toEqual(failure(400, "INVALID_INPUT", { fields: ["token"] }));
});

describe("taking payment", () => {
  it("in two steps, when the sales arrive at different times", async () => {
    const state = await start("day2");
    const first = await pay();
    expect(first).toEqual({ paymentId: "pay_0147_1", orderNumber: "0147", amount: 6_800, method: "CASH", packs: 3, paidAt: expect.any(String) });
    expect(await dara.getOrder("0147")).toMatchObject({
      status: "ordered",
      readyAmount: 0,
      parts: [
        { status: "ordered", paidAt: null, paymentMethod: null },
        { status: "paid", paidAt: first.paidAt, paymentMethod: "CASH" },
      ],
    });

    goodsArrive(state, "SO-0031", SS);
    expect(await sophea.scan(SS, { token: "mock-pickup-0147" })).toMatchObject({ amount: 15_500, packs: 5, laterParts: [] });
    const second = await pay({ method: "KHQR", partIds: [SECOND], expectedAmount: 15_500 });
    expect(second).toMatchObject({ amount: 15_500, method: "KHQR" });
    expect(await dara.getOrder("0147")).toMatchObject({ status: "paid", parts: [{ paymentMethod: "KHQR" }, { paymentMethod: "CASH" }] });
    expect(paymentsOf(state)).toMatchObject([
      { amount: 6_800, method: "CASH", takenBy: "Sophea", pointId: SS },
      { amount: 15_500, method: "KHQR", takenBy: "Sophea", pointId: SS },
    ]);
    // One message for each payment.
    expect(paidMessages(state).map(({ key }) => key)).toEqual(paymentsOf(state).map(({ id }) => `paid:${id}`));
  });

  it("once for everything that is ready", async () => {
    const state = await start("day2-pickup");
    expect(await pay(both)).toMatchObject({ amount: 22_300 });
    expect(paymentsOf(state)).toHaveLength(1);
    expect(paidMessages(state)).toHaveLength(1);
    expect((await dara.getOrder("0147")).status).toBe("paid");
    expect((await sophea.getPickupList("SO-0031", SS)).orders.find(({ orderNumber }) => orderNumber === "0147")).toMatchObject({ status: "paid", method: "CASH" });
  });
});

describe("the amount has changed", () => {
  const changed = (amount: number) => failure(409, "AMOUNT_CHANGED", { amount });

  it("because more goods arrived while staff looked at the screen", async () => {
    const state = await start("day2");
    goodsArrive(state, "SO-0031", SS);
    await expect(pay()).rejects.toEqual(changed(22_300));
    expect(paymentsOf(state)).toEqual([]);
    // Load again, and pay with the new amount.
    const { amount, parts } = await sophea.getHandover(SS, "0147");
    expect(await pay({ partIds: parts.map(({ id }) => id), expectedAmount: amount })).toMatchObject({ amount: 22_300 });
  });

  it("because one part was already paid on another phone", async () => {
    const state = await start("day2");
    await pay();
    goodsArrive(state, "SO-0031", SS);
    await expect(pay(both)).rejects.toEqual(changed(15_500));
    expect(paymentsOf(state)).toHaveLength(1);
  });

  it("or the browser sent a wrong one", async () => {
    const state = await start("day2-pickup");
    await expect(pay({ ...both, expectedAmount: 22_299 })).rejects.toEqual(changed(22_300));
    // The right amount for only one of the two.
    await expect(pay()).rejects.toEqual(changed(22_300));
    expect(paymentsOf(state)).toEqual([]);
  });
});

describe("two phones and the same order", () => {
  it("the second one hears who took the payment, and when", async () => {
    const state = await start("day2-pickup");
    const results = await Promise.allSettled([pay(both, newKey(), sophea), pay({ ...both, method: "KHQR" }, newKey(), chenda)]);
    expect(results.map(({ status }) => status).sort()).toEqual(["fulfilled", "rejected"]);
    const [{ takenAt, takenBy }] = paymentsOf(state);
    const details = { paidAt: new Date(takenAt).toISOString(), paidBy: takenBy };
    await expect(pay(both)).rejects.toEqual(failure(409, "ALREADY_PAID", details));
    expect(paymentsOf(state)).toHaveLength(1);
    expect(paidMessages(state)).toHaveLength(1);
  });

  it("also when another part is still to come, or has arrived since", async () => {
    const state = await start("day2");
    await pay();
    expect(await outcome(pay())).toBe("409 ALREADY_PAID");
    goodsArrive(state, "SO-0031", SS);
    expect(await outcome(pay())).toBe("409 ALREADY_PAID");
  });
});

describe("the same key", () => {
  it("records one payment and gives the same answer, also with another method or amount", async () => {
    const state = await start("day2");
    // Sent twice at the same time, as after a lost connection.
    const [first, second] = await Promise.all([pay({}, "k"), pay({}, "k")]);
    expect(second).toEqual(first);
    expect(await pay({ method: "KHQR", expectedAmount: 1 }, "k", chenda)).toEqual(first);
    expect(paymentsOf(state)).toMatchObject([{ method: "CASH", amount: 6_800, takenBy: "Sophea" }]);
    expect(paidMessages(state)).toHaveLength(1);
  });

  it("cannot pay for other goods, because the first answer would say they are paid", async () => {
    const state = await start("day2");
    await pay({}, "k");
    goodsArrive(state, "SO-0031", SS);
    const refused = failure(400, "INVALID_INPUT", { fields: ["Idempotency-Key"] });
    await expect(pay({ partIds: [SECOND], expectedAmount: 15_500 }, "k")).rejects.toEqual(refused);
    await expect(pay(both, "k")).rejects.toEqual(refused);
    expect(paymentsOf(state)).toHaveLength(1);
    expect((await sophea.getHandover(SS, "0147")).amount).toBe(15_500);
    // With a new key it works.
    expect(await outcome(pay({ partIds: [SECOND], expectedAmount: 15_500 }))).toBe("ok");
  });

  it("cannot pay for another order", async () => {
    const state = await start("day2");
    await pay({}, "k");
    const [{ orderNumber, amount }] = (await sophea.getPickupList("SO-0032", SS)).orders.filter(({ status }) => status === "ready_for_pickup");
    const input: HandoverInput = { method: "CASH", partIds: [`op_${orderNumber}_0032`], expectedAmount: amount };
    await expect(sophea.handover(SS, orderNumber, input, "k")).rejects.toEqual(failure(400, "INVALID_INPUT", { fields: ["Idempotency-Key"] }));
    expect(paymentsOf(state, orderNumber)).toEqual([]);
  });

  it("works after a refusal, because nothing was saved", async () => {
    await start("day2");
    expect(await outcome(pay({ expectedAmount: 1 }, "k"))).toBe("409 AMOUNT_CHANGED");
    expect(await outcome(pay({}, "k"))).toBe("ok");
  });
});

describe("a payment is refused", () => {
  it.each<[string, Partial<HandoverInput>, string[]]>([
    ["no method", { method: undefined }, ["method"]],
    ["another method", { method: "CARD" as "CASH" }, ["method"]],
    ["no parts", { partIds: [] }, ["partIds"]],
    ["parts of another order", { partIds: [FIRST, "op_0091_0032"] }, ["partIds"]],
    ["the same part twice", { partIds: [FIRST, FIRST] }, ["partIds"]],
    ["not a list", { partIds: FIRST as unknown as string[] }, ["partIds"]],
    ["no amount", { expectedAmount: undefined }, ["expectedAmount"]],
    ["half a riel", { expectedAmount: 6_800.5 }, ["expectedAmount"]],
  ])("with the names of the fields: %s", async (_name, input, fields) => {
    const state = await start("day2");
    await expect(pay(input)).rejects.toEqual(failure(400, "INVALID_INPUT", { fields }));
    expect(paymentsOf(state)).toEqual([]);
  });

  it("without a key", async () => {
    await start("day2");
    const answer = await request(
      `/api/v1/staff/points/${SS}/orders/0147/handover`,
      { method: "POST", headers: { Authorization: "Bearer dropoff-sen-sok" }, body: "{}" },
      COOKIE,
    );
    expect([answer.status, (await answer.json()).details]).toEqual([400, { fields: ["Idempotency-Key"] }]);
  });

  it("for goods that have not arrived, also together with goods that have", async () => {
    const state = await start("day2");
    await expect(pay({ partIds: [SECOND], expectedAmount: 15_500 })).rejects.toEqual(failure(409, "NOT_READY"));
    await expect(pay(both)).rejects.toEqual(failure(409, "NOT_READY"));
    expect(paymentsOf(state)).toEqual([]);
  });

  it("after pickup has finished, at another point, or for an unknown order", async () => {
    await start("day2");
    const input: HandoverInput = { method: "CASH", partIds: ["op_0012_0027"], expectedAmount: 11_000 };
    await expect(sophea.handover(SS, "0012", input, newKey())).rejects.toEqual(failure(409, "PICKUP_FINISHED"));
    const wrong = failure(409, "WRONG_POINT", { point: { id: SS, name: "Sen Sok" } });
    await expect(chenda.handover(PP, "0147", input, newKey())).rejects.toEqual(wrong);
    await expect(sophea.handover(SS, "9999", input, newKey())).rejects.toEqual(failure(404, "NOT_FOUND"));
    // Someone who does not work at the point gets 403, before anything about the order.
    await expect(sophea.handover(PP, "9999", input, newKey())).rejects.toMatchObject({ status: 403, code: "WRONG_POINT" });
  });

  it("and takePayment leaves every part as it was, for the demo panel too", async () => {
    const state = await start("day2");
    const order = findOrder(state, "0147");
    const before = structuredClone(order);
    expect(() => takePayment(state, order, { method: "CASH", partIds: both.partIds, by: "Sophea", key: "k" })).toThrow();
    expect([order, paymentsOf(state)]).toEqual([before, []]);
  });
});

describe("the summary", () => {
  const packsLeft = ({ ordersLeft }: PickupSummary) => ordersLeft.reduce((total, { packs }) => total + packs, 0);
  const difference = (after: PickupSummary, before: PickupSummary) => ({
    ordersCollected: after.ordersCollected - before.ordersCollected,
    // The packs that were handed over are the ones that are no longer left.
    packs: packsLeft(before) - packsLeft(after),
    cash: after.money.cash - before.money.cash,
    khqr: after.money.khqr - before.money.khqr,
    total: after.money.total - before.money.total,
    ordersLeft: after.ordersLeft.length - before.ordersLeft.length,
  });
  const summaries = () => Promise.all(["SO-0031", "SO-0032"].map((sale) => sophea.getPickupSummary(sale, SS)));

  it("splits one payment for two sales between them", async () => {
    await start("day2-pickup");
    const before = await summaries();
    await pay({ ...both, method: "KHQR" });
    const after = await summaries();
    expect(difference(after[0], before[0])).toEqual({ ordersCollected: 1, packs: 5, cash: 0, khqr: 15_500, total: 15_500, ordersLeft: -1 });
    expect(difference(after[1], before[1])).toEqual({ ordersCollected: 1, packs: 3, cash: 0, khqr: 6_800, total: 6_800, ordersLeft: -1 });
  });

  it("adds up when everything is collected", async () => {
    await start("day2-pickup");
    let isCash = false;
    for (const { orderNumber } of (await sophea.getPickupSummary("SO-0031", SS)).ordersLeft) {
      const { parts, amount } = await sophea.getHandover(SS, orderNumber);
      isCash = !isCash;
      await sophea.handover(SS, orderNumber, { method: isCash ? "CASH" : "KHQR", partIds: parts.map(({ id }) => id), expectedAmount: amount }, newKey());
    }
    const { orders: rows } = await sophea.getPickupList("SO-0031", SS);
    const amountBy = (method: string) => rows.filter((row) => row.method === method).reduce((total, { amount }) => total + amount, 0);
    const summary = await sophea.getPickupSummary("SO-0031", SS);
    expect(summary).toEqual({
      ordersCollected: 29,
      // The sample day ends with 361,500 and Mealea's 10,000 left.
      money: { cash: amountBy("CASH"), khqr: amountBy("KHQR"), total: 371_500 },
      ordersLeft: [],
    });
    expect(summary.money.cash + summary.money.khqr).toBe(371_500);
  });
});

it("the pickup list and the summary are only there while the goods are ready", async () => {
  await start("day2");
  const calls = [sophea.getPickupList, sophea.getPickupSummary];
  for (const call of calls) {
    await expect(call("SO-0031", SS)).rejects.toEqual(failure(409, "INVALID_STATUS", { status: "waiting_goods" }));
    await expect(call("SO-0030", SS)).rejects.toMatchObject({ status: 409, code: "INVALID_STATUS" });
    expect(await outcome(call("SO-9999", SS))).toBe("404 NOT_FOUND");
  }
  await start("day1");
  for (const call of calls) await expect(call("SO-0031", SS)).rejects.toEqual(failure(409, "INVALID_STATUS", { status: "open" }));
});
