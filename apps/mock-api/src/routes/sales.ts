import type { DraftChange, DraftInput, PublishInput, Ref, SaleItemInput, SortingList } from "@agri/api";
import { Hono } from "hono";
import { requires } from "../auth";
import { isoDate } from "../clock";
import { Failure } from "../errors";
import { page, pageByNumber, readBody, type Env, type View } from "../request";
import {
  findPoint,
  findSale,
  move,
  partKg,
  partsOfSale,
  requireStatus,
  sum,
  type State,
  type StoredSale,
  type StoredSaleItem,
} from "../state";
import { closesAt, orderTotals, postPreview, saleDetail, saleOrders, saleSummary, sortingPoint } from "../views/sales";

// ---------- Closing (SRS 8.3) ----------

/**
 * Runs before every request, so nobody ever sees an open sale after its closing time.
 * It also stands in for the worker: a sale that was just opened is in the channel by the next request.
 */
export function closeDueSales(state: State): void {
  const now = state.clock.now();
  for (const sale of state.sales) {
    if (sale.channelPost === "pending") sale.channelPost = "sent";
    if (sale.status === "open" && closesAt(sale) <= now) closeSale(state, sale);
  }
}

/** Makes one delivery for each drop-off point. Also for the demo panel (MOCK-6), which closes a sale early. */
export function closeSale(state: State, sale: StoredSale): void {
  move("sale", sale, "closed");
  sale.version++;
  const packs = state.points.map(({ id }) => sum(partsOfSale(state, sale.number, id), ({ part }) => partKg(part)));
  state.points.forEach(({ id }, index) =>
    state.deliveries.push({
      saleNumber: sale.number,
      pointId: id,
      // Nothing comes to a point without orders.
      status: packs[index] > 0 ? "waiting_goods" : "skipped",
      expectedPacks: packs[index],
      receivedPacks: null,
      arrivedAt: null,
      arrivedBy: null,
      finishedAt: null,
      finishedBy: null,
      events: [],
    }),
  );
  if (packs.every((count) => count === 0)) move("sale", sale, "completed");
}

// ---------- Drafts ----------

const isTime = (value: unknown) => typeof value === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);

/** Also refuses a day that does not exist, such as 30 February. */
function isDate(value: unknown): boolean {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const time = Date.parse(value);
  return !Number.isNaN(time) && new Date(time).toISOString().startsWith(value);
}

function areItems(state: State, value: unknown, known: string[]): boolean {
  if (!Array.isArray(value) || value.length === 0 || value.length > 100) return false;
  const rows = value as Partial<DraftInput["items"][number] | null>[];
  // A hidden item cannot come into a sale. One that was already there may stay while the draft is changed.
  const exist = rows.every((row) => state.items.some(({ id, hidden }) => id === row?.itemId && (!hidden || known.includes(id))));
  const amounts = rows.every((row) => Number.isSafeInteger(row?.offeredKg) && row!.offeredKg! > 0);
  const prices = rows.every((row) => row?.pricePerKg === undefined || (Number.isSafeInteger(row.pricePerKg) && row.pricePerKg > 0));
  return exist && amounts && prices && new Set(rows.map((row) => row?.itemId)).size === rows.length;
}

const FIELDS = ["name", "provinceId", "sellingDate", "closingTime", "items"] as const satisfies (keyof DraftInput)[];

/** Every wrong field is in details.fields. A new draft needs all of them, and a change only has some. */
function checkDraft(state: State, input: DraftChange, sale?: StoredSale) {
  const rules: Record<keyof DraftInput, (value: unknown) => boolean> = {
    name: (value) => typeof value === "string" && value.trim() !== "" && value.length <= 100,
    provinceId: (value) => state.provinces.some(({ id }) => id === value),
    sellingDate: isDate,
    closingTime: isTime,
    items: (value) => areItems(state, value, sale?.items.map(({ itemId }) => itemId) ?? []),
  };
  const fields = FIELDS.filter((field) => (input[field] === undefined ? !sale : !rules[field](input[field])));
  if (fields.length > 0) throw new Failure("INVALID_INPUT", { fields });
}

