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
const numbers = async (tab: "in_progress" | "completed") => (await staff.getSales({ tab })).sales.map(({ number }) => number);

describe("a new draft", () => {
  it("is saved with the next number", async () => {
    const draft = await staff.createDraft(FULL);
    expect(draft).toMatchObject({ number: "SO-0034", status: "draft", version: 1, itemCount: 2, points: [], channelPost: null });
    expect(await staff.getSale("SO-0034")).toEqual(draft);
    expect((await numbers("in_progress"))[0]).toBe("SO-0034");
  });

  it("keeps everything that was sent", async () => {
    expect(await staff.createDraft(FULL)).toMatchObject({
      name: "Tomato sale",
      province: { id: "kandal", name: "Kandal" },
      sellingDate: "2026-12-28",
      pickupDate: "2026-12-29",
      closesAt: "2026-12-28T08:00:00.000Z",
      offeredKg: 105,
      items: [{ itemId: "it_6", nameKm: "ប៉េងប៉ោះ", nameEn: "Tomato", offeredKg: 45, orderedKg: 0, hidden: false }, { itemId: "it_1", pricePerKg: 3_000 }],
    });
  });

  it("is refused with every wrong field, and does not use up a number", async () => {
    const input = { name: 1, provinceId: "paris", sellingDate: "2026-02-30", closingTime: "25:00", items: [{ itemId: "it_1", offeredKg: 0 }] };
    await expect(staff.createDraft(input as never)).rejects.toEqual(wrong("name", "provinceId", "sellingDate", "closingTime", "items"));
    for (const items of [{}, [], [null], [{ itemId: "it_99", offeredKg: 1 }], [{ itemId: "it_1", offeredKg: 1.5 }], [...FULL.items, FULL.items[0]]]) {
      await expect(staff.createDraft({ ...FULL, items } as never)).rejects.toEqual(wrong("items"));
    }
    await expect(staff.createDraft({ ...FULL, name: "  " })).rejects.toEqual(wrong("name"));
    expect((await staff.createDraft(FULL)).number).toBe("SO-0034");
  });

  it("needs every field", async () => {
    await expect(staff.createDraft({} as never)).rejects.toEqual(wrong("name", "provinceId", "sellingDate", "closingTime", "items"));
    await expect(staff.createDraft({ name: "Tomato sale", items: FULL.items } as never)).rejects.toEqual(wrong("provinceId", "sellingDate", "closingTime"));
  });

  it("cannot have a hidden item", async () => {
    await staff.updateItem("it_6", { hidden: true });
    await expect(staff.createDraft(FULL)).rejects.toEqual(wrong("items"));
  });
});

describe("a changed draft", () => {
  it("keeps the fields that were not sent, and gets a new version", async () => {
    const before = await staff.getSale("SO-0033");
    const after = await staff.updateDraft("SO-0033", { closingTime: "14:00" });
    expect(after).toEqual({ ...before, closesAt: "2026-12-28T07:00:00.000Z", version: 2 });
    expect(await staff.getSale("SO-0033")).toEqual(after);
  });

  it("cannot have an empty field", async () => {
    const empty = { name: "", provinceId: "", sellingDate: "", closingTime: "", items: [] };
    await expect(staff.updateDraft("SO-0033", empty)).rejects.toEqual(wrong("name", "provinceId", "sellingDate", "closingTime", "items"));
  });

  it("says which of its items was hidden since, and keeps it until it is taken out", async () => {
    await staff.updateItem("it_2", { hidden: true });
    expect((await staff.getSale("SO-0033")).items).toMatchObject([{ itemId: "it_2", hidden: true }]);
    await expect(staff.publishSale("SO-0033", { version: 1 })).rejects.toEqual(wrong("items"));
    const items = [{ itemId: "it_2", offeredKg: 10 }, { itemId: "it_1", offeredKg: 5 }];
    expect((await staff.updateDraft("SO-0033", { items })).items.map(({ hidden }) => hidden)).toEqual([true, false]);
    await staff.updateDraft("SO-0033", { items: items.slice(1) });
    await expect(staff.updateDraft("SO-0033", { items })).rejects.toEqual(wrong("items"));
    expect(await staff.publishSale("SO-0033", { version: 3 })).toMatchObject({ status: "open" });
  });

  it("keeps the id of an item that was already in it, and its name in the other language", async () => {
    const items = [{ itemId: "it_1", offeredKg: 5 }, { itemId: "it_2", offeredKg: 50 }];
    const sale = await staff.updateDraft("SO-0033", { name: "Long beans", items });
    expect(sale.items.map(({ id, offeredKg }) => [id, offeredKg])).toEqual([["si_SO-0033_it_1", 5], ["si_6", 50]]);
    expect((await khmer.getSale("SO-0033")).name).toBe("សណ្ដែកកួរ");
  });

  it("stays the same when one of its fields is refused", async () => {
    await staff.updateDraft("SO-0033", { name: "First" });
    await expect(staff.updateDraft("SO-0033", { name: "Second", closingTime: "3 pm" })).rejects.toEqual(wrong("closingTime"));
    expect(await staff.getSale("SO-0033")).toMatchObject({ name: "First", version: 2 });
  });

  it("can be deleted once, and its number is not used again", async () => {
    await staff.deleteDraft("SO-0033");
    expect(await numbers("in_progress")).not.toContain("SO-0033");
    expect(await outcome(staff.getSale("SO-0033"))).toBe("404 NOT_FOUND");
    expect(await outcome(staff.deleteDraft("SO-0033"))).toBe("404 NOT_FOUND");
    expect((await staff.createDraft(FULL)).number).toBe("SO-0034");
  });
});

