import { newKey, type PlaceOrderInput } from "@agri/api";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getSession } from "../sessions";
import { findOrder } from "../state";
import { as, control, load, outcome, request, withMockServer } from "../testing";

// Placing an order (SRS 8.2) through the real API client.

withMockServer();
beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"], now: MORNING });
  // 11:40. SO-0031 closes at 15:00, and SO-0032 at 16:00.
  await load("day1");
});
afterEach(() => vi.useRealTimers());

const { buyer: dara } = as("dara");
const { buyer: mealea } = as("mealea");
const { staff } = as("distributor");

/** basket({ "SO-0031": { si_1: 2 } }) */
const basket = (sales: Record<string, Record<string, number>>, rest: Partial<PlaceOrderInput> = {}): PlaceOrderInput => ({
  dropoffPointId: "sen_sok",
  phone: "+85512345678",
  sales: Object.entries(sales).map(([saleNumber, items]) => ({
    saleNumber,
    items: Object.entries(items).map(([saleItemId, kg]) => ({ saleItemId, kg })),
  })),
  ...rest,
});
const SAMPLE = basket({ "SO-0031": { si_1: 2, si_2: 1, si_3: 2 }, "SO-0032": { si_7: 1, si_8: 2 } });

const left = async (saleNumber: string, saleItemId: string) =>
  (await dara.getSale(saleNumber)).items.find(({ id }) => id === saleItemId)!.leftKg;

const MORNING = Date.parse("2026-12-28T09:00:00+07:00");
/** Moves the mock's clock to this time today. Asks for something on the way, because a session nobody uses for 3 hours starts again. */
async function waitUntil(time: string) {
  const end = MORNING + Date.parse(`2026-12-28T${time}+07:00`) - Date.parse("2026-12-28T11:40:00+07:00");
  for (let now = vi.getMockedSystemTime()!.getTime(); now < end; now += 2 * 60 * 60_000) {
    vi.setSystemTime(now);
    await request("/__mock");
  }
  vi.setSystemTime(end);
}

const refused = (code: string, details?: unknown) => expect.objectContaining({ code, ...(details !== undefined && { details }) });

describe("one order over two sales", () => {
  it("is saved, takes the goods and shows in the staff app", async () => {
    const before = [await left("SO-0031", "si_1"), await left("SO-0032", "si_8")];
    const order = await dara.placeOrder(SAMPLE, newKey());
    expect(order).toMatchObject({
      number: "0147",
      status: "ordered",
      placedAt: "2026-12-28T04:40:00.000Z",
      dropoffPoint: { id: "sen_sok" },
      totalKg: 8,
      totalAmount: 22_300,
      readyKg: 0,
      readyAmount: 0,
      parts: [
        { saleNumber: "SO-0031", totalKg: 5, amount: 15_500, status: "ordered" },
        // The sale's own prices, not the prices of the items.
        { saleNumber: "SO-0032", totalKg: 3, amount: 6_800, status: "ordered" },
      ],
    });
    expect(await dara.getOrder("0147")).toEqual(order);
    expect((await dara.getOrders()).orders[0]).toEqual(order);
    expect([await left("SO-0031", "si_1"), await left("SO-0032", "si_8")]).toEqual([before[0] - 2, before[1] - 2]);

    expect(await staff.getSale("SO-0031")).toMatchObject({ orderedKg: 135, orderCount: 35, totalAmount: 414_500 });
    expect((await staff.getSaleOrders("SO-0032")).orders[0]).toMatchObject({ orderNumber: "0147", buyerName: "Dara", kg: 3, amount: 6_800 });
  });

  it("has no pickup code before something is ready", async () => {
    await dara.placeOrder(SAMPLE, newKey());
    expect(await outcome(dara.getPickupCode("0147"))).toBe("409 NOT_READY");
    // The one from yesterday is ready.
    expect(await dara.getPickupCode("0072")).toEqual({ token: "mock-pickup-0072", orderNumber: "0072", readyAmount: 3_000 });
  });

  it("ignores a price from the browser", async () => {
    const input = basket({ "SO-0031": { si_1: 1 } });
    Object.assign(input.sales[0].items[0], { pricePerKg: 1 });
    expect((await dara.placeOrder(input, newKey())).totalAmount).toBe(3_000);
  });
});

it("orders get the next numbers, and the newest comes first", async () => {
  const one = basket({ "SO-0031": { si_1: 1 } });
  const first = await dara.placeOrder(one, newKey());
  const second = await dara.placeOrder(one, newKey());
  expect([first.number, second.number]).toEqual(["0147", "0148"]);
  expect((await dara.getOrders()).orders.slice(0, 2).map(({ number }) => number)).toEqual(["0148", "0147"]);
});

