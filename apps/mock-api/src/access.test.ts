import { newKey } from "@agri/api";
import { describe, expect, it } from "vitest";
import { app } from "./app";
import { STAFF as PEOPLE, type Scenario } from "./fixtures";
import { getSession } from "./sessions";
import { as, load, outcome, request, withMockServer } from "./testing";

withMockServer();

type Api = ReturnType<typeof as>["staff"];
type Result = "ok" | "403 FORBIDDEN" | "403 WRONG_POINT";

const ok = "ok";
const NO = "403 FORBIDDEN";
const PT = "403 WRONG_POINT";
const SS = "sen_sok";
const PP = "phnom_penh";
const PHONE = "+85512345678";
const PHOTO = new Blob(["photo"], { type: "image/png" });
const DRAFT = { name: "a", provinceId: "kandal", sellingDate: "2026-12-28", closingTime: "15:00", items: [{ itemId: "it_1", offeredKg: 1 }] };

/** The part of SO-0032, the only one that is ready on day2. The amount is the real one, because MOCK-5 checks it. */
const pay = (staff: Api, pointId: string, order: string, expectedAmount: number) =>
  staff.handover(pointId, order, { method: "CASH", partIds: [`op_${order}_0032`], expectedAmount }, newKey());

const TOKENS = ["distributor", "distributor-sen-sok", "dropoff-sen-sok", "dropoff-both", "viewer"] as const;

// Who may call what (SRS 4.3 and 5.1). One column for each person, in the order of TOKENS.
type Row = [request: string, scenario: Scenario, call: (staff: Api) => Promise<unknown>, ...Result[]];
const TABLE: Row[] = [
  //                                                                                     distr. +sen sok dropoff both viewer
  ["GET /me", "day1", (s) => s.getMe(), ok, ok, ok, ok, ok],
  ["GET /items", "day1", (s) => s.getItems(), ok, ok, NO, NO, ok],
  ["POST /items", "day1", (s) => s.createItem({ nameKm: "a", pricePerKg: 1, usualKg: 1 }), ok, ok, NO, NO, NO],
  ["PATCH /items/:id", "day1", (s) => s.updateItem("it_1", { hidden: true }), ok, ok, NO, NO, NO],
  ["POST /uploads", "day1", (s) => s.uploadPhoto(PHOTO), ok, ok, NO, NO, NO],
  ["GET /sales", "day1", (s) => s.getSales({ tab: "in_progress" }), ok, ok, NO, NO, ok],
  ["GET /sales/:number", "day1", (s) => s.getSale("SO-0031"), ok, ok, NO, NO, ok],
  ["POST /sales", "day1", (s) => s.createDraft(DRAFT), ok, ok, NO, NO, NO],
  ["PATCH /sales/:number", "day1", (s) => s.updateDraft("SO-0033", {}), ok, ok, NO, NO, NO],
  ["DELETE /sales/:number", "day1", (s) => s.deleteDraft("SO-0033"), ok, ok, NO, NO, NO],
  ["POST /sales/:number/publish", "day1", (s) => s.publishSale("SO-0033", { version: 1 }), ok, ok, NO, NO, NO],
  ["PATCH /sales/:number/closing-time", "day1", (s) => s.setClosingTime("SO-0031", { closingTime: "16:00" }), ok, ok, NO, NO, NO],
  ["GET /sales/:number/order-totals", "day1", (s) => s.getOrderTotals("SO-0031"), ok, ok, NO, NO, ok],
  ["GET /sales/:number/orders", "day1", (s) => s.getSaleOrders("SO-0031"), ok, ok, NO, NO, ok],
  ["GET /sales/:number/sorting-list", "day2", (s) => s.getSortingList("SO-0031", { pointId: PP }), ok, ok, NO, NO, ok],
  ["POST /sales/:number/exports", "day1", (s) => s.createExport("SO-0031", { type: "ORDERS", format: "PDF" }), ok, ok, NO, NO, NO],
  ["GET /sales/:number/post-preview", "day1", (s) => s.getPostPreview("SO-0031"), ok, ok, NO, NO, ok],
  ["GET /provinces", "day1", (s) => s.getProvinces(), ok, ok, NO, NO, NO],
  ["GET /deliveries", "day2", (s) => s.getDeliveries(), ok, ok, ok, ok, ok],
  ["GET /deliveries/:saleNumber/:pointId", "day2", (s) => s.getDelivery("SO-0032", SS), ok, ok, ok, ok, ok],
  ["GET /deliveries/:saleNumber/:pointId", "day2", (s) => s.getDelivery("SO-0032", PP), ok, ok, PT, ok, ok],
  ["POST /deliveries/:saleNumber/:pointId/arrive", "day2", (s) => s.arrive("SO-0031", SS, { receivedPacks: 1 }), PT, ok, ok, ok, NO],
  ["POST /deliveries/:saleNumber/:pointId/arrive", "day2", (s) => s.arrive("SO-0031", PP, { receivedPacks: 1 }), PT, PT, PT, ok, NO],
  ["GET /deliveries/:saleNumber/:pointId/orders", "day2", (s) => s.getPickupList("SO-0032", SS), PT, ok, ok, ok, NO],
  ["GET /deliveries/:saleNumber/:pointId/orders", "day2", (s) => s.getPickupList("SO-0032", PP), PT, PT, PT, ok, NO],
  ["POST /points/:pointId/scan", "day2", (s) => s.scan(SS, { token: "mock-pickup-0147" }), PT, ok, ok, ok, NO],
  ["POST /points/:pointId/scan", "day2", (s) => s.scan(PP, { token: "mock-pickup-0129" }), PT, PT, PT, ok, NO],
  ["GET /points/:pointId/orders/:orderNumber/handover", "day2", (s) => s.getHandover(SS, "0147"), PT, ok, ok, ok, NO],
  ["GET /points/:pointId/orders/:orderNumber/handover", "day2", (s) => s.getHandover(PP, "0129"), PT, PT, PT, ok, NO],
  ["POST /points/:pointId/orders/:orderNumber/handover", "day2", (s) => pay(s, SS, "0147", 6_800), PT, ok, ok, ok, NO],
  ["POST /points/:pointId/orders/:orderNumber/handover", "day2", (s) => pay(s, PP, "0129", 9_900), PT, PT, PT, ok, NO],
  ["GET /deliveries/:saleNumber/:pointId/summary", "day2", (s) => s.getPickupSummary("SO-0032", SS), PT, ok, ok, ok, NO],
  ["GET /deliveries/:saleNumber/:pointId/summary", "day2", (s) => s.getPickupSummary("SO-0032", PP), PT, PT, PT, ok, NO],
  ["POST /deliveries/:saleNumber/:pointId/finish", "day2", (s) => s.finishPickup("SO-0032", SS), PT, ok, ok, ok, NO],
  ["POST /deliveries/:saleNumber/:pointId/finish", "day2", (s) => s.finishPickup("SO-0032", PP), PT, PT, PT, ok, NO],
];

