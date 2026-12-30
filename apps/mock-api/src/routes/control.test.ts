import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { as, control, load, outcome, request, withMockServer } from "../testing";
import { arrive } from "./deliveries";
import { takePayment } from "./pickup";
import { closeSale } from "./sales";

// What these three do is tested with their own endpoints. Here it only matters that the panel calls them the right way.
vi.mock("./deliveries", async (original) => {
  const actual = await original<typeof import("./deliveries")>();
  return { ...actual, arrive: vi.fn(actual.arrive) };
});
vi.mock("./pickup", async (original) => {
  const actual = await original<typeof import("./pickup")>();
  return { ...actual, takePayment: vi.fn(actual.takePayment) };
});
vi.mock("./sales", async (original) => {
  const actual = await original<typeof import("./sales")>();
  return { ...actual, closeSale: vi.fn(actual.closeSale) };
});

withMockServer();
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: Date.parse("2026-12-28T09:00:00+07:00") });
  vi.clearAllMocks();
});
afterEach(() => vi.useRealTimers());

const { staff } = as("distributor");
const { buyer } = as("dara");
const get = async (path: string, locale = "en") => (await request(`/__mock/${path}`, { headers: { "Accept-Language": locale } })).json();
const press = async (path: string, body: unknown) => {
  const answer = await control(path, body);
  return { status: answer.status, body: await answer.json() };
};

describe("the channel", () => {
  it("has a post for every sale that was opened, newest first", async () => {
    await load("day1");
    const posts = await get("channel");
    expect(posts.map(({ number, isOpen }: { number: string; isOpen: boolean }) => [number, isOpen])).toEqual([
      ["SO-0032", true], ["SO-0031", true], ["SO-0030", false], ["SO-0029", false], ["SO-0027", false],
    ]);
    // The same as what buyers see in the app.
    expect(posts[1]).toEqual(await buyer.getSale("SO-0031"));
    expect(posts[0]).toMatchObject({
      name: "Cucumber and pumpkin",
      province: "Battambang",
      closesAt: "2026-12-28T09:00:00.000Z",
      pickupDate: "2026-12-29",
      items: [{ name: "Cucumber", pricePerKg: 2_600, offeredKg: 90 }, { name: "Pumpkin", pricePerKg: 2_100, offeredKg: 70 }],
    });
    expect((await get("channel", "km"))[0].name).toBe("ត្រសក់ និងល្ពៅ");
  });

  it("says when a sale is closed", async () => {
    await load("day1-closed");
    expect((await get("channel"))[1]).toMatchObject({ number: "SO-0031", isOpen: false });
    await load("empty");
    expect(await get("channel")).toEqual([]);
  });
});

describe("the bot", () => {
  it("sends one Ready message for each sale, and none for placing the order", async () => {
    await load("day1-closed");
    const about0147 = async () => (await get("bot")).filter(({ orderNumber }: { orderNumber: string }) => orderNumber === "0147");
    expect(await about0147()).toEqual([]);
    await load("day2-pickup");
    expect(await about0147()).toEqual([
      expect.objectContaining({
        id: "ready:op_0147_0032", type: "ready", at: "2026-12-29T05:10:00.000Z", orderNumber: "0147", buyerName: "Dara",
        saleNumber: "SO-0032", saleName: "Cucumber and pumpkin", amount: 6_800, kg: 3,
      }),
      expect.objectContaining({
        type: "ready", saleNumber: "SO-0031", amount: 15_500, kg: 5,
        dropoffPoint: expect.objectContaining({ id: "sen_sok", mapUrl: expect.any(String) }),
        lines: [
          { name: "Morning glory", kg: 2, photoUrl: expect.any(String) },
          { name: "Long beans", kg: 1, photoUrl: expect.any(String) },
          { name: "Cucumber", kg: 2, photoUrl: expect.any(String) },
        ],
      }),
    ]);
  });

  it("sends one Paid message for each payment, also when it covers two sales", async () => {
    await load("day2-finish");
    expect((await get("bot")).at(-1)).toEqual({
      id: "paid:pay_0147_1", type: "paid", at: "2026-12-29T07:20:00.000Z", orderNumber: "0147", buyerName: "Dara",
      amount: 22_300, kg: 8, method: "KHQR",
    });
  });

  it("shows nothing to a buyer who blocked it, and can show another buyer", async () => {
    await load("day2-pickup");
    expect(await get("bot?buyer=mealea")).toEqual([]);
    expect((await get("bot?buyer=sokun")).length).toBeGreaterThan(0);
    expect((await request("/__mock/bot?buyer=nobody")).status).toBe(404);
  });
});