/** A copy of the item as it is now. The copy in a draft is made again when the sale opens. */
function toSaleItem(state: State, sale: Pick<StoredSale, "number" | "items">, input: SaleItemInput): StoredSaleItem {
  const { itemId, offeredKg, pricePerKg: ownPrice } = input;
  const { name, photoKey, pricePerKg } = state.items.find(({ id }) => id === itemId)!;
  const id = sale.items.find((one) => one.itemId === itemId)?.id ?? `si_${sale.number}_${itemId}`;
  return { id, itemId, name, photoKey, pricePerKg: ownPrice ?? pricePerKg, ownPrice, offeredKg, orderedKg: 0 };
}

/** Leaving a field out keeps it. */
function changeDraft({ state, text }: View, sale: StoredSale, input: DraftChange) {
  checkDraft(state, input, sale);
  const { provinceId = sale.provinceId, sellingDate = sale.sellingDate, closingTime = sale.closingTime, items } = input;
  const name = input.name?.trim();
  // The form sends the name back as it was shown. When it is still the same, the other language stays too.
  if (name !== undefined && name !== text(sale.name)) sale.name = { km: name, en: name };
  Object.assign(sale, { provinceId, sellingDate, closingTime });
  if (items) sale.items = items.map((item) => toSaleItem(state, sale, item));
}

/** Someone may have changed the draft while it was open on another phone (SRS 8.1). */
function requireVersion(sale: StoredSale, version: unknown) {
  if (!Number.isInteger(version)) throw new Failure("INVALID_INPUT", { fields: ["version"] });
  if (version !== sale.version) throw new Failure("CHANGED", { version: sale.version });
}

/** Everything that stops a draft from opening, by the name of its field in DraftInput. */
function problems(state: State, sale: StoredSale): (keyof DraftInput)[] {
  const now = state.clock.now();
  const { sellingDate, items } = sale;
  const isToday = sellingDate === isoDate(now);
  const wrong = {
    // A sale opens only on its selling day (PRD question 6).
    sellingDate: !isToday,
    // On another day the time itself can be fine, so then only the day is wrong.
    closingTime: isToday && closesAt(sale) <= now,
    items: items.some(({ itemId }) => state.items.find(({ id }) => id === itemId)!.hidden),
  };
  return (Object.keys(wrong) as (keyof typeof wrong)[]).filter((field) => wrong[field]);
}

// ---------- Endpoints ----------

const saleNumber = (count: number) => `SO-${String(count).padStart(4, "0")}`;

const numberOf = ({ number }: StoredSale) => Number(number.slice(3));

const TABS: Record<string, StoredSale["status"][]> = {
  in_progress: ["draft", "open", "closed"],
  completed: ["completed"],
};

