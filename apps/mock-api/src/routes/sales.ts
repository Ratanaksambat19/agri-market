import type { DraftInput, Ref, SaleSummary } from "@agri/api";
import { Hono } from "hono";
import { requires } from "../auth";
import { Failure } from "../errors";
import { page, readBody, type Env } from "../request";
import { findItem, findPoint, findSale, requireStatus, type State, type StoredSale } from "../state";
import { orderTotals, saleDetail, saleOrders, saleSummary, sortingList } from "../views/sales";

// MOCK-2: save the changes here. Until then the answers are right, but the sales stay the same.

/** Runs before every request. MOCK-2: close each open sale whose closing time has passed, with closeSale. */
export function closeDueSales(state: State): void {
  void state;
}

/** Also for the demo panel (MOCK-6). MOCK-2: close the sale and make its deliveries (SRS 8.3). */
export function closeSale(state: State, sale: StoredSale): void {
  void state;
  requireStatus(sale, "open");
}

/** The draft with the changes. It does not touch the saved one. */
function withInput(state: State, sale: StoredSale, input: DraftInput): StoredSale {
  if (input.closingTime && !isTime(input.closingTime)) throw new Failure("INVALID_INPUT", { fields: ["closingTime"] });
  return {
    ...sale,
    name: input.name === undefined ? sale.name : { km: input.name, en: input.name },
    provinceId: input.provinceId ?? sale.provinceId,
    sellingDate: input.sellingDate ?? sale.sellingDate,
    closingTime: input.closingTime ?? sale.closingTime,
    items:
      input.items?.map(({ itemId, offeredKg }) => {
        const { name, photoUrl, pricePerKg } = findItem(state, itemId);
        return { id: `si_${sale.number}_${itemId}`, itemId, name, photoUrl, pricePerKg, offeredKg, orderedKg: 0 };
      }) ?? sale.items,
  };
}

const isTime = (value: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(value);

const GROUPS: Record<string, SaleSummary["status"][]> = {
  active: ["draft", "open", "closed"],
  completed: ["completed"],
};

export const sales = new Hono<Env>()
  // A05. Newest first.
  .get("/sales", requires("SALES.VIEW"), (c) => {
    const statuses = GROUPS[c.req.query("group") ?? "active"];
    if (!statuses) throw new Failure("INVALID_INPUT", { fields: ["group"] });
    const rows = c.var.state.sales
      .filter(({ status }) => statuses.includes(status))
      .sort((a, b) => b.number.localeCompare(a.number))
      .map((sale) => saleSummary(c.var, sale));
    return c.json(page(c, rows, ({ number }) => number));
  })
  // A06
  .get("/sales/:number", requires("SALES.VIEW"), (c) =>
    c.json(saleDetail(c.var, findSale(c.var.state, c.req.param("number")))),
  )
  // A07
  .post("/sales", requires("SALES.CREATE"), async (c) => {
    const { state } = c.var;
    const draft: StoredSale = {
      number: `SO-${String(state.next.sale).padStart(4, "0")}`,
      name: { km: "", en: "" },
      provinceId: null,
      status: "draft",
      sellingDate: null,
      closingTime: null,
      version: 1,
      channelPost: "none",
      items: [],
    };
    return c.json(saleDetail(c.var, withInput(state, draft, await readBody<DraftInput>(c))), 201);
  })
  // A08
  .patch("/sales/:number", requires("SALES.EDIT"), async (c) => {
    const { state } = c.var;
    const sale = findSale(state, c.req.param("number"));
    const input = await readBody<DraftInput>(c);
    requireStatus(sale, "draft");
    return c.json(saleDetail(c.var, { ...withInput(state, sale, input), version: sale.version + 1 }));
  })
  // A09
  .delete("/sales/:number", requires("SALES.EDIT"), (c) => {
    requireStatus(findSale(c.var.state, c.req.param("number")), "draft");
    return c.body(null, 204);
  })
  // A10
  .post("/sales/:number/publish", requires("SALES.PUBLISH"), async (c) => {
    const sale = findSale(c.var.state, c.req.param("number"));
    await readBody<{ version: number }>(c, ["version"]);
    requireStatus(sale, "draft");
    return c.json(saleDetail(c.var, { ...sale, status: "open", version: sale.version + 1, channelPost: "pending" }));
  })
  // A11
  .patch("/sales/:number/closing-time", requires("SALES.SET_CLOSING"), async (c) => {
    const sale = findSale(c.var.state, c.req.param("number"));
    const { closingTime } = await readBody<{ closingTime: string }>(c, ["closingTime"]);
    if (!isTime(closingTime)) throw new Failure("INVALID_INPUT", { fields: ["closingTime"] });
    requireStatus(sale, "open");
    return c.json(saleDetail(c.var, { ...sale, closingTime, version: sale.version + 1 }));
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
