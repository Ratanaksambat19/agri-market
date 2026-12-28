import type { ItemInput, UploadInput, UploadLink } from "@agri/api";
import { Hono } from "hono";
import { requires } from "../auth";
import { Failure } from "../errors";
import { createPhoto, hasPhoto, photoUrl } from "../photos";
import { readBody, type Env } from "../request";
import { findItem, type StoredItem } from "../state";
import { itemView } from "../views/items";

// MOCK-1: save the item here. Until then the answers are right, but the list stays the same.

/** The item with the changes. It does not touch the saved one. */
function withInput(item: StoredItem, { name, photoKey, ...rest }: Partial<ItemInput>): StoredItem {
  if (photoKey && !hasPhoto(photoKey)) throw new Failure("INVALID_INPUT", { fields: ["photoKey"] });
  return {
    ...item,
    ...rest,
    name: name === undefined ? item.name : { km: name, en: name },
    // Null removes the photo. Leaving it out keeps the photo.
    photoUrl: photoKey === undefined ? item.photoUrl : photoKey && photoUrl(photoKey),
  };
}

export const items = new Hono<Env>()
  // A01
  .get("/items", requires("ITEMS.VIEW"), (c) => {
    const { state } = c.var;
    const visible = state.items.filter((item) => !item.hidden);
    const hidden = c.req.query("includeHidden") === "true" ? state.items.filter((item) => item.hidden) : [];
    return c.json([...visible, ...hidden].map((item) => itemView(c.var, item)));
  })
  // A02
  .post("/items", requires("ITEMS.CREATE"), async (c) => {
    const input = await readBody<ItemInput>(c, ["name", "pricePerKg", "usualKg"]);
    const number = c.var.state.next.item;
    const item: StoredItem = {
      id: `it_${number}`,
      code: `VEG-${String(number).padStart(3, "0")}`,
      name: { km: "", en: "" },
      photoUrl: null,
      pricePerKg: 0,
      usualKg: 0,
      hidden: false,
    };
    return c.json(itemView(c.var, withInput(item, input)), 201);
  })
  // A03
  .patch("/items/:id", requires("ITEMS.EDIT"), async (c) => {
    const item = findItem(c.var.state, c.req.param("id"));
    return c.json(itemView(c.var, withInput(item, await readBody<Partial<ItemInput>>(c))));
  })
  // A04. photos.ts keeps the photo.
  .post("/uploads", requires(["ITEMS.CREATE", "ITEMS.EDIT"]), async (c) => {
    const link: UploadLink = createPhoto(await readBody<UploadInput>(c, ["contentType", "size"]));
    return c.json(link, 201);
  });
