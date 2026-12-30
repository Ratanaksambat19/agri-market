import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SCENARIOS, createState, type Scenario } from "./fixtures";
import { sum, type State } from "./state";
import { as, load, withMockServer } from "./testing";

// The numbers in Appendix C of the task list, seen through the API. The screens are compared with the same numbers.

withMockServer();
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: Date.parse("2026-12-28T09:00:00+07:00") });
});
afterEach(() => vi.useRealTimers());

const { staff } = as("distributor-sen-sok");
const { staff: both } = as("dropoff-both");
const { buyer: dara } = as("dara");

describe("day1", () => {
  beforeEach(() => load("day1"));

  it("has two open sales", async () => {
    const sale = await staff.getSale("SO-0031");
    expect(sale).toMatchObject({
      name: "Mixed vegetables",
      province: { id: "kampong_thom", name: "Kampong Thom" },
      status: "open",
      offeredKg: 300,
      orderedKg: 130,
      itemCount: 5,
      buyerCount: 34,
      orderCount: 34,
      collectedCount: 0,
      totalAmount: 399_000,
      sellingDate: "2026-12-28",
      pickupDate: "2026-12-29",
      closesAt: "2026-12-28T08:00:00.000Z",
    });
    expect(sale.points.map(({ name, buyerCount }) => [name, buyerCount])).toEqual([["Sen Sok", 19], ["Phnom Penh branch", 15]]);
    expect(await staff.getSale("SO-0032")).toMatchObject({
      name: "Cucumber and pumpkin",
      province: { name: "Battambang" },
      status: "open",
      offeredKg: 160,
      orderedKg: 90,
      closesAt: "2026-12-28T09:00:00.000Z",
    });
    expect(await staff.getOrderTotals("SO-0031")).toMatchObject({
      final: false,
      offeredKg: 300,
      orderedKg: 130,
      items: [{ name: "Morning glory", offeredKg: 60, orderedKg: 38 }, {}, {}, {}, {}],
    });
  });

  it("has a sale at pickup, a draft and two completed sales", async () => {
    const active = await staff.getSales({ tab: "in_progress" });
    expect(active.sales.map(({ number, status }) => [number, status])).toEqual([
      ["SO-0033", "draft"],
      ["SO-0032", "open"],
      ["SO-0031", "open"],
      ["SO-0030", "ready_for_pickup"],
    ]);
    expect(active.sales[0]).toMatchObject({ name: "Long beans", offeredKg: 40 });
    expect(active.sales[3]).toMatchObject({ collectedCount: 31, orderCount: 41 });
    const completed = await staff.getSales({ tab: "completed" });
    expect(completed.sales.map(({ number }) => number)).toEqual(["SO-0029", "SO-0027"]);
    expect(completed.sales.every(({ orderCount, collectedCount }) => orderCount > collectedCount)).toBe(true);
  });

  it("has the six items", async () => {
    const { items, nextCursor } = await staff.getItems();
    expect(items.map(({ code, nameEn, pricePerKg, usualKg }) => [code, nameEn, pricePerKg, usualKg])).toEqual([
      ["VEG-006", "Tomato", 4_000, 45],
      ["VEG-005", "Pumpkin", 2_000, 70],
      ["VEG-004", "Eggplant", 3_500, 50],
      ["VEG-003", "Cucumber", 2_500, 80],
      ["VEG-002", "Long beans", 4_500, 40],
      ["VEG-001", "Morning glory", 3_000, 60],
    ]);
    expect(nextCursor).toBeNull();
    expect(items[0].photoUrl).toBeNull();
    // Both names are always there, whatever language the caller asks for.
    expect(items[5].nameKm).toBe("ត្រកួន");
  });

  it("gives Dara the next order number", async () => {
    expect((await dara.getOrders()).orders.map(({ number, status }) => [number, status])).toEqual([
      ["0072", "ready_for_pickup"],
      ["0031", "paid"],
      ["0012", "past"],
    ]);
    const items = [{ saleItemId: "si_1", kg: 2 }, { saleItemId: "si_2", kg: 1 }, { saleItemId: "si_3", kg: 2 }];
    const order = await dara.placeOrder(
      {
        dropoffPointId: "sen_sok",
        phone: "+85512345678",
        sales: [
          { saleNumber: "SO-0031", items },
          { saleNumber: "SO-0032", items: [{ saleItemId: "si_7", kg: 1 }, { saleItemId: "si_8", kg: 2 }] },
        ],
      },
      "key",
    );
    expect(order).toMatchObject({ number: "0147", status: "ordered", totalKg: 8, totalAmount: 22_300 });
  });
});

it("day1-closed", async () => {
  await load("day1-closed");
  const sale = await staff.getSale("SO-0031");
  expect(sale).toMatchObject({ status: "closed", orderedKg: 212, buyerCount: 52, orderCount: 52, totalAmount: 652_500 });
  expect(sale.points).toEqual([
    { id: "sen_sok", name: "Sen Sok", buyerCount: 29, orderedKg: 121 },
    { id: "phnom_penh", name: "Phnom Penh branch", buyerCount: 23, orderedKg: 91 },
  ]);
});

const collected = async (sale: string, point: string) => {
  const { status, ordersCollected, orders } = await both.getDelivery(sale, point);
  return [status, ordersCollected, orders];
};

