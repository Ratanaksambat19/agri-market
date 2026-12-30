import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buyerApi } from "./buyerApi";
import { createClient, type RequestOptions } from "./client";
import type { DraftInput, ExportInput, HandoverInput, ItemInput, PlaceOrderInput } from "./contract";
import { staffApi } from "./staffApi";

const client = createClient({
  getToken: () => null,
  getLocale: () => "km",
  onSignedOut: () => {},
  onForbidden: () => {},
});
const staff = staffApi(client);
const buyer = buyerApi(client);

const item: ItemInput = { nameKm: "ត្រកួន", nameEn: "Morning glory", pricePerKg: 3_000, usualKg: 60 };
const photo = new Blob(["photo"], { type: "image/jpeg" });
const photoForm = new FormData();
photoForm.append("file", photo);
const draft: DraftInput = {
  name: "បន្លែចម្រុះ",
  provinceId: "kampong_thom",
  sellingDate: "2026-12-28",
  closingTime: "15:00",
  items: [{ itemId: "it_1", offeredKg: 60 }],
};
const sorting: ExportInput = { type: "SORTING_LIST", format: "PDF", pointId: "sen_sok" };
const payment: HandoverInput = { method: "KHQR", partIds: ["op_1"], expectedAmount: 15_500 };
const order: PlaceOrderInput = {
  dropoffPointId: "sen_sok",
  phone: "+85512345678",
  sales: [{ saleNumber: "SO-0031", items: [{ saleItemId: "si_1", kg: 2 }] }],
};

const KEY = "key-1";

type Row = [id: string, name: string, call: (options?: RequestOptions) => Promise<unknown>, request: string, body?: unknown, key?: string];

const STAFF: Row[] = [
  ["—", "signIn", (o) => staff.signIn({ username: "vichea", password: "p" }, o), "POST /staff/session", { username: "vichea", password: "p" }],
  ["—", "getMe", (o) => staff.getMe(o), "GET /staff/me"],
  ["A01", "getItems", (o) => staff.getItems({ search: "bean", hidden: false }, o), "GET /staff/items?search=bean&hidden=false"],
  ["A02", "createItem", (o) => staff.createItem(item, o), "POST /staff/items", item],
  ["A03", "updateItem", (o) => staff.updateItem("it_1", { hidden: true }, o), "PATCH /staff/items/it_1", { hidden: true }],
  ["A04", "uploadPhoto", (o) => staff.uploadPhoto(photo, o), "POST /staff/uploads", photoForm],
  ["A05", "getSales", (o) => staff.getSales({ tab: "in_progress" }, o), "GET /staff/sales?tab=in_progress"],
  ["A06", "getSale", (o) => staff.getSale("SO-0031", o), "GET /staff/sales/SO-0031"],
  ["A07", "createDraft", (o) => staff.createDraft(draft, o), "POST /staff/sales", draft],
  ["A08", "updateDraft", (o) => staff.updateDraft("SO-0031", { closingTime: "16:00" }, o), "PATCH /staff/sales/SO-0031", { closingTime: "16:00" }],
  ["A09", "deleteDraft", (o) => staff.deleteDraft("SO-0031", o), "DELETE /staff/sales/SO-0031"],
  ["A10", "publishSale", (o) => staff.publishSale("SO-0031", { version: 3 }, o), "POST /staff/sales/SO-0031/publish", { version: 3 }],
  ["A11", "setClosingTime", (o) => staff.setClosingTime("SO-0031", { closingTime: "16:00" }, o), "PATCH /staff/sales/SO-0031/closing-time", { closingTime: "16:00" }],
  ["A12", "getOrderTotals", (o) => staff.getOrderTotals("SO-0031", o), "GET /staff/sales/SO-0031/order-totals"],
  ["A13", "getSaleOrders", (o) => staff.getSaleOrders("SO-0031", {}, o), "GET /staff/sales/SO-0031/orders"],
  ["A14", "getSortingList", (o) => staff.getSortingList("SO-0031", { pointId: "sen_sok" }, o), "GET /staff/sales/SO-0031/sorting-list?pointId=sen_sok"],
  ["A15", "createExport", (o) => staff.createExport("SO-0031", sorting, o), "POST /staff/sales/SO-0031/exports", sorting],
  ["A16", "getDeliveries", (o) => staff.getDeliveries({ finished: false }, o), "GET /staff/deliveries?finished=false"],
  ["A17", "getDelivery", (o) => staff.getDelivery("SO-0031", "sen_sok", o), "GET /staff/deliveries/SO-0031/sen_sok"],
  ["A18", "arrive", (o) => staff.arrive("SO-0031", "sen_sok", { receivedPacks: 121 }, o), "POST /staff/deliveries/SO-0031/sen_sok/arrive", { receivedPacks: 121 }],
  ["A19", "getPickupList", (o) => staff.getPickupList("SO-0031", "sen_sok", { search: "0147" }, o), "GET /staff/deliveries/SO-0031/sen_sok/orders?search=0147"],
  ["A20", "scan", (o) => staff.scan("sen_sok", { token: "abc" }, o), "POST /staff/points/sen_sok/scan", { token: "abc" }],
  ["A21", "getHandover", (o) => staff.getHandover("sen_sok", "0147", o), "GET /staff/points/sen_sok/orders/0147/handover"],
  ["A22", "handover", (o) => staff.handover("sen_sok", "0147", payment, KEY, o), "POST /staff/points/sen_sok/orders/0147/handover", payment, KEY],
  ["A23", "getPickupSummary", (o) => staff.getPickupSummary("SO-0031", "sen_sok", o), "GET /staff/deliveries/SO-0031/sen_sok/summary"],
  ["A24", "finishPickup", (o) => staff.finishPickup("SO-0031", "sen_sok", o), "POST /staff/deliveries/SO-0031/sen_sok/finish"],
  ["—", "getProvinces", (o) => staff.getProvinces(o), "GET /staff/provinces"],
  ["—", "getPostPreview", (o) => staff.getPostPreview("SO-0031", o), "GET /staff/sales/SO-0031/post-preview"],
];