describe("the demo panel", () => {
  it("closes a sale", async () => {
    await load("day1");
    expect(await press("close-sale", { saleNumber: "SO-0031" })).toMatchObject({ status: 200, body: { number: "SO-0031" } });
    expect(closeSale).toHaveBeenCalledExactlyOnceWith(expect.anything(), expect.objectContaining({ number: "SO-0031" }));
    expect(await press("close-sale", { saleNumber: "SO-0033" })).toMatchObject({ status: 409, body: { code: "INVALID_STATUS" } });
    expect(await press("close-sale", {})).toMatchObject({ status: 400, body: { details: { fields: ["saleNumber"] } } });
  });

  it("closes it at the time it is now", async () => {
    await load("day1"); // 11:40, and SO-0031 closes at 15:00.
    const closed = { closesAt: "2026-12-28T04:40:00.000Z", isOpen: false };
    expect((await press("close-sale", { saleNumber: "SO-0031" })).body).toMatchObject(closed);
    expect(await buyer.getSale("SO-0031")).toMatchObject(closed);
    // A refusal changes nothing.
    const draft = await staff.getSale("SO-0033");
    await press("close-sale", { saleNumber: "SO-0033" });
    expect(await staff.getSale("SO-0033")).toEqual(draft);
  });

  it("makes the post of a sale fail, and it stays that way", async () => {
    await load("day1");
    expect((await control("fail-post", { saleNumber: "SO-0031" })).status).toBe(204);
    for (let count = 0; count < 2; count++) expect((await staff.getSale("SO-0031")).channelPost).toBe("failed");
    expect((await staff.getSale("SO-0032")).channelPost).toBe("sent");
    // So it is not in the channel either.
    expect((await get("channel")).map(({ number }: { number: string }) => number)).not.toContain("SO-0031");
    expect(await press("fail-post", { saleNumber: "SO-0033" })).toMatchObject({ status: 409, body: { details: { status: "draft" } } });
    expect(await press("fail-post", {})).toMatchObject({ status: 400, body: { details: { fields: ["saleNumber"] } } });
  });

  it("sells out an item, and the numbers still add up", async () => {
    await load("day1");
    const before = await staff.getSale("SO-0032");
    expect((await press("sell-out", { saleNumber: "SO-0032", saleItemId: "si_8" })).body).toEqual({ saleItemId: "si_8", name: "ល្ពៅ" });
    const after = await staff.getSale("SO-0032");
    const left = before.items[1].offeredKg - before.items[1].orderedKg;
    expect((await buyer.getSale("SO-0032")).items.map(({ leftKg }) => leftKg > 0)).toEqual([true, false]);
    expect(after).toMatchObject({ orderedKg: before.orderedKg + left, orderCount: before.orderCount + 1, totalAmount: before.totalAmount + left * 2_100 });
    expect(after.points.reduce((kg, { orderedKg }) => kg + orderedKg, 0)).toBe(after.orderedKg);
    // The order is not one of Dara's.
    expect((await buyer.getOrders()).orders.map(({ number }) => number)).not.toContain("0147");
    expect(await staff.getSaleOrders("SO-0032", { limit: 1 })).toMatchObject({ orders: [{ orderNumber: "0147", kg: left }] });
  });

  it("sells out the first item that is left, until there is nothing", async () => {
    await load("day1");
    const next = async () => (await press("sell-out", { saleNumber: "SO-0032" })).body;
    expect([(await next()).saleItemId, (await next()).saleItemId, await next()]).toEqual(["si_7", "si_8", null]);
    expect(await press("sell-out", { saleNumber: "SO-0032", saleItemId: "si_1" })).toMatchObject({ status: 400 });
    expect(await press("sell-out", { saleNumber: "SO-0030" })).toMatchObject({ status: 409, body: { details: { status: "closed" } } });
  });

  it("makes goods arrive at one point, or at both", async () => {
    await load("day2");
    expect((await press("arrive", { saleNumber: "SO-0031", pointId: "sen_sok" })).body).toEqual({ buyersNotified: 29 });
    expect(arrive).toHaveBeenCalledExactlyOnceWith(expect.anything(), expect.objectContaining({ pointId: "sen_sok" }), 121, "Sokunthea");
    await load("day2");
    expect((await press("arrive", { saleNumber: "SO-0031" })).body).toEqual({ buyersNotified: 52 });
    // Nothing waits here any more.
    expect((await press("arrive", { saleNumber: "SO-0032" })).body).toEqual({ buyersNotified: 0 });
    await load("day1");
    expect(await press("arrive", { saleNumber: "SO-0031" })).toMatchObject({ status: 409, body: { details: { status: "open" } } });
    expect(await press("arrive", { saleNumber: "SO-0030", pointId: "moon" })).toMatchObject({ status: 404 });
  });

  it("takes the payment for what is ready", async () => {
    await load("day2");
    expect(await press("pay", { orderNumber: "0147", method: "KHQR" })).toMatchObject({ status: 200, body: { amount: 6_800, method: "KHQR" } });
    expect(takePayment).toHaveBeenCalledExactlyOnceWith(
      expect.anything(),
      expect.objectContaining({ number: "0147" }),
      { method: "KHQR", partIds: ["op_0147_0032"], by: "Sokunthea", key: expect.any(String) },
    );
    expect(await press("pay", { orderNumber: "0147", method: "CARD" })).toMatchObject({ status: 400 });
    await load("day1-closed");
    expect(await press("pay", { orderNumber: "0147" })).toMatchObject({ status: 409, body: { code: "NOT_READY" } });
  });

  it("leaves the rest of the API working", async () => {
    await load("day1");
    await press("sell-out", { saleNumber: "SO-0032" });
    expect(await outcome(staff.getSales({ tab: "in_progress" }))).toBe("ok");
  });
});
