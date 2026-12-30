import type { ItemInput, UploadInput, UploadLink } from "@agri/api";
import { Hono } from "hono";
import { requires } from "../auth";
import { Failure } from "../errors";
import { createPhoto, hasPhoto, photoUrl } from "../photos";
import { readBody, type Env, type View } from "../request";
import { findItem, type StoredItem } from "../state";
import { itemView } from "../views/items";

const isAboveZero = (value: unknown) => Number.isSafeInteger(value) && Number(value) > 0;

/** What each field may be (PRD ITEM-2). */
const RULES: Record<keyof ItemInput, (value: unknown) => boolean> = {
  name: (value) => typeof value === "string" && value.trim() !== "",
  photoKey: (value) => value === null || (typeof value === "string" && hasPhoto(value)),
  pricePerKg: isAboveZero,
  usualKg: isAboveZero,
  hidden: (value) => typeof value === "boolean",
};

/** Every wrong field is in details.fields, so the form can show all errors at once. */
function check(input: Partial<ItemInput>, required: (keyof ItemInput)[] = []) {
  const fields = (Object.keys(RULES) as (keyof ItemInput)[]).filter((field) =>
    input[field] === undefined ? required.includes(field) : !RULES[field](input[field]),
  );
  if (fields.length > 0) throw new Failure("INVALID_INPUT", { fields });
}

/** Takes only the fields that may change, so nobody can send another code or id. */
function change({ text }: View, item: StoredItem, { name, photoKey, pricePerKg, usualKg, hidden }: Partial<ItemInput>) {
  const newName = name?.trim();
  // The form sends the name back in one language. When it is still the same, the other language stays too.
  if (newName !== undefined && newName !== text(item.name)) item.name = { km: newName, en: newName };
  // Null removes the photo. Leaving it out keeps the photo.
  if (photoKey !== undefined) item.photoUrl = photoKey && photoUrl(photoKey);
  item.pricePerKg = pricePerKg ?? item.pricePerKg;
  item.usualKg = usualKg ?? item.usualKg;
  item.hidden = hidden ?? item.hidden;
}

export const items = new Hono<Env>()
  // A01. Hidden ones last.
  .get("/items", requires("ITEMS.VIEW"), (c) => {
    const { state } = c.var;
    const visible = state.items.filter((item) => !item.hidden);
    const hidden = c.req.query("includeHidden") === "true" ? state.items.filter((item) => item.hidden) : [];
    return c.json([...visible, ...hidden].map((item) => itemView(c.var, item)));
  })
  // A02
  .post("/items", requires("ITEMS.CREATE"), async (c) => {
    const { state } = c.var;
    const input = await readBody<ItemInput>(c);
    check(input, ["name", "pricePerKg", "usualKg"]);
    const number = state.next.item++;
    const item: StoredItem = {
      id: `it_${number}`,
      code: `VEG-${String(number).padStart(3, "0")}`,
      name: { km: "", en: "" },
      photoUrl: null,
      pricePerKg: 0,
      usualKg: 0,
      hidden: false,
    };
    change(c.var, item, input);
    state.items.push(item);
    return c.json(itemView(c.var, item), 201);
  })
  // A03. A sale that is already open has its own copy of the name, photo and price, so it does not change.
  .patch("/items/:id", requires("ITEMS.EDIT"), async (c) => {
    const item = findItem(c.var.state, c.req.param("id"));
    const input = await readBody<Partial<ItemInput>>(c);
    check(input);
    change(c.var, item, input);
    return c.json(itemView(c.var, item));
  })
  // A04. photos.ts keeps the photo.
  .post("/uploads", requires(["ITEMS.CREATE", "ITEMS.EDIT"]), async (c) => {
    const link: UploadLink = createPhoto(await readBody<UploadInput>(c, ["contentType", "size"]));
    return c.json(link, 201);
  });
