// @vitest-environment happy-dom
import { onlineManager, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, Activity, createElement as h, useEffect, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { BuyerOrder, OrderStatus, PlaceOrderInput } from "@agri/api";
import { safeStorage } from "@agri/shared";
import { AccessProvider, Can } from "@/access";
import { LIVE } from "./live";
import { ordersQuery, useOrder, useOrders, usePickupCode, usePlaceOrder } from "./orders";
import { openSalesQuery } from "./sales";

const MINUTE = 60_000;
const CODES = "agri-pickup-codes";

const point = { id: "sen_sok", name: "Sen Sok", address: "", hours: "", mapUrl: "" };
const order = (number: string, status: OrderStatus, readyAmount = 0): BuyerOrder => ({
  number, status, dropoffPoint: point, placedAt: "2026-12-28T04:40:00Z", totalKg: 8, totalAmount: 22_300, readyKg: 0, readyAmount, parts: [],
});

/** What the server has for the buyer who is signed in. */
let orders: BuyerOrder[];
/** Orders by their Idempotency-Key, as in SRS 8.2. */
let placed: Map<string, BuyerOrder>;
let calls: string[];
/** What happens to the answer of POST /orders. The server has done its work by then. */
let onPlaced: (answer: Response) => Response | Promise<Response>;

const failure = (status: number, code: string) => Response.json({ code, message: "", requestId: "1" }, { status });
const lost = () => { throw new TypeError("Failed to fetch"); };

async function server(url: string, init: RequestInit): Promise<Response> {
  const path = url.replace("/api/v1/buyer/", "");
  calls.push(path);
  if (!onlineManager.isOnline()) return lost();
  if (path === "sales") return Response.json([]);
  if (init.method === "POST") {
    const key = new Headers(init.headers).get("Idempotency-Key")!;
    if (!placed.has(key)) {
      placed.set(key, order(`02${placed.size}0`, "ordered"));
      orders = [placed.get(key)!, ...orders];
    }
    return onPlaced(Response.json(placed.get(key)));
  }
  if (path === "orders") return Response.json(orders);
  const [, number, code] = path.split("/");
  const found = orders.find((one) => one.number === number);
  if (!found) return failure(404, "NOT_FOUND");
  if (!code) return Response.json(found);
  if (!["partly_ready", "ready_for_pickup"].includes(found.status)) return failure(409, "NOT_READY");
  return Response.json({ token: `token-${number}`, orderNumber: number, readyAmount: found.readyAmount });
}

let client: QueryClient;
let root: Root;
const text = () => document.body.textContent;
/** One ms more, because React Query tells the screen a moment after the answer. */
const pass = (ms = 0) => act(() => vi.advanceTimersByTimeAsync(ms + 1));

const shown = <T,>(query: { data?: T; isError: boolean }, show: (data: T) => ReactNode) =>
  query.data !== undefined ? show(query.data) : query.isError ? "error" : "loading";

const Orders = () => shown(useOrders(), (all) => all.map(({ number, status }) => `${number} ${status}`).join(", "));
const Order = () => shown(useOrder("0147"), ({ status }) => status);
/** Built like PickupScreen. */
const Pickup = () => shown(useOrder("0147"), (data) => h(Can, { action: "order.pickupCode", status: data.status, fallback: data.status, children: h(Code, { order: data }) }));
const Code = (props: { order: BuyerOrder }) => shown(usePickupCode(props.order), ({ token, readyAmount }) => `${token}, ${readyAmount}`);
const Elsewhere = () => "elsewhere";

function open(screen: ReactNode) {
  const grant = { signedIn: true, permissions: {}, pointIds: [] };
  act(() => root.render(h(QueryClientProvider, { client }, h(AccessProvider, { grant, children: screen }))));
  return text();
}
/** The app closes and opens again. Only what is on the phone is left. */
function reload() {
  act(() => root.render(null));
  client.clear();
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
}
/** As in some webviews. safeStorage then keeps things in memory. */
function blockStorage() {
  const blocked = () => { throw new Error("blocked"); };
  vi.stubGlobal("localStorage", { getItem: blocked, setItem: blocked, removeItem: blocked });
}
const setOnline = (online: boolean) => act(() => onlineManager.setOnline(online));

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("fetch", server);
  localStorage.clear();
  orders = [order("0147", "partly_ready", 6_800), order("0072", "paid")];
  placed = new Map();
  calls = [];
  onPlaced = (answer) => answer;
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  root = createRoot(document.body.appendChild(document.createElement("div")));
});
afterEach(() => {
  act(() => root.unmount());
  client.clear();
  onlineManager.setOnline(true);
  document.body.replaceChildren();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("the pickup code", () => {
  it("still shows in flight mode after it was opened once, however long the queue is", async () => {
    open(h(Pickup));
    await pass();
    expect(text()).toBe("token-0147, 6800");
    setOnline(false);
    await pass(30 * MINUTE);
    expect(text()).toBe("token-0147, 6800");
    // Also when the buyer looks at something else for longer than React Query normally keeps data.
    open(h(Elsewhere));
    await pass(30 * MINUTE);
    expect(open(h(Pickup))).toBe("token-0147, 6800");
  });

  it("is on the phone before the buyer opens it, when only the list was loaded", async () => {
    await client.fetchQuery(ordersQuery);
    await pass();
    setOnline(false);
    expect(open(h(Pickup))).toBe("token-0147, 6800");
    await pass(30 * MINUTE);
    expect(text()).toBe("token-0147, 6800");
  });

  it("stays on a weak signal, when the phone says that it is online and every request fails", async () => {
    // As in the app, which tries again before it calls it an error.
    client.setDefaultOptions({ queries: { retry: 2 } });
    await client.fetchQuery(ordersQuery);
    await pass();
    vi.stubGlobal("fetch", lost);
    expect(open(h(Pickup))).toBe("token-0147, 6800");
    for (const time of [5_000, LIVE, 30 * MINUTE]) {
      await pass(time);
      expect(text()).toBe("token-0147, 6800");
    }
  });

  it("is there as soon as the order is, when the app was closed and has a weak signal", async () => {
    open(h(Pickup));
    await pass();
    reload();
    vi.stubGlobal("fetch", (url: string, init: RequestInit) => (url.endsWith("pickup-code") ? lost() : server(url, init)));
    open(h(Pickup));
    await pass();
    expect(text()).toBe("token-0147, 6800");
  });

  it("stays when other queries are old or refused, and shows the amount of the order", async () => {
    open(h(Pickup));
    await pass();
    // The other goods are ready too.
    orders = [order("0147", "ready_for_pickup", 22_300)];
    await pass(LIVE);
    expect(text()).toBe("token-0147, 22300");
    vi.stubGlobal("fetch", async () => failure(500, "UNKNOWN"));
    await act(() => client.invalidateQueries({ queryKey: ["orders"] }));
    await pass(LIVE);
    expect(text()).toBe("token-0147, 22300");
  });

  it("is asked for once by a list that refreshes, and again when it is opened", async () => {
    open(h(Orders));
    await pass(LIVE * 3);
    const asked = () => calls.filter((path) => path.endsWith("pickup-code")).length;
    expect(asked()).toBe(1);
    open(h(Pickup));
    await pass();
    expect(asked()).toBe(2);
  });

  it.each([
    ["on the open screen", Pickup],
    ["in the list", Orders],
  ])("goes away, also from the phone, when the order is paid %s", async (_where, Screen) => {
    open(h(Pickup));
    await pass();
    expect(localStorage.getItem(CODES)).toContain("token-0147");
    open(h(Screen));
    orders = [order("0147", "paid")];
    await pass(LIVE);
    expect(text()).toContain("paid");
    expect(localStorage.getItem(CODES)).toBe("{}");
    expect(client.getQueryData(["orders", "0147", "pickup-code"])).toBeUndefined();
  });

  it("of another buyer on the same phone is never shown, and is removed", async () => {
    open(h(Pickup));
    await pass();
    reload();
    // Somebody else signs in. The server does not give them this order.
    orders = [];
    open(h(Pickup));
    await pass();
    expect(text()).toBe("error");
    await client.fetchQuery(ordersQuery);
    expect(localStorage.getItem(CODES)).toBe("{}");
  });

  it.each(["{", "null", "[]", '"text"', '{"0147":null}', '{"0147":{"token":5}}'])("loads when the phone holds %s", async (broken) => {
    localStorage.setItem(CODES, broken);
    open(h(Pickup));
    await pass();
    expect(text()).toBe("token-0147, 6800");
    await client.fetchQuery(ordersQuery);
  });

  it("works when storage is blocked", async () => {
    blockStorage();
    open(h(Pickup));
    await pass();
    setOnline(false);
    open(h(Elsewhere));
    await pass(30 * MINUTE);
    expect(open(h(Pickup))).toBe("token-0147, 6800");
    // Not kept for the next test.
    safeStorage.removeItem(CODES);
  });
});

it("an order shows the status of the list, not the older one of the last visit", async () => {
  orders = [order("0147", "ordered")];
  open(h(Order));
  await pass();
  orders = [order("0147", "ready_for_pickup", 22_300)];
  open(h(Orders));
  await pass();
  setOnline(false);
  expect(open(h(Order))).toBe("ready_for_pickup");
});

it("a slow list does not turn a paid order back into a ready one", async () => {
  open(h("p", null, h(Orders), " / ", h(Order)));
  await pass();
  let release = () => {};
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    const answer = await server(url, init);
    if (url.endsWith("/orders")) await new Promise<void>((resolve) => { release = resolve; });
    return answer;
  });
  await pass(LIVE); // The list asks, and its answer takes long.
  orders = [order("0147", "paid"), order("0072", "paid")];
  await act(() => client.refetchQueries({ queryKey: ["orders", "0147"], exact: true }));
  release();
  await pass();
  expect(text()).toBe("0147 paid, 0072 paid / paid");
  expect(localStorage.getItem(CODES)).toBe("{}");
});

