import { uploadFile, type ItemInput } from "@agri/api";
import { beforeEach, describe, expect, it } from "vitest";
import { as, load, request, withMockServer } from "../testing";

withMockServer();
beforeEach(() => load("day1"));

const { staff } = as("distributor");
const { staff: khmer } = as("distributor", "km");
const { buyer } = as("dara");

const cabbage: ItemInput = { name: "Cabbage", pricePerKg: 1_500, usualKg: 30 };
const codes = async (includeHidden = false) => (await staff.getItems({ includeHidden })).map(({ code }) => code);
const wrong = (...fields: string[]) => expect.objectContaining({ status: 400, code: "INVALID_INPUT", details: { fields } });

describe("a new item", () => {
  it("shows in the list with the next code", async () => {
    const item = await staff.createItem(cabbage);
    expect(item).toEqual({ id: "it_7", code: "VEG-007", photoUrl: null, hidden: false, ...cabbage });
    expect((await staff.createItem({ ...cabbage, name: " Carrot " })).name).toBe("Carrot");
    expect((await staff.getItems()).slice(6)).toMatchObject([item, { code: "VEG-008", name: "Carrot" }]);
  });

  it("starts at VEG-001 when there are none", async () => {
    await load("empty");
    await staff.createItem(cabbage);
    expect(await codes()).toEqual(["VEG-001"]);
  });

  it("names every wrong field, and does not use up a code", async () => {
    await expect(staff.createItem({} as ItemInput)).rejects.toEqual(wrong("name", "pricePerKg", "usualKg"));
    await expect(staff.createItem({ name: " ", pricePerKg: 0, usualKg: 2.5 })).rejects.toEqual(wrong("name", "pricePerKg", "usualKg"));
    await expect(staff.createItem({ ...cabbage, pricePerKg: "1500" as never })).rejects.toEqual(wrong("pricePerKg"));
    await expect(staff.createItem({ ...cabbage, photoKey: "unknown" })).rejects.toEqual(wrong("photoKey"));
    expect(await codes()).toHaveLength(6);
    expect((await staff.createItem(cabbage)).code).toBe("VEG-007");
  });
});

describe("a changed item", () => {
  it("is saved, and only the fields that were sent change", async () => {
    const [before] = await staff.getItems();
    const after = await staff.updateItem("it_1", { pricePerKg: 3_200 });
    expect(after).toEqual({ ...before, pricePerKg: 3_200 });
    expect((await staff.getItems())[0]).toEqual(after);
  });

  it("keeps its code and id", async () => {
    await staff.updateItem("it_1", { code: "VEG-999", id: "it_9" } as object);
    expect((await staff.getItems())[0]).toMatchObject({ id: "it_1", code: "VEG-001" });
  });

  it("keeps its name in the other language, until the name really changes", async () => {
    await staff.updateItem("it_1", { name: "Morning glory", usualKg: 50 });
    expect((await khmer.getItems())[0]).toMatchObject({ name: "ត្រកួន", usualKg: 50 });
    await staff.updateItem("it_1", { name: "Water spinach" });
    expect((await khmer.getItems())[0].name).toBe("Water spinach");
  });

  it("is refused when a field is wrong, and nothing is saved", async () => {
    await expect(staff.updateItem("it_1", { pricePerKg: 5_000, usualKg: -1, hidden: "yes" as never })).rejects.toEqual(wrong("usualKg", "hidden"));
    await expect(staff.updateItem("it_1", { name: null as never })).rejects.toEqual(wrong("name"));
    expect((await staff.getItems())[0]).toMatchObject({ pricePerKg: 3_000, usualKg: 60 });
    await expect(staff.updateItem("it_99", {})).rejects.toMatchObject({ status: 404, code: "NOT_FOUND" });
  });

  it("does not change an open sale, but a draft follows it", async () => {
    await staff.updateItem("it_2", { name: "Beans", pricePerKg: 9_000, photoKey: null });
    const beans = { name: "Long beans", pricePerKg: 4_500, photoUrl: expect.any(String) };
    expect((await staff.getSale("SO-0031")).items[1]).toMatchObject(beans);
    expect((await buyer.getSale("SO-0031")).items[1]).toMatchObject(beans);
    expect((await staff.getSale("SO-0033")).items[0]).toMatchObject({ name: "Beans", pricePerKg: 9_000, photoUrl: null });
  });
});

it("a hidden item shows only with includeHidden, after the others, until it is shown again", async () => {
  expect(await staff.updateItem("it_2", { hidden: true })).toMatchObject({ hidden: true });
  const others = ["VEG-001", "VEG-003", "VEG-004", "VEG-005", "VEG-006"];
  expect(await codes()).toEqual(others);
  expect(await codes(true)).toEqual([...others, "VEG-002"]);
  await staff.updateItem("it_2", { hidden: false });
  expect((await codes())[1]).toBe("VEG-002");
});

it("an uploaded photo stays with the item", async () => {
  const photo = new Blob([new Uint8Array([1, 2, 3])], { type: "image/webp" });
  const { uploadUrl, photoKey } = await staff.createUpload({ contentType: "image/webp", size: photo.size });
  await expect(staff.createItem({ ...cabbage, photoKey })).rejects.toEqual(wrong("photoKey"));
  await uploadFile(uploadUrl, photo);
  await staff.createItem({ ...cabbage, photoKey });
  const { photoUrl } = (await staff.getItems())[6];
  expect((await (await request(photoUrl!)).arrayBuffer()).byteLength).toBe(3);
  await staff.updateItem("it_7", { photoKey: null });
  expect((await staff.getItems())[6].photoUrl).toBeNull();
});
