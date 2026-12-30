import type { ItemInput } from "@agri/api";
import { beforeEach, describe, expect, it } from "vitest";
import { as, load, request, withMockServer } from "../testing";

withMockServer();
beforeEach(() => load("day1"));

const { staff } = as("distributor");
const { buyer } = as("dara");

const cabbage: ItemInput = { nameKm: "ស្ពៃក្ដោប", nameEn: "Cabbage", pricePerKg: 1_500, usualKg: 30 };
const list = async (query: Parameters<typeof staff.getItems>[0] = {}) => (await staff.getItems(query)).items;
const codes = async (query?: Parameters<typeof list>[0]) => (await list(query)).map(({ code }) => code);
/** The oldest of the sample items, so the last one. */
const glory = async () => (await list()).at(-1)!;
const wrong = (...fields: string[]) => expect.objectContaining({ status: 400, code: "INVALID_INPUT", details: { fields } });

describe("a new item", () => {
  it("shows in the list with the next code", async () => {
    const item = await staff.createItem(cabbage);
    expect(item).toEqual({ id: "it_7", code: "VEG-007", photoKey: null, photoUrl: null, hidden: false, ...cabbage });
    // The English name is not needed.
    const carrot = { nameKm: " ការ៉ុត ", pricePerKg: 1, usualKg: 1 };
    expect(await staff.createItem(carrot)).toMatchObject({ nameKm: "ការ៉ុត", nameEn: null });
    expect((await list()).slice(0, 2)).toMatchObject([{ code: "VEG-008", nameKm: "ការ៉ុត" }, item]);
  });

  it("starts at VEG-001 when there are none", async () => {
    await load("empty");
    await staff.createItem(cabbage);
    expect(await codes()).toEqual(["VEG-001"]);
  });

  it("names every wrong field, and does not use up a code", async () => {
    await expect(staff.createItem({} as ItemInput)).rejects.toEqual(wrong("nameKm", "pricePerKg", "usualKg"));
    await expect(staff.createItem({ nameKm: " ", pricePerKg: 0, usualKg: 2.5 })).rejects.toEqual(wrong("nameKm", "pricePerKg", "usualKg"));
    await expect(staff.createItem({ ...cabbage, pricePerKg: "1500" as never })).rejects.toEqual(wrong("pricePerKg"));
    await expect(staff.createItem({ ...cabbage, photoKey: "unknown" })).rejects.toEqual(wrong("photoKey"));
    expect(await codes()).toHaveLength(6);
    expect((await staff.createItem(cabbage)).code).toBe("VEG-007");
  });
});

describe("a changed item", () => {
  it("is saved, and only the fields that were sent change", async () => {
    const before = await glory();
    const after = await staff.updateItem("it_1", { pricePerKg: 3_200 });
    expect(after).toEqual({ ...before, pricePerKg: 3_200 });
    expect(await glory()).toEqual(after);
  });

  it("keeps its code and id", async () => {
    await staff.updateItem("it_1", { code: "VEG-999", id: "it_9" } as object);
    expect(await glory()).toMatchObject({ id: "it_1", code: "VEG-001" });
  });

  it("has a name in each language, and shows the Khmer one to buyers when there is no English one", async () => {
    await staff.updateItem("it_2", { nameEn: "Beans" });
    expect(await staff.getSale("SO-0033")).toMatchObject({ items: [{ nameKm: "សណ្ដែកកួរ", nameEn: "Beans" }] });
    await staff.updateItem("it_2", { nameEn: null });
    await staff.publishSale("SO-0033", { version: 1 });
    expect((await buyer.getSale("SO-0033")).items[0].name).toBe("សណ្ដែកកួរ");
  });

  it("can send back the photo it has", async () => {
    const { photoKey, photoUrl } = await glory();
    expect(await staff.updateItem("it_1", { photoKey, usualKg: 5 })).toMatchObject({ photoUrl, usualKg: 5 });
  });

  it("is refused when a field is wrong, and nothing is saved", async () => {
    await expect(staff.updateItem("it_1", { pricePerKg: 5_000, usualKg: -1, hidden: "yes" as never })).rejects.toEqual(wrong("usualKg", "hidden"));
    await expect(staff.updateItem("it_1", { nameKm: null as never })).rejects.toEqual(wrong("nameKm"));
    expect(await glory()).toMatchObject({ pricePerKg: 3_000, usualKg: 60 });
    await expect(staff.updateItem("it_99", {})).rejects.toMatchObject({ status: 404, code: "NOT_FOUND" });
  });

  it("does not change an open sale, but a draft follows it", async () => {
    await staff.updateItem("it_2", { nameEn: "Beans", pricePerKg: 9_000, photoKey: null });
    const beans = { pricePerKg: 4_500, photoUrl: expect.any(String) };
    expect((await staff.getSale("SO-0031")).items[1]).toMatchObject({ nameEn: "Long beans", ...beans });
    expect((await buyer.getSale("SO-0031")).items[1]).toMatchObject({ name: "Long beans", ...beans });
    expect((await staff.getSale("SO-0033")).items[0]).toMatchObject({ nameEn: "Beans", pricePerKg: 9_000, photoUrl: null });
  });
});

it("a hidden item is only left out when asked, until it is shown again", async () => {
  expect(await staff.updateItem("it_2", { hidden: true })).toMatchObject({ hidden: true });
  const others = ["VEG-006", "VEG-005", "VEG-004", "VEG-003", "VEG-001"];
  expect(await codes({ hidden: false })).toEqual(others);
  expect(await codes({ hidden: true })).toEqual(["VEG-002"]);
  expect(await codes()).toHaveLength(6);
  await staff.updateItem("it_2", { hidden: false });
  expect(await codes({ hidden: false })).toHaveLength(6);
  await expect(staff.getItems({ hidden: "no" as never })).rejects.toEqual(wrong("hidden"));
});

it("the list can be searched in both languages and by code, one page at a time", async () => {
  expect(await codes({ search: "BEAN" })).toEqual(["VEG-002"]);
  expect(await codes({ search: "ត្រប់" })).toEqual(["VEG-004"]);
  expect(await codes({ search: "veg-006" })).toEqual(["VEG-006"]);
  expect(await codes({ search: "potato" })).toEqual([]);
  const first = await staff.getItems({ limit: 4 });
  expect([first.items.length, first.nextCursor]).toEqual([4, 3]);
  expect(await staff.getItems({ limit: 4, cursor: first.nextCursor })).toMatchObject({ items: [{ id: "it_2" }, { id: "it_1" }], nextCursor: null });
});

it("an uploaded photo stays with the item", async () => {
  const { photoKey, photoUrl } = await staff.uploadPhoto(new Blob([new Uint8Array([1, 2, 3])], { type: "image/webp" }));
  expect(await staff.createItem({ ...cabbage, photoKey })).toMatchObject({ photoKey, photoUrl });
  expect((await (await request(photoUrl)).arrayBuffer()).byteLength).toBe(3);
  await staff.updateItem("it_7", { photoKey: null });
  expect((await list())[0]).toMatchObject({ id: "it_7", photoKey: null, photoUrl: null });
});
