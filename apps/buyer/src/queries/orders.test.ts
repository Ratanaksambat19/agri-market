// @vitest-environment happy-dom
import { onlineManager, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, createElement as h, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { BuyerOrder, OrderStatus } from "@agri/api";
import { safeStorage } from "@agri/shared";
import { AccessProvider, Can } from "@/access";
import { LIVE } from "./live";
import { ordersQuery, useOrder, useOrders, usePickupCode } from "./orders";

const MINUTE = 60_000;
const PAGE = 3;
const CODES = "agri-pickup-codes";

const point = { id: "sen_sok", name: "Sen Sok", address: "", hours: "", mapUrl: null };
const order = (number: string, status: OrderStatus, readyAmount = 0): BuyerOrder => ({
  number, status, dropoffPoint: point, phone: "+85512345678", placedAt: "2026-12-28T04:40:00Z", totalKg: 8, totalAmount: 22_300, readyKg: 0, readyAmount, parts: [],
});

/** What the server has for the buyer who is signed in. */
let orders: BuyerOrder[];
let calls: string[];
const failure = (status: number, code: string) => Response.json({ code, message: "", requestId: "1" }, { status });
const lost = () => { throw new TypeError("Failed to fetch"); };

async function server(url: string): Promise<Response> {
  const path = url.replace("/api/v1/buyer/", "");
  calls.push(path);
  if (!onlineManager.isOnline()) return lost();
  if (path === "orders" || path.startsWith("orders?")) {
    const cursor = /cursor=(\d+)/.exec(path)?.[1];
    const start = cursor ? orders.findIndex((one) => Number(one.number) === Number(cursor)) + 1 : 0;
    const some = orders.slice(start, start + PAGE);
    return Response.json({ orders: some, nextCursor: start + PAGE < orders.length ? Number(some[PAGE - 1].number) : null });
  }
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
  calls = [];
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
    await client.fetchInfiniteQuery(ordersQuery);
    await pass();
    setOnline(false);
    expect(open(h(Pickup))).toBe("token-0147, 6800");
    await pass(30 * MINUTE);
    expect(text()).toBe("token-0147, 6800");
  });

  it("stays on a weak signal, when the phone says that it is online and every request fails", async () => {
    // As in the app, which tries again before it calls it an error.
    client.setDefaultOptions({ queries: { retry: 2 } });
    await client.fetchInfiniteQuery(ordersQuery);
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
    vi.stubGlobal("fetch", (url: string) => (url.endsWith("pickup-code") ? lost() : server(url)));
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
    await client.fetchInfiniteQuery(ordersQuery);
    expect(localStorage.getItem(CODES)).toBe("{}");
  });

  it.each(["{", "null", "[]", '"text"', '{"0147":null}', '{"0147":{"token":5}}'])("loads when the phone holds %s", async (broken) => {
    localStorage.setItem(CODES, broken);
    open(h(Pickup));
    await pass();
    expect(text()).toBe("token-0147, 6800");
    await client.fetchInfiniteQuery(ordersQuery);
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
  vi.stubGlobal("fetch", async (url: string) => {
    const answer = await server(url);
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
  await client.fetchInfiniteQuery(ordersQuery);
  orders = [order("0147", "ready_for_pickup", 22_300)];
  expect(open(h(Order))).toBe("partly_ready");
  await pass();
  expect(text()).toBe("ready_for_pickup");
});

describe("a long list", () => {
  let list: ReturnType<typeof useOrders>;
  const keep = (value: typeof list) => void (list = value);
  const Long = () => {
    const query = useOrders();
    keep(query);
    return query.data?.map(({ number }) => number).join(" ") ?? "loading";
  };
  beforeEach(() => {
    orders = ["0205", "0204", "0203", "0202", "0147"].map((number) => order(number, number === "0147" ? "ready_for_pickup" : "paid", 5));
  });

  it("comes page by page, and a refresh keeps every page", async () => {
    open(h(Long));
    await pass();
    expect(text()).toBe("0205 0204 0203");
    act(() => void list.fetchNextPage());
    await pass();
    expect(text()).toBe("0205 0204 0203 0202 0147");
    expect(list.hasNextPage).toBe(false);
    orders = [order("0206", "ordered"), ...orders];
    await pass(LIVE);
    expect(text()).toBe("0206 0205 0204 0203 0202 0147");
  });

  it("keeps the code of an older order that the first page does not have", async () => {
    open(h(Pickup));
    await pass();
    reload();
    await client.fetchInfiniteQuery(ordersQuery);
    expect(localStorage.getItem(CODES)).toContain("token-0147");
  });
});
