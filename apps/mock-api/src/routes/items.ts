import type { ItemChange, ItemInput } from "@agri/api";
import { Hono } from "hono";
import { requires } from "../auth";
import { Failure } from "../errors";
import { hasPhoto, savePhoto } from "../photos";
import { pageByNumber, readBody, readFlag, type Env } from "../request";
import { findItem, type StoredItem } from "../state";
import { itemView } from "../views/items";

const isAboveZero = (value: unknown) => Number.isSafeInteger(value) && Number(value) > 0;
const isName = (value: unknown) => typeof value === "string" && value.trim() !== "" && value.length <= 100;

/** What each field may be (PRD ITEM-2). */
const RULES: Record<keyof ItemChange, (value: unknown, item?: StoredItem) => boolean> = {
  nameKm: isName,
  nameEn: (value) => value === null || isName(value),
  // The key that the item already has is fine too.
  photoKey: (value, item) => value === null || (typeof value === "string" && (value === item?.photoKey || hasPhoto(value))),
  pricePerKg: isAboveZero,
  usualKg: isAboveZero,
  hidden: (value) => typeof value === "boolean",
};

/** Every wrong field is in details.fields, so the form can show all errors at once. */
function check(input: ItemChange, { item, required = [] }: { item?: StoredItem; required?: (keyof ItemChange)[] }) {
  const fields = (Object.keys(RULES) as (keyof ItemChange)[]).filter((field) =>
    input[field] === undefined ? required.includes(field) : !RULES[field](input[field], item),
  );
  if (fields.length > 0) throw new Failure("INVALID_INPUT", { fields });
}

/** Takes only the fields that may change, so nobody can send another code or id. Null removes the photo or the English name. */
function change(item: StoredItem, { nameKm = item.name.km, nameEn = item.name.en, ...rest }: ItemChange) {
  const { photoKey = item.photoKey, pricePerKg = item.pricePerKg, usualKg = item.usualKg, hidden = item.hidden } = rest;
  Object.assign(item, { name: { km: nameKm.trim(), en: nameEn?.trim() ?? null }, photoKey, pricePerKg, usualKg, hidden });
}

const numberOf = ({ id }: StoredItem) => Number(id.slice(3));

export const items = new Hono<Env>()
  // A01. Newest first.
  .get("/items", requires("ITEMS.VIEW"), (c) => {
    const hidden = readFlag(c, "hidden");
    const search = c.req.query("search")?.trim().toLowerCase() ?? "";
    const some = c.var.state.items
      .filter((item) => (hidden ?? item.hidden) === item.hidden)
      .filter(({ code, name }) => [code, name.km, name.en ?? ""].some((text) => text.toLowerCase().includes(search)))
      .sort((a, b) => numberOf(b) - numberOf(a));
    const { rows, nextCursor } = pageByNumber(c, some, numberOf);
    return c.json({ items: rows.map(itemView), nextCursor });
  })
  // A02
  .post("/items", requires("ITEMS.CREATE"), async (c) => {
    const { state } = c.var;
    const input = await readBody<ItemInput>(c);
    check(input, { required: ["nameKm", "pricePerKg", "usualKg"] });
    const number = state.next.item++;
    const item: StoredItem = {
      id: `it_${number}`,
      code: `VEG-${String(number).padStart(3, "0")}`,
      name: { km: "", en: null },
      photoKey: null,
      pricePerKg: 0,
      usualKg: 0,
      hidden: false,
    };
    change(item, input);
    state.items.push(item);
    return c.json(itemView(item), 201);
  })
  // A03. A sale that is already open has its own copy of the name, photo and price, so it does not change.
  .patch("/items/:id", requires("ITEMS.EDIT"), async (c) => {
    const item = findItem(c.var.state, c.req.param("id"));
    const input = await readBody<ItemChange>(c);
    check(input, { item });
    change(item, input);
    return c.json(itemView(item));
  })
  // A04. photos.ts keeps the photo.
  .post("/uploads", requires(["ITEMS.CREATE", "ITEMS.EDIT"]), async (c) => {
    const { file } = await c.req.parseBody().catch(() => ({ file: undefined }));
    return c.json(await savePhoto(file), 201);
  });