it("an order from the list is brought up to date at once", async () => {
  await client.fetchQuery(ordersQuery);
  orders = [order("0147", "ready_for_pickup", 22_300)];
  expect(open(h(Order))).toBe("partly_ready");
  await pass();
  expect(text()).toBe("ready_for_pickup");
});

describe("placing an order", () => {
  const basket: PlaceOrderInput = {
    dropoffPointId: "sen_sok",
    phone: "012 345 678",
    sales: [
      { saleNumber: "SO-0031", items: [{ saleItemId: "si_1", kg: 2 }, { saleItemId: "si_2", kg: 1 }] },
      { saleNumber: "SO-0032", items: [{ saleItemId: "si_7", kg: 1 }] },
    ],
  };
  const less: PlaceOrderInput = { ...basket, sales: [basket.sales[0]] };

  const form = {} as ReturnType<typeof usePlaceOrder>;
  function Form() {
    const place = usePlaceOrder();
    useEffect(() => { Object.assign(form, place); });
    return place.error ? "failed" : place.data ? `order ${place.data.number}` : place.status;
  }
  async function press(input = basket) {
    act(() => form.mutate(input));
    await pass();
  }

  it("makes one order when Order is pressed again after the success, and a new one after the form went away", async () => {
    open(h(Form));
    await press();
    await press();
    expect(text()).toBe("order 0200");
    expect(placed.size).toBe(1);
    open(h(Elsewhere));
    open(h(Form));
    await press();
    expect(text()).toBe("order 0210");
    expect(placed.size).toBe(2);
  });

  it("makes one order after a lost answer", async () => {
    open(h(Form));
    onPlaced = lost;
    await press();
    expect(text()).toBe("failed");
    onPlaced = (answer) => answer;
    await press();
    expect(text()).toBe("order 0200");
    expect(placed.size).toBe(1);
  });

  it.each([
    ["leaves the screen and comes back", () => open(h(Elsewhere))],
    ["opens the app again", reload],
  ])("makes one order when the answer is lost and the buyer %s", async (_what, away) => {
    open(h(Form));
    onPlaced = lost;
    await press();
    away();
    onPlaced = (answer) => answer;
    open(h(Form));
    await press();
    expect(text()).toBe("order 0200");
    expect(placed.size).toBe(1);
  });

  it.each([
    ["goes to another screen", h(Elsewhere)],
    ["goes on, and Next.js keeps the screen hidden", h(Activity, { mode: "hidden", children: h(Form) })],
  ])("makes one order when the buyer %s before the answer", async (_what, next) => {
    const screen = h(Activity, { mode: "visible", children: h(Form) });
    open(screen);
    let answer = () => {};
    onPlaced = (response) => new Promise((resolve) => { answer = () => resolve(response); });
    await press();
    open(next);
    answer();
    await pass();
    expect(placed.size).toBe(1);
    // The basket is still full, so the buyer presses Order again.
    onPlaced = (response) => response;
    open(screen);
    await press();
    expect(text()).toBe("order 0200");
    expect(placed.size).toBe(1);
  });

  it("makes one order from a double tap", async () => {
    open(h(Form));
    act(() => { form.mutate(basket); form.mutate(basket); });
    await pass();
    expect(calls.filter((path) => path === "orders").length).toBeGreaterThanOrEqual(2);
    expect(placed.size).toBe(1);
  });

  it("uses a new key when the basket has changed, and not for the same goods in another order", async () => {
    open(h(Form));
    onPlaced = lost;
    await press();
    await press({ ...basket, sales: [basket.sales[1], { ...basket.sales[0], items: [...basket.sales[0].items].reverse() }] });
    expect(placed.size).toBe(1);
    // A new phone number or pickup point is not another basket.
    await press({ ...basket, phone: "099 999 999", dropoffPointId: "phnom_penh" });
    expect(placed.size).toBe(1);
    await press(less);
    expect(placed.size).toBe(2);
  });

  it("sends nothing later when the phone was offline", async () => {
    open(h(Form));
    setOnline(false);
    await press();
    expect(text()).toBe("failed");
    setOnline(true);
    await pass(MINUTE);
    expect(placed.size).toBe(0);
  });

  it("puts the order in the cache, and refreshes orders and sales, also after an error", async () => {
    await client.fetchQuery(ordersQuery);
    await client.fetchQuery(openSalesQuery);
    const isOld = (key: string[]) => client.getQueryState(key)?.isInvalidated;
    open(h(Form));
    await press();
    expect(client.getQueryData(["orders", "0200"])).toMatchObject({ number: "0200" });
    expect(client.getQueryData(ordersQuery.queryKey)?.map(({ number }) => number)).toEqual(["0200", "0147", "0072"]);
    expect([isOld(["orders"]), isOld(["sales"])]).toEqual([true, true]);

    await client.fetchQuery(ordersQuery);
    await client.fetchQuery(openSalesQuery);
    onPlaced = () => failure(409, "BASKET_CHANGED");
    await press(less);
    expect(form.error).toMatchObject({ code: "BASKET_CHANGED" });
    expect([isOld(["orders"]), isOld(["sales"])]).toEqual([true, true]);
  });

  it("works when storage is blocked", async () => {
    blockStorage();
    open(h(Form));
    onPlaced = lost;
    await press();
    open(h(Elsewhere));
    onPlaced = (answer) => answer;
    open(h(Form));
    await press();
    expect(placed.size).toBe(1);
  });
});