/** "GET /me" for each endpoint under this address. Middleware is "ALL", so it is left out. */
const endpoints = (base: string) =>
  [...new Set(app.routes.filter(({ method, path }) => method !== "ALL" && path.startsWith(base)).map(({ method, path }) => `${method} ${path.slice(base.length)}`))].sort();

describe("staff endpoints", () => {
  it("are all in the table", () => {
    expect(PEOPLE).toEqual(Object.fromEntries(TOKENS.map((token) => [token, expect.anything()])));
    // These two need no token.
    const open = ["GET /exports/:key", "POST /session"];
    expect([...new Set(TABLE.map(([name]) => name)), ...open].sort()).toEqual(endpoints("/api/v1/staff"));
  });

  it("let everybody sign in with a username and the password of the mock", async () => {
    const { staff } = as(null);
    for (const [token, { username }] of Object.entries(PEOPLE)) {
      expect(await staff.signIn({ username: ` ${username.toUpperCase()}`, password: "mock" })).toEqual({ token, expiresAt: expect.any(String) });
    }
    for (const input of [{ username: "vichea", password: "wrong" }, { username: "nobody", password: "mock" }]) {
      expect(await outcome(staff.signIn(input))).toBe("401 NOT_SIGNED_IN");
    }
    expect(await outcome(staff.signIn({ username: "vichea", password: "" }))).toBe("400 INVALID_INPUT");
  });

  it.each(TABLE)("%s, %s, %#", async (_name, scenario, call, ...expected) => {
    const results = [];
    for (const token of TOKENS) {
      await load(scenario);
      results.push(await outcome(call(as(token).staff)));
    }
    expect(results).toEqual(expected);
  });

  it.each(TABLE)("need a staff token: %s, %s, %#", async (_name, _scenario, call) => {
    for (const token of [null, "nobody", "toString", "dara"]) {
      expect(await outcome(call(as(token).staff))).toBe("401 NOT_SIGNED_IN");
    }
  });

  it("refuse a person whose account is not set up", async () => {
    await load("day1");
    const token = "distributor";
    expect(await outcome(as(token).staff.getItems())).toBe("ok");
    getSession("block").state.staff[token].active = false;
    const answer = await request("/api/v1/staff/me", { headers: { Authorization: `Bearer ${token}` } }, "block");
    expect(answer.status).toBe(403);
    expect(await answer.json()).toMatchObject({ code: "ACCOUNT_NOT_SET_UP" });
  });

  it("list only the deliveries in the person's scope", async () => {
    await load("day2");
    const points = async (token: string) =>
      [...new Set((await as(token).staff.getDeliveries()).sales.flatMap(({ deliveries }) => deliveries.map(({ point }) => point.id)))].sort();
    expect(await points("distributor")).toEqual([PP, SS]);
    expect(await points("viewer")).toEqual([PP, SS]);
    expect(await points("dropoff-both")).toEqual([PP, SS]);
    expect(await points("dropoff-sen-sok")).toEqual([SS]);
  });

  it("follow the role's permissions, not its name", async () => {
    await load("day1");
    const { state } = getSession("roles");
    delete state.roles.distributor.permissions["ITEMS.VIEW"];
    const headers = { Authorization: "Bearer distributor" };
    const items = await request("/api/v1/staff/items", { headers }, "roles");
    expect(await items.json()).toMatchObject({ code: "FORBIDDEN" });
    expect((await request("/api/v1/staff/sales", { headers }, "roles")).status).toBe(200);
  });
});

