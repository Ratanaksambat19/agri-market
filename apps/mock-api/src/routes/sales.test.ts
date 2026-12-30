import type { DraftInput } from "@agri/api";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { realNow } from "../clock";
import { getSession } from "../sessions";
import { as, load, outcome, request, withMockServer } from "../testing";

withMockServer();
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: Date.parse("2026-12-28T09:00:00+07:00") });
  // The mock's time is 28 December, 11:40.
  return load("day1");
});
afterEach(() => vi.useRealTimers());

const HOUR = 60 * 60_000;

/** Moves the mock's time, which starts at 11:40, to this time in Cambodia. */
async function at(time: string, date = "2026-12-28", cookie?: string) {
  const target = Date.parse(`${date}T${time}:00+07:00`) - (2 * HOUR + 40 * 60_000);
  // In small steps, because a session that nobody uses for 3 hours starts again. This request closes no sale.
  while (realNow() < target) {
    vi.setSystemTime(Math.min(realNow() + 2 * HOUR, target));
    await request("/__mock", {}, cookie);
  }
}

const { staff } = as("distributor");
const { staff: khmer } = as("distributor", "km");
const { staff: both } = as("dropoff-both");
const { buyer } = as("dara");

const failure = (status: number, code: string, details: unknown) => expect.objectContaining({ status, code, details });
const wrong = (...fields: string[]) => failure(400, "INVALID_INPUT", { fields });
const inStatus = (status: string) => failure(409, "INVALID_STATUS", { status });

const FULL: DraftInput = {
  name: "Tomato sale",
  provinceId: "kandal",
  sellingDate: "2026-12-28",
  closingTime: "15:00",
  items: [{ itemId: "it_6", offeredKg: 45 }, { itemId: "it_1", offeredKg: 60 }],
};
const publish = async (input: DraftInput = FULL) => {
  const { number, version } = await staff.createDraft(input);
  return staff.publishSale(number, { version });
};
const numbers = async (group: "active" | "completed") => (await staff.getSales({ group })).items.map(({ number }) => number);

describe("a new draft", () => {
  it("is saved with the next number, also with nothing in it", async () => {
    const draft = await staff.createDraft({});
    expect(draft).toMatchObject({
      number: "SO-0034", name: "", province: null, status: "draft", sellingDate: null, pickupDate: null, closesAt: null,
      version: 1, items: [], channelPost: "none",
    });
    expect(await staff.getSale("SO-0034")).toEqual(draft);
    expect((await numbers("active"))[0]).toBe("SO-0034");
  });

  it("keeps everything that was sent", async () => {
    expect(await staff.createDraft(FULL)).toMatchObject({
      name: "Tomato sale",
      province: { id: "kandal", name: "Kandal" },
      sellingDate: "2026-12-28",
      pickupDate: "2026-12-29",
      closesAt: "2026-12-28T08:00:00.000Z",
      offeredKg: 105,
      items: [{ itemId: "it_6", name: "Tomato", offeredKg: 45, orderedKg: 0 }, { itemId: "it_1", pricePerKg: 3_000 }],
    });
  });

  it("is refused with every wrong field, and does not use up a number", async () => {
    const input = { name: 1, provinceId: "paris", sellingDate: "2026-02-30", closingTime: "25:00", items: [{ itemId: "it_1", offeredKg: 0 }] };
    await expect(staff.createDraft(input as never)).rejects.toEqual(wrong("name", "provinceId", "sellingDate", "closingTime", "items"));
    for (const items of [{}, [null], [{ itemId: "it_99", offeredKg: 1 }], [{ itemId: "it_1", offeredKg: 1.5 }], [...FULL.items!, FULL.items![0]]]) {
      await expect(staff.createDraft({ items } as never)).rejects.toEqual(wrong("items"));
    }
    expect((await staff.createDraft({})).number).toBe("SO-0034");
  });
});

