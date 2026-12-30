import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getSession } from "./sessions";
import { as, load, outcome, request, withMockServer } from "./testing";

// Small rules that hold for more than one endpoint.

withMockServer();
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: Date.parse("2026-12-28T09:00:00+07:00") });
  return load("day1");
});
afterEach(() => vi.useRealTimers());

const { buyer: dara } = as("dara");
const { buyer: mealea } = as("mealea");
const { staff } = as("distributor");
const seconds = (count: number) => vi.setSystemTime(vi.getMockedSystemTime()!.getTime() + count * 1000);

describe("60 requests a minute for each buyer", () => {
  const send = async (count: number) => {
    const results = [];
    // Different endpoints, because they count together.
    for (let index = 0; index < count; index++) results.push(await outcome(index % 2 ? dara.getMe() : dara.getSales()));
    return new Set(results);
  };

  it("the next one has to wait until the first is a minute old", async () => {
    expect(await send(30)).toEqual(new Set(["ok"]));
    seconds(30);
    expect(await send(30)).toEqual(new Set(["ok"]));
    expect(await outcome(dara.getOrders())).toBe("429 TOO_MANY_REQUESTS");
    seconds(29);
    expect(await outcome(dara.getOrders())).toBe("429 TOO_MANY_REQUESTS");
    seconds(1);
    // Only the first 30 are a minute old.
    expect(await send(30)).toEqual(new Set(["ok"]));
    expect(await outcome(dara.getOrders())).toBe("429 TOO_MANY_REQUESTS");
  });

  it("does not count for another buyer, for staff, or after a reset", async () => {
    await send(60);
    expect(await outcome(dara.getMe())).toBe("429 TOO_MANY_REQUESTS");
    expect(await outcome(mealea.getMe())).toBe("ok");
    expect(await outcome(staff.getItems())).toBe("ok");
    await load("day1");
    expect(await outcome(dara.getMe())).toBe("ok");
  });
});

describe("the phone number in the profile", () => {
  it.each([
    ["012 345 678", "012345678"],
    ["+855 12\u00a0345 678", "+85512345678"],
  ])("is saved without spaces: %s", async (phone, saved) => {
    expect((await dara.updateMe({ phone })).phone).toBe(saved);
    expect((await dara.getMe()).phone).toBe(saved);
  });

  it("stays when only something else changes, and can be removed", async () => {
    expect((await dara.updateMe({ locale: "en" })).phone).toBe("+85512345678");
    expect((await dara.updateMe({ phone: null })).phone).toBeNull();
  });

  it.each(["", "1234567", "012+345678"])("is refused: '%s'", async (phone) => {
    await expect(dara.updateMe({ phone })).rejects.toMatchObject({ status: 400, details: { fields: ["phone"] } });
  });
});

it("orders of the same millisecond come newest first in the staff app too", async () => {
  const headers = { Authorization: "Bearer distributor" };
  const numbers = async () => {
    const answer = await request("/api/v1/staff/sales/SO-0031/orders?limit=50", { headers }, "ties");
    return (await answer.json()).orders.map(({ orderNumber }: { orderNumber: string }) => orderNumber);
  };
  const before = await numbers();
  for (const order of getSession("ties").state.orders) order.placedAt = 0;
  // The numbers of the sample orders follow the time they were placed.
  expect(await numbers()).toEqual(before);
});