const BUYER: Row[] = [
  ["B01", "startSession", (o) => buyer.startSession({ initData: "a=1&hash=2" }, o), "POST /buyer/session", { initData: "a=1&hash=2" }],
  ["B02", "getMe", (o) => buyer.getMe(o), "GET /buyer/me"],
  ["B02", "updateMe", (o) => buyer.updateMe({ locale: "km" }, o), "PATCH /buyer/me", { locale: "km" }],
  ["B03", "getSales", (o) => buyer.getSales(o), "GET /buyer/sales"],
  ["B04", "getSale", (o) => buyer.getSale("SO-0031", o), "GET /buyer/sales/SO-0031"],
  ["B05", "getDropoffPoints", (o) => buyer.getDropoffPoints(o), "GET /buyer/dropoff-points"],
  ["B06", "placeOrder", (o) => buyer.placeOrder(order, KEY, o), "POST /buyer/orders", order, KEY],
  ["B07", "getOrders", (o) => buyer.getOrders({}, o), "GET /buyer/orders"],
  ["B08", "getOrder", (o) => buyer.getOrder("0147", o), "GET /buyer/orders/0147"],
  ["B09", "getPickupCode", (o) => buyer.getPickupCode("0147", o), "GET /buyer/orders/0147/pickup-code"],
];

const fetchMock = vi.fn<typeof fetch>();
beforeEach(() => {
  fetchMock.mockReset().mockImplementation(async () => new Response("{}"));
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

const lastUrl = () => String(fetchMock.mock.lastCall?.[0]);

describe.each([
  ["staff", staff, STAFF],
  ["buyer", buyer, BUYER],
])("%s endpoints", (_, api, rows) => {
  it("tests every function", () => {
    expect(rows.map(([, name]) => name).sort()).toEqual(Object.keys(api).sort());
  });

  it.each(rows)("%s %s", async (_id, _name, call, request, body, key) => {
    await call();
    const [url, init] = fetchMock.mock.lastCall!;
    expect(`${init?.method} ${url}`).toBe(request.replace(" ", " /api/v1"));
    if (body instanceof FormData) expect(init?.body).toEqual(body);
    else expect(init?.body).toBe(body === undefined ? undefined : JSON.stringify(body));
    expect(new Headers(init?.headers).get("Idempotency-Key")).toBe(key ?? null);
  });

  it.each(rows)("%s %s can be cancelled", async (_id, _name, call) => {
    fetchMock.mockImplementation(async (_url, init) => {
      init?.signal?.throwIfAborted();
      return new Response("{}");
    });
    await expect(call({ signal: AbortSignal.abort() })).rejects.toMatchObject({ name: "AbortError" });
  });
});

describe("optional filters", () => {
  it("are left out when there is nothing to send", async () => {
    await staff.getItems();
    expect(lastUrl()).toBe("/api/v1/staff/items");
    await staff.getSales({ tab: "completed", cursor: null });
    expect(lastUrl()).toBe("/api/v1/staff/sales?tab=completed");
  });

  it("ask for the next page", async () => {
    await staff.getSaleOrders("SO-0031", { cursor: 147, limit: 50 });
    expect(lastUrl()).toBe("/api/v1/staff/sales/SO-0031/orders?cursor=147&limit=50");
  });
});

// `pnpm typecheck` fails when one of these starts to compile. They are never called.
export const mustNotCompile = [
  // @ts-expect-error placeOrder needs a key
  () => buyer.placeOrder(order),
  // @ts-expect-error options are not a key
  () => buyer.placeOrder(order, {}),
  // @ts-expect-error handover needs a key
  () => staff.handover("sen_sok", "0147", payment),
  // @ts-expect-error options are not a key
  () => staff.handover("sen_sok", "0147", payment, {}),
  // @ts-expect-error the server needs every field of a new draft
  () => staff.createDraft({ name: "បន្លែចម្រុះ" }),
  // @ts-expect-error a sorting list is for one drop-off point
  () => staff.createExport("SO-0031", { type: "SORTING_LIST", format: "PDF" }),
];