describe("a changed draft", () => {
  it("keeps the fields that were not sent, and gets a new version", async () => {
    const before = await staff.getSale("SO-0033");
    const after = await staff.updateDraft("SO-0033", { closingTime: "14:00", version: 1 });
    expect(after).toEqual({ ...before, closesAt: "2026-12-28T07:00:00.000Z", version: 2 });
    expect(await staff.getSale("SO-0033")).toEqual(after);
  });

  it("can be emptied again", async () => {
    const empty = { name: "", provinceId: "", sellingDate: "", closingTime: "", items: [], version: 1 };
    expect(await staff.updateDraft("SO-0033", empty)).toMatchObject({ name: "", province: null, sellingDate: null, closesAt: null, items: [] });
  });

  it("keeps the id of an item that was already in it, and its name in the other language", async () => {
    const items = [{ itemId: "it_1", offeredKg: 5 }, { itemId: "it_2", offeredKg: 50 }];
    const sale = await staff.updateDraft("SO-0033", { name: "Long beans", items, version: 1 });
    expect(sale.items.map(({ id, offeredKg }) => [id, offeredKg])).toEqual([["si_SO-0033_it_1", 5], ["si_6", 50]]);
    expect((await khmer.getSale("SO-0033")).name).toBe("សណ្ដែកកួរ");
  });

  it("is refused with an old version, or without one, and stays the same", async () => {
    await staff.updateDraft("SO-0033", { name: "First", version: 1 });
    await expect(staff.updateDraft("SO-0033", { name: "Second", version: 1 })).rejects.toEqual(failure(409, "CHANGED", { version: 2 }));
    await expect(staff.updateDraft("SO-0033", { name: "Second" })).rejects.toEqual(wrong("version"));
    await expect(staff.updateDraft("SO-0033", { name: "Second", closingTime: "3 pm", version: 2 })).rejects.toEqual(wrong("closingTime"));
    expect(await staff.getSale("SO-0033")).toMatchObject({ name: "First", version: 2 });
  });

  it("can be deleted once, and its number is not used again", async () => {
    await staff.deleteDraft("SO-0033");
    expect(await numbers("active")).not.toContain("SO-0033");
    expect(await outcome(staff.getSale("SO-0033"))).toBe("404 NOT_FOUND");
    expect(await outcome(staff.deleteDraft("SO-0033"))).toBe("404 NOT_FOUND");
    expect((await staff.createDraft({})).number).toBe("SO-0034");
  });
});

describe("opening a draft", () => {
  it("names every missing field", async () => {
    const { number } = await staff.createDraft({});
    await expect(staff.publishSale(number, { version: 1 })).rejects.toEqual(
      wrong("name", "provinceId", "sellingDate", "closingTime", "items"),
    );
    await staff.updateDraft(number, { ...FULL, name: "  ", items: [], version: 1 });
    await expect(staff.publishSale(number, { version: 2 })).rejects.toEqual(wrong("name", "items"));
    expect(await staff.getSale(number)).toMatchObject({ status: "draft", version: 2 });
  });

  it.each([
    ["a closing time that has passed", { closingTime: "11:00" }, "closingTime"],
    ["a closing time that is now", { closingTime: "11:40" }, "closingTime"],
    ["a selling day that has passed", { sellingDate: "2026-12-27" }, "sellingDate"],
    ["a selling day that is still to come", { sellingDate: "2026-12-29", closingTime: "10:00" }, "sellingDate"],
  ])("is refused with %s", async (_name, input, field) => {
    await expect(publish({ ...FULL, ...input })).rejects.toEqual(wrong(field));
  });

  it("uses the day in Cambodia, not in UTC", async () => {
    // 01:00 on the 29th in Cambodia is still the 28th in UTC.
    await at("01:00", "2026-12-29");
    await expect(publish()).rejects.toEqual(wrong("sellingDate"));
    expect(await publish({ ...FULL, sellingDate: "2026-12-29" })).toMatchObject({ status: "open" });
  });

  it("is refused with an old version, even when fields are missing too", async () => {
    await staff.updateDraft("SO-0033", { name: "", version: 1 });
    await expect(staff.publishSale("SO-0033", { version: 1 })).rejects.toEqual(failure(409, "CHANGED", { version: 2 }));
    await expect(staff.publishSale("SO-0033", {} as never)).rejects.toEqual(wrong("version"));
  });

  it("shows the sale to buyers and posts it, once", async () => {
    expect(await publish()).toMatchObject({ number: "SO-0034", status: "open", shownStatus: "open", version: 2, channelPost: "pending" });
    expect(await staff.getSale("SO-0034")).toMatchObject({ channelPost: "posted" });
    expect(await buyer.getSale("SO-0034")).toMatchObject({ isOpen: true, province: "Kandal", items: [{ leftKg: 45 }, { leftKg: 60 }] });
    // It closes at the same time as SO-0031, so it comes after it.
    expect((await buyer.getSales()).map(({ number }) => number)).toEqual(["SO-0031", "SO-0034", "SO-0032"]);
    await expect(staff.publishSale("SO-0034", { version: 2 })).rejects.toEqual(inStatus("open"));
  });

  it("takes the price of this moment, and keeps it", async () => {
    // Straight in the state, because saving an item is another task.
    const headers = { Authorization: "Bearer distributor", "Content-Type": "application/json" };
    const send = (path: string, body: unknown) => request(`/api/v1/staff${path}`, { method: "POST", headers, body: JSON.stringify(body) }, "price");
    await send("/sales", FULL);
    const [, , , , , tomato] = getSession("price").state.items;
    tomato.pricePerKg = 4_400;
    expect(await (await send("/sales/SO-0034/publish", { version: 1 })).json()).toMatchObject({ items: [{ pricePerKg: 4_400 }, {}] });
    tomato.pricePerKg = 9_000;
    const sale = await request("/api/v1/staff/sales/SO-0034", { headers }, "price");
    expect(await sale.json()).toMatchObject({ items: [{ pricePerKg: 4_400 }, {}] });
  });
});