export const sales = new Hono<Env>()
  // A05. Newest first.
  .get("/sales", requires("SALES.VIEW"), (c) => {
    const tab = c.req.query("tab") ?? "in_progress";
    if (!Object.hasOwn(TABS, tab)) throw new Failure("INVALID_INPUT", { fields: ["tab"] });
    const some = c.var.state.sales.filter(({ status }) => TABS[tab].includes(status)).sort((a, b) => numberOf(b) - numberOf(a));
    const { rows, nextCursor } = pageByNumber(c, some, numberOf);
    return c.json({ sales: rows.map((sale) => saleSummary(c.var, sale)), nextCursor });
  })
  // A06
  .get("/sales/:number", requires("SALES.VIEW"), (c) =>
    c.json(saleDetail(c.var, findSale(c.var.state, c.req.param("number")))),
  )
  // A07
  .post("/sales", requires("SALES.CREATE"), async (c) => {
    const { state } = c.var;
    const input = await readBody<DraftInput>(c);
    checkDraft(state, input);
    const number = saleNumber(state.next.sale);
    const name = input.name.trim();
    const draft: StoredSale = {
      number,
      name: { km: name, en: name },
      provinceId: input.provinceId,
      status: "draft",
      sellingDate: input.sellingDate,
      closingTime: input.closingTime,
      version: 1,
      channelPost: null,
      items: input.items.map((item) => toSaleItem(state, { number, items: [] }, item)),
    };
    state.next.sale++;
    state.sales.push(draft);
    return c.json(saleDetail(c.var, draft), 201);
  })
  // A08. Without a version, so the last change wins. The app looks for other changes itself before it saves.
  .patch("/sales/:number", requires("SALES.EDIT"), async (c) => {
    const input = await readBody<DraftChange>(c);
    const sale = findSale(c.var.state, c.req.param("number"));
    requireStatus(sale, "draft");
    changeDraft(c.var, sale, input);
    sale.version++;
    return c.json(saleDetail(c.var, sale));
  })
  // A09
  .delete("/sales/:number", requires("SALES.EDIT"), (c) => {
    const { state } = c.var;
    const sale = findSale(state, c.req.param("number"));
    requireStatus(sale, "draft");
    state.sales.splice(state.sales.indexOf(sale), 1);
    return c.body(null, 204);
  })
  // A10
  .post("/sales/:number/publish", requires("SALES.PUBLISH"), async (c) => {
    const { state } = c.var;
    const { version } = await readBody<PublishInput>(c, ["version"]);
    const sale = findSale(state, c.req.param("number"));
    requireStatus(sale, "draft");
    requireVersion(sale, version);
    const fields = problems(state, sale);
    if (fields.length > 0) throw new Failure("INVALID_INPUT", { fields });
    // From here on, changing an item does not change this sale.
    sale.items = sale.items.map(({ itemId, offeredKg, ownPrice }) => toSaleItem(state, sale, { itemId, offeredKg, pricePerKg: ownPrice }));
    move("sale", sale, "open");
    sale.version++;
    sale.channelPost = "pending";
    return c.json(saleDetail(c.var, sale));
  })
  // A11. The new time is on the selling day, and later than now (PRD SALE-6).
  .patch("/sales/:number/closing-time", requires("SALES.SET_CLOSING"), async (c) => {
    const { state } = c.var;
    const { closingTime } = await readBody<{ closingTime: string }>(c, ["closingTime"]);
    const sale = findSale(state, c.req.param("number"));
    requireStatus(sale, "open");
    if (!isTime(closingTime) || closesAt({ ...sale, closingTime }) <= state.clock.now()) {
      throw new Failure("INVALID_INPUT", { fields: ["closingTime"] });
    }
    sale.closingTime = closingTime;
    sale.version++;
    return c.json(saleDetail(c.var, sale));
  })
  // A12
  .get("/sales/:number/order-totals", requires("ORDERS.VIEW"), (c) => {
    const sale = findSale(c.var.state, c.req.param("number"));
    requireStatus(sale, "open", "closed", "completed");
    return c.json(orderTotals(c.var, sale));
  })
  // A13
  .get("/sales/:number/orders", requires("ORDERS.VIEW"), (c) => {
    const sale = findSale(c.var.state, c.req.param("number"));
    requireStatus(sale, "open", "closed", "completed");
    const { rows, nextCursor } = page(c, saleOrders(c.var, sale), ({ orderNumber }) => Number(orderNumber));
    return c.json({ orders: rows, nextCursor });
  })
  // A14. Without a point it gives all of them.
  .get("/sales/:number/sorting-list", requires("ORDERS.VIEW"), (c) => {
    const { state } = c.var;
    const sale = findSale(state, c.req.param("number"));
    const pointId = c.req.query("pointId");
    if (pointId !== undefined) findPoint(state, pointId);
    requireStatus(sale, "closed", "completed");
    const points = state.points.filter(({ id }) => (pointId ?? id) === id).map(({ id }) => sortingPoint(c.var, sale, id));
    const list: SortingList = { points: points.filter(({ packs }) => packs > 0) };
    return c.json(list);
  })
  .get("/sales/:number/post-preview", requires("SALES.VIEW"), (c) =>
    c.json(postPreview(c.var, findSale(c.var.state, c.req.param("number")))),
  )
  .get("/provinces", requires("SALES.CREATE"), (c) =>
    c.json(c.var.state.provinces.map(({ id, name }): Ref => ({ id, name: c.var.text(name) }))),
  );