describe("nothing is ordered", () => {
  /** Neither the order nor any of its goods. */
  const expectNothingOrdered = async (input: PlaceOrderInput, details: unknown) => {
    const sales = await Promise.all(["SO-0031", "SO-0032"].map((number) => staff.getOrderTotals(number)));
    const orders = await dara.getOrders();
    await expect(dara.placeOrder(input, newKey())).rejects.toEqual(refused("BASKET_CHANGED", details));
    expect(await Promise.all(["SO-0031", "SO-0032"].map((number) => staff.getOrderTotals(number)))).toEqual(sales);
    expect(await dara.getOrders()).toEqual(orders);
  };

  it("when an item has less left than the buyer wants", async () => {
    const leftKg = await left("SO-0032", "si_7");
    await expectNothingOrdered(basket({ "SO-0031": { si_1: 1 }, "SO-0032": { si_7: leftKg + 1 } }), {
      changes: [{ reason: "NOT_ENOUGH_LEFT", saleNumber: "SO-0032", saleItemId: "si_7", wantedKg: leftKg + 1, leftKg }],
    });
  });

  it("when one sale is closed and an item of another is sold out, and both are reported", async () => {
    await mealea.placeOrder(basket({ "SO-0032": { si_7: await left("SO-0032", "si_7") } }), newKey());
    await waitUntil("15:40:00");
    await expectNothingOrdered(SAMPLE, {
      changes: [
        // One change for the sale, not one for each item in it.
        { reason: "SALE_CLOSED", saleNumber: "SO-0031" },
        { reason: "NOT_ENOUGH_LEFT", saleNumber: "SO-0032", saleItemId: "si_7", wantedKg: 1, leftKg: 0 },
      ],
    });
  });

  it("does not use up an order number or the key", async () => {
    const key = newKey();
    const changed = basket({ "SO-0031": { si_1: 999 } });
    expect(await outcome(dara.placeOrder(changed, key))).toBe("409 BASKET_CHANGED");
    expect((await dara.placeOrder(SAMPLE, key)).number).toBe("0147");
  });
});

it("a sale closes at its closing time, to the second", async () => {
  const one = basket({ "SO-0031": { si_1: 1 } });
  await waitUntil("14:59:59");
  expect(await outcome(dara.placeOrder(one, newKey()))).toBe("ok");
  await waitUntil("15:00:00");
  await expect(dara.placeOrder(one, newKey())).rejects.toEqual(
    refused("BASKET_CHANGED", { changes: [{ reason: "SALE_CLOSED", saleNumber: "SO-0031" }] }),
  );
});

describe("the last kg", () => {
  it("goes to one of two buyers", async () => {
    const kg = await left("SO-0031", "si_1");
    await mealea.placeOrder(basket({ "SO-0031": { si_1: kg - 1 } }), newKey());
    const last = basket({ "SO-0031": { si_1: 1 } });
    const results = await Promise.all([dara, mealea].map((buyer) => outcome(buyer.placeOrder(last, newKey()))));
    expect(results.sort()).toEqual(["409 BASKET_CHANGED", "ok"]);
    expect(await left("SO-0031", "si_1")).toBe(0);
    await expect(dara.placeOrder(last, newKey())).rejects.toEqual(
      refused("BASKET_CHANGED", { changes: [{ reason: "NOT_ENOUGH_LEFT", saleNumber: "SO-0031", saleItemId: "si_1", wantedKg: 1, leftKg: 0 }] }),
    );
  });

  it("is never sold twice when many buyers order at once", async () => {
    const kg = await left("SO-0031", "si_1");
    await mealea.placeOrder(basket({ "SO-0031": { si_1: kg - 10 } }), newKey());
    const buyers = ["dara", "sokun", "davy", "tola", "malis"].map((name) => as(name).buyer);
    const one = basket({ "SO-0031": { si_1: 1 } });
    const results = await Promise.all(Array.from({ length: 50 }, (_, index) => outcome(buyers[index % 5].placeOrder(one, newKey()))));
    expect(results.filter((result) => result === "ok")).toHaveLength(10);
    expect(await left("SO-0031", "si_1")).toBe(0);
    expect((await staff.getOrderTotals("SO-0031")).items[0]).toMatchObject({ offeredKg: 60, orderedKg: 60 });
  });
});