describe("opening a draft", () => {
  it("names every wrong field at once, and changes nothing", async () => {
    await staff.createDraft({ ...FULL, closingTime: "11:00" });
    await staff.updateItem("it_1", { hidden: true });
    await expect(staff.publishSale("SO-0034", { version: 1 })).rejects.toEqual(wrong("closingTime", "items"));
    expect(await staff.getSale("SO-0034")).toMatchObject({ status: "draft", version: 1 });
  });

  it("can first show the post, always in Khmer", async () => {
    const { html, button } = await staff.getPostPreview("SO-0033");
    expect(html).toContain("<b>សណ្ដែកកួរ</b>");
    expect(html).toContain("4,500 ៛");
    expect(button).toEqual(expect.any(String));
    expect((await staff.getPostPreview("SO-0029")).button).toBeNull();
    await staff.updateDraft("SO-0033", { name: "<i>A & B" });
    expect((await staff.getPostPreview("SO-0033")).html).toContain("<b>&lt;i&gt;A &amp; B</b>");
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

  it("is refused with an old version, even when a field is wrong too", async () => {
    await staff.updateDraft("SO-0033", { closingTime: "11:00" });
    await expect(staff.publishSale("SO-0033", { version: 1 })).rejects.toEqual(failure(409, "CHANGED", { version: 2 }));
    await expect(staff.publishSale("SO-0033", {} as never)).rejects.toEqual(wrong("version"));
  });

  it("shows the sale to buyers and posts it, once", async () => {
    expect(await publish()).toMatchObject({ number: "SO-0034", status: "open", version: 2, channelPost: "pending" });
    expect(await staff.getSale("SO-0034")).toMatchObject({ channelPost: "sent" });
    expect(await buyer.getSale("SO-0034")).toMatchObject({ isOpen: true, province: "Kandal", items: [{ leftKg: 45 }, { leftKg: 60 }] });
    // It closes at the same time as SO-0031, so it comes after it.
    expect((await buyer.getSales()).sales.map(({ number }) => number)).toEqual(["SO-0031", "SO-0034", "SO-0032"]);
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

it("a sale can have its own price, which the item does not change", async () => {
  const items = [{ itemId: "it_6", offeredKg: 45, pricePerKg: 3500 }, { itemId: "it_1", offeredKg: 60 }];
  const { number } = await staff.createDraft({ ...FULL, items });
  await staff.updateItem("it_6", { pricePerKg: 9000 });
  const { items: draft, version } = await staff.getSale(number);
  expect(draft.map((item) => item.pricePerKg)).toEqual([3500, 3000]);
  expect((await staff.getPostPreview(number)).html).toContain("3,500");
  expect((await staff.publishSale(number, { version })).items.map((item) => item.pricePerKg)).toEqual([3500, 3000]);
  // Without a price it follows the item again. 0 is not a price.
  const other = await staff.createDraft({ ...FULL, items });
  expect((await staff.updateDraft(other.number, { items: [{ itemId: "it_6", offeredKg: 45 }] })).items[0].pricePerKg).toBe(9000);
  await expect(staff.updateDraft(other.number, { items: [{ itemId: "it_6", offeredKg: 45, pricePerKg: 0 }] })).rejects.toEqual(wrong("items"));
});

it("an open sale cannot be edited or deleted", async () => {
  await expect(staff.updateDraft("SO-0031", { name: "New" })).rejects.toEqual(inStatus("open"));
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
    expect((await both.getDeliveries()).sales.some(({ saleNumber }) => saleNumber === "SO-0031")).toBe(false);
    await at("15:00");
    expect(await staff.getSale("SO-0031")).toMatchObject({
      status: "closed",
      version: 3,
      points: [{ id: "sen_sok", buyerCount: 19 }, { id: "phnom_penh", buyerCount: 15 }],
    });
    const { sales } = await both.getDeliveries();
    const [first, second, ...more] = sales.find(({ saleNumber }) => saleNumber === "SO-0031")!.deliveries;
    expect(first).toMatchObject({ status: "waiting_goods", receivedPacks: null, arrivedAt: null, orders: 19, buyers: 19, ordersCollected: 0 });
    expect(second).toMatchObject({ status: "waiting_goods", orders: 15 });
    expect(first.expectedPacks + second.expectedPacks).toBe(130);
    expect(more).toEqual([]);
    const { points } = await staff.getSortingList("SO-0031", { pointId: "sen_sok" });
    expect(points.map(({ id, buyers }) => [id, buyers.length])).toEqual([["sen_sok", 19]]);
    expect(points[0].packs).toBe(first.expectedPacks);
    expect(points[0].items.reduce((total, { packs }) => total + packs, 0)).toBe(first.expectedPacks);
    // Without a point it has them all.
    expect((await staff.getSortingList("SO-0031")).points.map(({ id, buyers }) => [id, buyers.length])).toEqual([["sen_sok", 19], ["phnom_penh", 15]]);
    // The other sale is still open, and buyers see only that one.
    expect((await buyer.getSales()).sales.map(({ number }) => number)).toEqual(["SO-0032"]);
    expect(await buyer.getSale("SO-0031")).toMatchObject({ isOpen: false });
  });

  it("happens in whichever request comes first, also a buyer's", async () => {
    await at("16:00");
    expect(await buyer.getSales()).toEqual({ sales: [] });
    expect(await both.getDelivery("SO-0032", "sen_sok")).toMatchObject({ status: "waiting_goods" });
  });

  it("completes a sale without orders", async () => {
    await publish();
    await at("15:00");
    expect(await staff.getSale("SO-0034")).toMatchObject({ status: "completed", points: [] });
    expect((await numbers("completed"))[0]).toBe("SO-0034");
    expect((await both.getDeliveries()).sales.some(({ saleNumber }) => saleNumber === "SO-0034")).toBe(false);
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
      points: [{ id: "sen_sok", buyerCount: 19 }],
    });
    const { sales } = await get("/deliveries");
    expect(sales.find(({ saleNumber }: { saleNumber: string }) => saleNumber === "SO-0031").deliveries).toMatchObject([{ point: { id: "sen_sok" } }]);
  });
});

describe("the list", () => {
  it("gives one page at a time", async () => {
    for (let count = 0; count < 3; count++) await staff.createDraft(FULL);
    const first = await staff.getSales({ tab: "in_progress", limit: 3 });
    expect(first.sales.map(({ number }) => number)).toEqual(["SO-0036", "SO-0035", "SO-0034"]);
    expect(first.nextCursor).toBe(34);
    // A new sale at the top does not move the next page.
    await staff.createDraft(FULL);
    const second = await staff.getSales({ tab: "in_progress", limit: 3, cursor: first.nextCursor });
    expect(second.sales.map(({ number }) => number)).toEqual(["SO-0033", "SO-0032", "SO-0031"]);
    const third = await staff.getSales({ tab: "in_progress", limit: 3, cursor: second.nextCursor });
    expect(third).toMatchObject({ sales: [{ number: "SO-0030" }], nextCursor: null });
  });

  it("goes on after a sale that has left it", async () => {
    // The last row of the page is a draft that gets deleted, then one that completes.
    const first = await staff.getSales({ tab: "in_progress", limit: 1 });
    await staff.deleteDraft("SO-0033");
    const next = await staff.getSales({ tab: "in_progress", limit: 1, cursor: first.nextCursor });
    expect(next).toMatchObject({ sales: [{ number: "SO-0032" }], nextCursor: 32 });
    await publish();
    await at("15:00");
    expect((await staff.getSales({ tab: "in_progress", limit: 2, cursor: 34 })).sales.map(({ number }) => number)).toEqual(["SO-0032", "SO-0031"]);
  });

  it("refuses a wrong tab, limit or cursor", async () => {
    // Every object in JavaScript has the last two.
    for (const tab of ["all", "constructor", "toString"]) await expect(staff.getSales({ tab: tab as never })).rejects.toEqual(wrong("tab"));
    await expect(staff.getSales({ tab: "in_progress", limit: 0 })).rejects.toEqual(wrong("limit"));
    for (const cursor of ["SO-0099" as never, -1, 1.5]) await expect(staff.getSales({ tab: "in_progress", cursor })).rejects.toEqual(wrong("cursor"));
  });
});
