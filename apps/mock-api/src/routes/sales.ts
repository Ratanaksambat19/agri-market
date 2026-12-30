import type { DraftInput, Ref, SaleSummary } from "@agri/api";
import { Hono } from "hono";
import { requires } from "../auth";
import { isoDate } from "../clock";
import { Failure } from "../errors";
import { page, readBody, type Env, type View } from "../request";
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
import { closesAt, orderTotals, saleDetail, saleOrders, saleSummary, sortingList } from "../views/sales";

// ---------- Closing (SRS 8.3) ----------

/**
 * Runs before every request, so nobody ever sees an open sale after its closing time.
 * It also stands in for the worker: a sale that was just opened is in the channel by the next request.
 */
export function closeDueSales(state: State): void {
  const now = state.clock.now();
  for (const sale of state.sales) {
    if (sale.channelPost === "pending") sale.channelPost = "posted";
    if (sale.status === "open" && closesAt(sale)! <= now) closeSale(state, sale);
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

function areItems(state: State, value: unknown): boolean {
  if (!Array.isArray(value)) return false;
  const rows = value as Partial<NonNullable<DraftInput["items"]>[number] | null>[];
  const known = rows.every((row) => state.items.some(({ id }) => id === row?.itemId));
  const amounts = rows.every((row) => Number.isSafeInteger(row?.offeredKg) && row!.offeredKg! > 0);
  return known && amounts && new Set(rows.map((row) => row?.itemId)).size === rows.length;
}

/** A field may be missing or empty in a draft. What is there must be right. */
function checkDraft(state: State, input: DraftInput) {
  const rules: Record<Exclude<keyof DraftInput, "version">, (value: unknown) => boolean> = {
    name: (value) => typeof value === "string",
    provinceId: (value) => value === "" || state.provinces.some(({ id }) => id === value),
    sellingDate: (value) => value === "" || isDate(value),
    closingTime: (value) => value === "" || isTime(value),
    items: (value) => areItems(state, value),
  };
  const fields = (Object.keys(rules) as (keyof typeof rules)[]).filter(
    (field) => input[field] !== undefined && !rules[field](input[field]),
  );
  if (fields.length > 0) throw new Failure("INVALID_INPUT", { fields });
}

/** A copy of the item as it is now. The copy in a draft is made again when the sale opens. */
function toSaleItem(state: State, sale: StoredSale, itemId: string, offeredKg: number): StoredSaleItem {
  const { name, photoUrl, pricePerKg } = state.items.find(({ id }) => id === itemId)!;
  const id = sale.items.find((one) => one.itemId === itemId)?.id ?? `si_${sale.number}_${itemId}`;
  return { id, itemId, name, photoUrl, pricePerKg, offeredKg, orderedKg: 0 };
}

/** Leaving a field out keeps it. Sending "" empties it. */
function changeDraft({ state, text }: View, sale: StoredSale, input: DraftInput) {
  checkDraft(state, input);
  const { provinceId = sale.provinceId, sellingDate = sale.sellingDate, closingTime = sale.closingTime, items } = input;
  const name = input.name?.trim();
  // The form sends the name back in one language. When it is still the same, the other language stays too.
  if (name !== undefined && name !== text(sale.name)) sale.name = { km: name, en: name };
  sale.provinceId = provinceId || null;
  sale.sellingDate = sellingDate || null;
  sale.closingTime = closingTime || null;
  if (items) sale.items = items.map(({ itemId, offeredKg }) => toSaleItem(state, sale, itemId, offeredKg));
}

/** Someone may have changed the draft while it was open on another phone (SRS 8.1). */
function requireVersion(sale: StoredSale, version: unknown) {
  if (!Number.isInteger(version)) throw new Failure("INVALID_INPUT", { fields: ["version"] });
  if (version !== sale.version) throw new Failure("CHANGED", { version: sale.version });
}

/** Everything that stops a draft from opening, by the name of its field in DraftInput. */
function problems(state: State, sale: StoredSale): (keyof DraftInput)[] {
  const now = state.clock.now();
  const { name, provinceId, sellingDate, closingTime, items } = sale;
  const closing = closesAt(sale);
  const isToday = sellingDate === isoDate(now);
  const wrong = {
    name: !name.km,
    provinceId: !provinceId,
    // A sale opens only on its selling day (PRD question 6).
    sellingDate: !isToday,
    // On another day the time itself can be fine, so then only the day is wrong.
    closingTime: !closingTime || (isToday && closing! <= now),
    items: items.length === 0,
  };
  return (Object.keys(wrong) as (keyof typeof wrong)[]).filter((field) => wrong[field]);
}

// ---------- Endpoints ----------

const saleNumber = (count: number) => `SO-${String(count).padStart(4, "0")}`;

/** True for every number a sale has or had, also a deleted draft. */
const wasUsed = (state: State, number: string) =>
  /^SO-\d{4,}$/.test(number) && Number(number.slice(3)) < state.next.sale;

const GROUPS: Record<string, SaleSummary["status"][]> = {
  active: ["draft", "open", "closed"],
  completed: ["completed"],
};

export const sales = new Hono<Env>()
  // A05. Newest first. The last row of a page may be gone when the next page is asked for: a draft can be deleted, and
  // a sale can complete. So its number stays in the list while the page is worked out, and scrolling goes on after it.
  .get("/sales", requires("SALES.VIEW"), (c) => {
    const group = c.req.query("group") ?? "active";
    if (!Object.hasOwn(GROUPS, group)) throw new Failure("INVALID_INPUT", { fields: ["group"] });
    const statuses = GROUPS[group];
    const { state } = c.var;
    const cursor = c.req.query("cursor");
    const numbers = state.sales
      .filter(({ status, number }) => statuses.includes(status) && number !== cursor)
      .map(({ number }) => number);
    if (cursor !== undefined && wasUsed(state, cursor)) numbers.push(cursor);
    const { items, nextCursor } = page(c, numbers.sort().reverse(), (number) => number);
    return c.json({ items: items.map((number) => saleSummary(c.var, findSale(state, number))), nextCursor });
  })
  // A06
  .get("/sales/:number", requires("SALES.VIEW"), (c) =>
    c.json(saleDetail(c.var, findSale(c.var.state, c.req.param("number")))),
  )
  // A07
  .post("/sales", requires("SALES.CREATE"), async (c) => {
    const { state } = c.var;
    const input = await readBody<DraftInput>(c);
    const draft: StoredSale = {
      number: saleNumber(state.next.sale),
      name: { km: "", en: "" },
      provinceId: null,
      status: "draft",
      sellingDate: null,
      closingTime: null,
      version: 1,
      channelPost: "none",
      items: [],
    };
    changeDraft(c.var, draft, input);
    state.next.sale++;
    state.sales.push(draft);
    return c.json(saleDetail(c.var, draft), 201);
  })
  // A08
  .patch("/sales/:number", requires("SALES.EDIT"), async (c) => {
    const input = await readBody<DraftInput>(c);
    const sale = findSale(c.var.state, c.req.param("number"));
    requireStatus(sale, "draft");
    requireVersion(sale, input.version);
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
    const { version } = await readBody<{ version: number }>(c, ["version"]);
    const sale = findSale(state, c.req.param("number"));
    requireStatus(sale, "draft");
    requireVersion(sale, version);
    const fields = problems(state, sale);
    if (fields.length > 0) throw new Failure("INVALID_INPUT", { fields });
    // From here on, changing an item does not change this sale.
    sale.items = sale.items.map(({ itemId, offeredKg }) => toSaleItem(state, sale, itemId, offeredKg));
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
    if (!isTime(closingTime) || closesAt({ ...sale, closingTime })! <= state.clock.now()) {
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
    return c.json(page(c, saleOrders(c.var, sale), ({ orderNumber }) => orderNumber));
  })
  // A14
  .get("/sales/:number/sorting-list", requires("ORDERS.VIEW"), (c) => {
    const sale = findSale(c.var.state, c.req.param("number"));
    const pointId = c.req.query("pointId");
    if (!pointId) throw new Failure("INVALID_INPUT", { fields: ["pointId"] });
    findPoint(c.var.state, pointId);
    requireStatus(sale, "closed", "completed");
    return c.json(sortingList(c.var, sale, pointId));
  })
  // A25
  .get("/provinces", requires("SALES.CREATE"), (c) =>
    c.json(c.var.state.provinces.map(({ id, name }): Ref => ({ id, name: c.var.text(name) }))),
  );
