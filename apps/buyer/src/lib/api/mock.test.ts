import { beforeEach, describe, expect, it } from "vitest";
import { atTime } from "@agri/shared";
import { createMock, moveOrder } from "./mock";
import type { CreateOrderInput, OrderStatus } from "./types";

const MINUTE = 60_000;
let time: number;
let mock: ReturnType<typeof createMock>;
let data: Map<string, string>;
let locale: "km" | "en";

const input = (over: Partial<CreateOrderInput> = {}): CreateOrderInput => ({
  saleNumber: "SO-0024",
  items: [
    { productId: "morning-glory", kg: 2 },
    { productId: "long-beans", kg: 1 },
    { productId: "cucumber", kg: 2 },
  ],
  dropoffPointId: "dp_1",
  phone: "+855 12 345 678",
  ...over,
});
const glory = (kg: number) => input({ items: [{ productId: "morning-glory", kg }] });
const left = async (id = "morning-glory", sale = "SO-0024") =>
  (await mock.buyerApi.getSale(sale)).products.find((product) => product.id === id)?.leftKg;

beforeEach(async () => {
  time = atTime(Date.UTC(2026, 11, 24), 0, 11, 40);
  data = new Map();
  locale = "en";
  mock = createMock({
    storage: {
      getItem: (key) => data.get(key) ?? null,
      setItem: (key, value) => void data.set(key, value),
    },
    now: () => time,
    delay: async () => {},
    locale: () => locale,
  });
  await mock.buyerApi.signIn({ name: "Dara", username: null, canMessage: true });
});

describe("rule 1: kg left", () => {
  it("is offered minus sold minus held", async () => {
    expect(await left()).toBe(22);
    const order = await mock.buyerApi.createOrder(glory(2));
    expect(await left()).toBe(20);
    await mock.demoApi.paymentArrives();
    expect((await mock.buyerApi.getOrder(order.number)).status).toBe("paid");
    expect(await left()).toBe(20);
  });

  it("never goes below 0", async () => {
    await mock.buyerApi.createOrder(glory(22));
    expect(await left()).toBe(0);
    await expect(mock.buyerApi.createOrder(glory(1))).rejects.toMatchObject({ code: "NOT_ENOUGH_LEFT" });
    // Selling out must not count the held kg twice.
    expect(await mock.demoApi.sellOut("SO-0024")).toBe("Long beans");
    expect(await left()).toBe(0);
    expect(await left("long-beans")).toBe(0);
  });
});

describe("rule 2: creating an order", () => {
  it("makes order 0147 with the right total", async () => {
    const order = await mock.buyerApi.createOrder(input());
    expect(order).toMatchObject({ number: "0147", totalKg: 5, total: 15_500, status: "pending_payment" });
  });

  it("says what ran out and holds nothing", async () => {
    await mock.demoApi.sellOut("SO-0024");
    await expect(mock.buyerApi.createOrder(input())).rejects.toMatchObject({
      code: "NOT_ENOUGH_LEFT",
      changes: [{ productId: "morning-glory", name: "Morning glory", wantedKg: 2, leftKg: 0 }],
    });
    expect(await left("cucumber")).toBe(39);
  });

  it("lets only one of two buyers take the last kg", async () => {
    const results = await Promise.allSettled([
      mock.buyerApi.createOrder(glory(22)),
      mock.buyerApi.createOrder(glory(22)),
    ]);
    expect(results.map((result) => result.status).sort()).toEqual(["fulfilled", "rejected"]);
  });

  it.each([
    ["a decimal", glory(1.5)],
    ["zero", glory(0)],
    ["a negative quantity", glory(-1)],
    ["no goods", input({ items: [] })],
    ["the same product twice", input({ items: [{ productId: "pumpkin", kg: 40 }, { productId: "pumpkin", kg: 40 }] })],
    ["a short phone number", input({ phone: "1234567" })],
    ["an unknown drop-off point", input({ dropoffPointId: "dp_9" })],
  ])("refuses %s", async (_, bad) => {
    await expect(mock.buyerApi.createOrder(bad)).rejects.toMatchObject({ code: "INVALID_ORDER" });
  });
});

it("rule 3: an unpaid order expires and the goods go back on sale", async () => {
  const { number } = await mock.buyerApi.createOrder(glory(2));
  time += 10 * MINUTE - 1;
  expect((await mock.buyerApi.getOrder(number)).status).toBe("pending_payment");
  time += 1;
  expect(await left()).toBe(22);
  expect((await mock.buyerApi.getOrder(number)).status).toBe("expired");
  expect((await mock.buyerApi.getOrders()).map((order) => order.number)).toEqual(["0131", "0098"]);
});