describe("the same key", () => {
  const send = (input: PlaceOrderInput, key: string, token = "dara") =>
    request("/api/v1/buyer/orders", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Idempotency-Key": key },
      body: JSON.stringify(input),
    });

  it("gives the same order again, and takes the goods once", async () => {
    const before = await left("SO-0031", "si_1");
    // Sent twice at the same time, as after a lost connection.
    const answers = await Promise.all([send(SAMPLE, "k"), send(SAMPLE, "k")]);
    expect(answers.map(({ status }) => status).sort()).toEqual([200, 201]);
    const [first, second] = await Promise.all(answers.map((answer) => answer.json()));
    expect(second).toEqual(first);
    expect(await left("SO-0031", "si_1")).toBe(before - 2);
  });

  it("also with another basket, and after the sale has closed", async () => {
    await send(SAMPLE, "k");
    const other = await send(basket({ "SO-0031": { si_4: 1 } }), "k");
    expect([other.status, (await other.json()).totalKg]).toEqual([200, 8]);
    await waitUntil("19:00:00");
    const late = await send(SAMPLE, "k");
    expect([late.status, (await late.json()).number]).toEqual([200, "0147"]);
  });

  it("of another buyer is another order", async () => {
    await send(SAMPLE, "k");
    const answer = await send(SAMPLE, "k", "mealea");
    expect([answer.status, (await answer.json()).number]).toEqual([201, "0148"]);
  });
});

describe("a wrong basket", () => {
  const good = { "SO-0031": { si_1: 1 } };
  const [group] = basket(good).sales;
  const wrong = (sales: unknown) => basket(good, { sales: sales as PlaceOrderInput["sales"] });

  it.each<[string, PlaceOrderInput, string[]]>([
    ["unknown point", basket(good, { dropoffPointId: "nowhere" }), ["dropoffPointId"]],
    ["phone too short", basket(good, { phone: "1234567" }), ["phone"]],
    ["phone too long", basket(good, { phone: "1234567890123456" }), ["phone"]],
    ["phone with letters", basket(good, { phone: "01234567a" }), ["phone"]],
    ["phone with + in the middle", basket(good, { phone: "012+345678" }), ["phone"]],
    ["phone as a number", basket(good, { phone: 12_345_678 as unknown as string }), ["phone"]],
    ["everything", basket({}, { dropoffPointId: "", phone: "" }), ["dropoffPointId", "phone", "sales"]],
    ["no sales", basket({}), ["sales"]],
    ["a sale with no goods", basket({ "SO-0031": {} }), ["sales"]],
    ["half a kg", basket({ "SO-0031": { si_1: 1.5 } }), ["sales"]],
    ["0 kg", basket({ "SO-0031": { si_1: 0 } }), ["sales"]],
    ["less than 0 kg", basket({ "SO-0031": { si_1: -1 } }), ["sales"]],
    ["an item of another sale", basket({ "SO-0031": { si_7: 1 } }), ["sales"]],
    ["an unknown sale", basket({ "SO-9999": { si_1: 1 } }), ["sales"]],
    ["a draft", basket({ "SO-0033": { si_6: 1 } }), ["sales"]],
    // Otherwise each would pass the check for the kg left by itself.
    ["the same sale twice", wrong([group, group]), ["sales"]],
    ["the same item twice", wrong([{ ...group, items: [...group.items, ...group.items] }]), ["sales"]],
    ["not a list", wrong("SO-0031"), ["sales"]],
    ["empty rows", wrong([null]), ["sales"]],
    ["empty items", wrong([{ ...group, items: [null] }]), ["sales"]],
  ])("is refused with the names of the fields: %s", async (_name, input, fields) => {
    await expect(dara.placeOrder(input, newKey())).rejects.toEqual(refused("INVALID_INPUT", { fields }));
  });

  // The only place that shows an order's phone number is the staff app, after a failed message. So this looks at the state.
  it.each([
    ["012 345 678", "012345678"],
    ["+855 12 345 678", "+85512345678"],
    ["12345678", "12345678"],
  ])("this phone number is fine, and is saved without spaces: %s", async (phone, saved) => {
    await control("reset", { scenario: "day1" }, "phone");
    const answer = await request(
      "/api/v1/buyer/orders",
      { method: "POST", headers: { Authorization: "Bearer dara", "Idempotency-Key": "k" }, body: JSON.stringify(basket(good, { phone })) },
      "phone",
    );
    expect(answer.status).toBe(201);
    expect(findOrder(getSession("phone").state, "0147").phone).toBe(saved);
  });
});

it("the eleventh order in a minute has to wait", async () => {
  const wrong = basket({ "SO-0031": { si_1: 999 } });
  for (let count = 0; count < 10; count++) expect(await outcome(dara.placeOrder(wrong, newKey()))).toBe("409 BASKET_CHANGED");
  expect(await outcome(dara.placeOrder(SAMPLE, newKey()))).toBe("429 TOO_MANY_REQUESTS");
  // Only for this buyer, and only for orders.
  expect(await outcome(mealea.placeOrder(SAMPLE, newKey()))).toBe("ok");
  expect(await outcome(dara.getOrders())).toBe("ok");
  await waitUntil("11:41:00");
  expect(await outcome(dara.placeOrder(SAMPLE, newKey()))).toBe("ok");
});