it("day2", async () => {
  await load("day2");
  expect(await collected("SO-0032", "sen_sok")).toEqual(["ready_for_pickup", 19, 22]);
  expect(await collected("SO-0032", "phnom_penh")).toEqual(["ready_for_pickup", 15, 18]);
  expect(await collected("SO-0031", "sen_sok")).toEqual(["waiting_goods", 0, 29]);
  expect(await collected("SO-0031", "phnom_penh")).toEqual(["waiting_goods", 0, 23]);
  expect(await dara.getOrder("0147")).toMatchObject({
    status: "partly_ready",
    placedAt: "2026-12-28T04:40:00.000Z",
    totalKg: 8,
    totalAmount: 22_300,
    readyKg: 3,
    readyAmount: 6_800,
    parts: [
      { saleNumber: "SO-0031", status: "ordered", amount: 15_500 },
      { saleNumber: "SO-0032", status: "ready_for_pickup", amount: 6_800, readyAt: "2026-12-29T05:10:00.000Z" },
    ],
  });
});

it("day2-pickup", async () => {
  await load("day2-pickup");
  expect(await collected("SO-0031", "sen_sok")).toEqual(["ready_for_pickup", 12, 29]);
  const handover = await both.getHandover("sen_sok", "0147");
  expect(handover).toMatchObject({ buyerName: "Dara", packs: 8, amount: 22_300, laterParts: [] });
  expect(handover.parts.map(({ lines }) => lines.map(({ name, kg }) => `${name} ${kg}`))).toEqual([
    ["Morning glory 2", "Long beans 1", "Cucumber 2"],
    ["Cucumber 1", "Pumpkin 2"],
  ]);
  const { orders: rows } = await both.getPickupList("SO-0031", "sen_sok");
  expect(rows.filter(({ messageFailed }) => messageFailed)).toMatchObject([{ orderNumber: "0136", phone: expect.any(String) }]);
  // Orders to collect come first, then the newest payment.
  expect(rows.map(({ status }) => status)).toEqual([...Array(17).fill("ready_for_pickup"), ...Array(12).fill("paid")]);
});

it("day2-finish", async () => {
  await load("day2-finish");
  expect(await both.getPickupSummary("SO-0031", "sen_sok")).toMatchObject({
    ordersCollected: 28,
    money: { cash: 214_000, khqr: 147_500, total: 361_500 },
    ordersLeft: [{ orderNumber: "0136", buyerName: "Mealea", packs: 4, amount: 10_000 }],
  });
});

it("empty", async () => {
  await load("empty");
  expect(await staff.getItems()).toEqual({ items: [], nextCursor: null });
  expect(await staff.getDeliveries()).toEqual({ sales: [], nextCursor: null });
  expect(await staff.getSales({ tab: "in_progress" })).toEqual({ sales: [], nextCursor: null });
  expect(await staff.getSales({ tab: "completed" })).toEqual({ sales: [], nextCursor: null });
  expect(await dara.getSales()).toEqual({ sales: [] });
  expect(await dara.getOrders()).toEqual({ orders: [], nextCursor: null });
  expect(await dara.getMe()).toMatchObject({ phone: null, defaultPointId: null });
});

describe.each(Object.keys(SCENARIOS) as Scenario[])("%s adds up", (scenario) => {
  let state: State;
  beforeEach(() => {
    state = createState(scenario);
  });

  it("kg ordered are the kg in the orders, and never more than offered", () => {
    for (const { items } of state.sales) {
      for (const { id, orderedKg, offeredKg } of items) {
        const lines = state.orders.flatMap(({ parts }) => parts).flatMap(({ lines }) => lines);
        expect(orderedKg).toBe(sum(lines.filter(({ saleItemId }) => saleItemId === id), ({ kg }) => kg));
        expect(orderedKg).toBeLessThanOrEqual(offeredKg);
      }
    }
  });

  it("a part is paid exactly when it has a payment", () => {
    for (const { parts } of state.orders) {
      for (const { status, paymentId } of parts) expect(status === "paid").toBe(paymentId !== null);
    }
    const paid = state.orders.flatMap(({ parts }) => parts.filter(({ status }) => status === "paid"));
    const amount = sum(paid.flatMap(({ lines }) => lines), ({ kg, pricePerKg }) => kg * pricePerKg);
    expect(sum(state.payments, (payment) => payment.amount)).toBe(amount);
  });

  it("nothing happens in the future, and ids are used once", () => {
    const now = state.clock.now();
    const times = [
      ...state.orders.map(({ placedAt }) => placedAt),
      ...state.payments.map(({ takenAt }) => takenAt),
      ...state.messages.map(({ at }) => at),
      ...state.deliveries.flatMap(({ events }) => events.map(({ at }) => at)),
    ];
    expect(times.filter((time) => time > now)).toEqual([]);
    const numbers = state.orders.map(({ number }) => number);
    expect(new Set(numbers).size).toBe(numbers.length);
    // Numbers have no gaps, so the next one is always free.
    expect(numbers.map(Number)).toEqual(numbers.map((_, index) => index + 1));
    for (const list of [state.payments.map(({ id }) => id), state.messages.map(({ key }) => key)]) {
      expect(new Set(list).size).toBe(list.length);
    }
  });
});

it("dates move with today", async () => {
  vi.setSystemTime(Date.parse("2027-03-01T01:00:00+07:00"));
  await load("day2");
  expect(await staff.getSale("SO-0032")).toMatchObject({ sellingDate: "2027-03-01", pickupDate: "2027-03-02", status: "ready_for_pickup" });
});

it("a session nobody used for hours starts again, so its sales are never old", async () => {
  await load("day2");
  vi.setSystemTime(Date.parse("2026-12-30T09:00:00+07:00"));
  expect(await staff.getSale("SO-0031")).toMatchObject({ status: "open", sellingDate: "2026-12-30" });
});