describe("rule 4: closing", () => {
  it("refuses new orders, but an earlier order can still be paid", async () => {
    time = atTime(time, 0, 14, 55);
    const { number } = await mock.buyerApi.createOrder(glory(2));
    time = atTime(time, 0, 15);
    await expect(mock.buyerApi.createOrder(glory(1))).rejects.toMatchObject({ code: "SALE_CLOSED" });
    await mock.buyerApi.startPayment(number);
    time += 3_000;
    expect((await mock.buyerApi.getOrder(number)).status).toBe("paid");
  });

  it("works the same when the presenter closes the sale", async () => {
    await mock.demoApi.closeSale("SO-0024");
    await expect(mock.buyerApi.createOrder(glory(1))).rejects.toMatchObject({ code: "SALE_CLOSED" });
    expect((await mock.buyerApi.getOpenSales()).map((sale) => sale.number)).toEqual(["SO-0025"]);
  });
});

it("rule 5: an order holds goods from one sale only", async () => {
  await expect(
    mock.buyerApi.createOrder(
      input({ saleNumber: "SO-0025", items: [{ productId: "cucumber", kg: 1 }, { productId: "eggplant", kg: 1 }] }),
    ),
  ).rejects.toMatchObject({ code: "INVALID_ORDER" });
  expect(await left("cucumber", "SO-0025")).toBe(40);
});

it("rule 6: paying twice has no extra effect", async () => {
  const { number } = await mock.buyerApi.createOrder(glory(2));
  await mock.buyerApi.startPayment(number);
  await mock.buyerApi.startPayment(number);
  time += 3_000;
  const paid = await mock.buyerApi.getOrder(number);
  expect(paid.status).toBe("paid");
  time += 60_000;
  await mock.buyerApi.startPayment(number);
  await mock.demoApi.paymentArrives();
  time += 60_000;
  expect(await mock.buyerApi.getOrder(number)).toEqual(paid);
  expect(await left()).toBe(20);
  const messages = (await mock.demoApi.getBotMessages()).filter((entry) => entry.order.number === number);
  expect(messages).toHaveLength(1);
});

describe("rule 7: status only moves forward", () => {
  it("follows the full path", async () => {
    await mock.buyerApi.createOrder(glory(2));
    const seen: (OrderStatus | undefined)[] = [];
    for (let i = 0; i < 5; i++) seen.push((await mock.demoApi.nextStatus())?.status);
    expect(seen).toEqual(["paid", "packing", "on_the_way", "ready_for_pickup", "collected"]);
  });

  it.each<[OrderStatus, OrderStatus]>([
    ["paid", "pending_payment"],
    ["packing", "paid"],
    ["ready_for_pickup", "on_the_way"],
    ["collected", "ready_for_pickup"],
    ["expired", "paid"],
    ["paid", "expired"],
    ["paid", "ready_for_pickup"],
  ])("refuses %s to %s", (from, to) => {
    expect(() => moveOrder({ status: from }, to)).toThrow("INVALID_STATUS");
  });
});

it("rule 8: the pickup token is random, and only given when the order is ready", async () => {
  const order = await mock.buyerApi.createOrder(glory(2));
  await mock.demoApi.paymentArrives();
  expect((await mock.buyerApi.getOrder(order.number)).pickupToken).toBeNull();
  const ready = await mock.demoApi.markReady();
  expect(ready?.pickupToken).toMatch(/^[0-9a-f]{32}$/);
  expect(ready?.pickupToken).not.toContain(order.number);
});

it("replaces data saved by an older version of the demo", async () => {
  const [key, saved] = [...data][0];
  data.set(key, saved.replace(/"version":\d+/, '"version":1').replaceAll(".webp", ".svg"));
  const sale = await mock.buyerApi.getSale("SO-0024");
  expect(sale.products[0].image).toBe("/products/morning-glory.webp");
});

it("replies in the buyer's language, even for orders made in the other one", async () => {
  await mock.buyerApi.createOrder(glory(2));
  locale = "km";
  const order = await mock.buyerApi.getOrder("0147");
  expect(order).toMatchObject({ saleName: "បន្លែចម្រុះ", items: [{ name: "ត្រកួន" }] });
  expect(order.dropoffPoint.name).toBe("ធនាគារជាតិនៃកម្ពុជា សែនសុខ");
  await expect(mock.buyerApi.createOrder(glory(50))).rejects.toMatchObject({ changes: [{ name: "ត្រកួន" }] });
});