it("an open sale cannot be edited or deleted", async () => {
  await expect(staff.updateDraft("SO-0031", { name: "New", version: 2 })).rejects.toEqual(inStatus("open"));
  await expect(staff.deleteDraft("SO-0031")).rejects.toEqual(inStatus("open"));
  expect(await staff.getSale("SO-0031")).toMatchObject({ name: "Mixed vegetables", version: 2 });
});

describe("changing the closing time", () => {
  it("is saved, and buyers see it straight away", async () => {
    expect(await staff.setClosingTime("SO-0031", { closingTime: "16:30" })).toMatchObject({ closesAt: "2026-12-28T09:30:00.000Z", version: 3 });
    expect((await buyer.getSale("SO-0031")).closesAt).toBe("2026-12-28T09:30:00.000Z");
    await at("15:30");
    expect((await staff.getSale("SO-0031")).status).toBe("open");
    await at("16:30");
    expect((await staff.getSale("SO-0031")).status).toBe("closed");
  });

  it("is refused for a time that has passed, or that is not a time", async () => {
    for (const closingTime of ["11:40", "08:00", "24:00", "4 pm", 16 as never]) {
      await expect(staff.setClosingTime("SO-0031", { closingTime })).rejects.toEqual(wrong("closingTime"));
    }
    expect(await staff.setClosingTime("SO-0031", { closingTime: "11:41" })).toMatchObject({ status: "open" });
  });

  it("is refused for a draft, and for a sale that has just closed", async () => {
    await expect(staff.setClosingTime("SO-0033", { closingTime: "17:00" })).rejects.toEqual(inStatus("draft"));
    await at("15:00");
    await expect(staff.setClosingTime("SO-0031", { closingTime: "17:00" })).rejects.toEqual(inStatus("closed"));
  });
});