type Buyer = ReturnType<typeof as>["buyer"];
const basket = { dropoffPointId: SS, phone: PHONE, sales: [{ saleNumber: "SO-0031", items: [{ saleItemId: "si_1", kg: 1 }] }] };
const BUYER: [request: string, call: (buyer: Buyer) => Promise<unknown>][] = [
  ["GET /me", (b) => b.getMe()],
  ["PATCH /me", (b) => b.updateMe({ phone: PHONE })],
  ["GET /sales", (b) => b.getSales()],
  ["GET /sales/:number", (b) => b.getSale("SO-0031")],
  ["GET /dropoff-points", (b) => b.getDropoffPoints()],
  ["POST /orders", (b) => b.placeOrder(basket, newKey())],
  ["GET /orders", (b) => b.getOrders()],
  ["GET /orders/:number", (b) => b.getOrder("0072")],
  ["GET /orders/:number/pickup-code", (b) => b.getPickupCode("0072")],
];

describe("buyer endpoints", () => {
  it("are all in the table", () => {
    expect([...BUYER.map(([name]) => name), "POST /session"].sort()).toEqual(endpoints("/api/v1/buyer"));
  });

  it.each(BUYER)("need a buyer token: %s", async (_name, call) => {
    expect(await outcome(call(as("dara").buyer))).toBe("ok");
    for (const token of [null, "nobody", ...TOKENS]) {
      expect(await outcome(call(as(token).buyer))).toBe("401 NOT_SIGNED_IN");
    }
  });

  it("give a session only for data from Telegram, or the text for the mock", async () => {
    const { buyer } = as(null);
    expect((await buyer.startSession({ initData: "mock:dara" })).token).toBe("dara");
    expect((await buyer.startSession({ initData: "auth_date=1&hash=2" })).token).toBe("dara");
    for (const initData of ["dara", "mock:distributor", "mock:"]) {
      expect(await outcome(buyer.startSession({ initData }))).toBe("401 INVALID_TELEGRAM_DATA");
    }
  });

  it("hide another buyer's order", async () => {
    await load("day2");
    expect(await outcome(as("mealea").buyer.getOrder("0147"))).toBe("404 NOT_FOUND");
    expect(await outcome(as("mealea").buyer.getPickupCode("0147"))).toBe("404 NOT_FOUND");
    expect(await outcome(as("mealea").buyer.getOrder("0136"))).toBe("ok");
  });

  it("hide a draft", async () => {
    expect(await outcome(as("dara").buyer.getSale("SO-0033"))).toBe("404 NOT_FOUND");
  });
});