describe("closing", () => {
  it("happens by itself at the closing time, and makes the deliveries", async () => {
    await at("14:59");
    expect(await staff.getSale("SO-0031")).toMatchObject({ status: "open", version: 2 });
    expect((await both.getDeliveries()).some(({ saleNumber }) => saleNumber === "SO-0031")).toBe(false);
    await at("15:00");
    expect(await staff.getSale("SO-0031")).toMatchObject({
      status: "closed",
      shownStatus: "closed",
      version: 3,
      points: [{ status: "waiting_goods", buyers: 19 }, { status: "waiting_goods", buyers: 15 }],
    });
    const [first, second, ...more] = (await both.getDeliveries()).filter(({ saleNumber }) => saleNumber === "SO-0031");
    expect(first).toMatchObject({ status: "waiting_goods", receivedPacks: null, orders: 19, ordersPaid: 0 });
    expect(second).toMatchObject({ status: "waiting_goods", orders: 15 });
    expect(first.expectedPacks + second.expectedPacks).toBe(130);
    expect(more).toEqual([]);
    expect(await staff.getSortingList("SO-0031", { pointId: "sen_sok" })).toHaveLength(19);
    // The other sale is still open, and buyers see only that one.
    expect((await buyer.getSales()).map(({ number }) => number)).toEqual(["SO-0032"]);
    expect(await buyer.getSale("SO-0031")).toMatchObject({ isOpen: false });
  });

  it("happens in whichever request comes first, also a buyer's", async () => {
    await at("16:00");
    expect(await buyer.getSales()).toEqual([]);
    expect(await both.getDelivery("SO-0032", "sen_sok")).toMatchObject({ status: "waiting_goods" });
  });

  it("completes a sale without orders", async () => {
    await publish();
    await at("15:00");
    expect(await staff.getSale("SO-0034")).toMatchObject({
      status: "completed",
      shownStatus: "completed",
      points: [{ status: "skipped" }, { status: "skipped" }],
    });
    expect((await numbers("completed"))[0]).toBe("SO-0034");
    expect((await both.getDeliveries()).some(({ saleNumber }) => saleNumber === "SO-0034")).toBe(false);
  });

  it("skips a point without orders", async () => {
    const headers = { Authorization: "Bearer distributor" };
    const get = async (path: string) => (await request(`/api/v1/staff${path}`, { headers }, "skip")).json();
    await get("/me");
    const { state } = getSession("skip");
    // Only the orders for Sen Sok are left.
    state.orders = state.orders.filter(({ pointId }) => pointId === "sen_sok");
    await at("15:00", "2026-12-28", "skip");
    expect(await get("/sales/SO-0031")).toMatchObject({
      status: "closed",
      shownStatus: "closed",
      points: [{ status: "waiting_goods", buyers: 19 }, { status: "skipped", buyers: 0, packs: 0 }],
    });
    const rows = (await get("/deliveries")).filter(({ saleNumber }: { saleNumber: string }) => saleNumber === "SO-0031");
    expect(rows).toMatchObject([{ point: { id: "sen_sok" } }]);
  });
});

describe("the list", () => {
  it("gives one page at a time", async () => {
    for (let count = 0; count < 3; count++) await staff.createDraft({});
    const first = await staff.getSales({ group: "active", limit: 3 });
    expect(first.items.map(({ number }) => number)).toEqual(["SO-0036", "SO-0035", "SO-0034"]);
    expect(first.nextCursor).toBe("SO-0034");
    // A new sale at the top does not move the next page.
    await staff.createDraft({});
    const second = await staff.getSales({ group: "active", limit: 3, cursor: first.nextCursor });
    expect(second.items.map(({ number }) => number)).toEqual(["SO-0033", "SO-0032", "SO-0031"]);
    const third = await staff.getSales({ group: "active", limit: 3, cursor: second.nextCursor });
    expect(third).toMatchObject({ items: [{ number: "SO-0030" }], nextCursor: null });
  });

  it("goes on after a sale that has left it", async () => {
    // The last row of the page is a draft that gets deleted, then one that completes.
    const first = await staff.getSales({ group: "active", limit: 1 });
    await staff.deleteDraft("SO-0033");
    const next = await staff.getSales({ group: "active", limit: 1, cursor: first.nextCursor });
    expect(next).toMatchObject({ items: [{ number: "SO-0032" }], nextCursor: "SO-0032" });
    await publish();
    await at("15:00");
    expect((await staff.getSales({ group: "active", limit: 2, cursor: "SO-0034" })).items.map(({ number }) => number)).toEqual(["SO-0032", "SO-0031"]);
  });

  it("refuses a wrong group, limit or cursor", async () => {
    // Every object in JavaScript has the last two.
    for (const group of ["all", "constructor", "toString"]) await expect(staff.getSales({ group: group as never })).rejects.toEqual(wrong("group"));
    await expect(staff.getSales({ group: "active", limit: 0 })).rejects.toEqual(wrong("limit"));
    for (const cursor of ["SO-0099", "31"]) await expect(staff.getSales({ group: "active", cursor })).rejects.toEqual(wrong("cursor"));
  });
});
