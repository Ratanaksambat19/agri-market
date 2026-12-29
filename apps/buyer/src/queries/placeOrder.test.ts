// @vitest-environment happy-dom
import { onlineManager, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, Activity, createElement as h, useEffect, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ApiError, BuyerOrder, PlaceOrderInput } from "@agri/api";
import { AccessProvider } from "@/access";
import { useBasket } from "@/features/basket/store";
import { ordersQuery, usePlaceOrder } from "./orders";
import { openSalesQuery } from "./sales";

const MINUTE = 60_000;
const ATTEMPTS = "agri-order-attempts";

const vegetables = { saleNumber: "SO-0031", items: [{ saleItemId: "si_1", kg: 2 }, { saleItemId: "si_2", kg: 1 }] };
const cucumbers = { saleNumber: "SO-0032", items: [{ saleItemId: "si_7", kg: 1 }] };
const basket: PlaceOrderInput = { dropoffPointId: "sen_sok", phone: "012 345 678", sales: [vegetables, cucumbers] };
const more: PlaceOrderInput = { ...basket, sales: [vegetables, { ...cucumbers, items: [{ saleItemId: "si_7", kg: 2 }] }] };
/** As many kg from the same sales, but other goods. Only the ids tell. */
const other: PlaceOrderInput = { ...basket, sales: [vegetables, { ...cucumbers, items: [{ saleItemId: "si_8", kg: 1 }] }] };

/** The orders on the server, newest first, and those of this test by their Idempotency-Key (SRS 8.2). */
let orders: BuyerOrder[];
let placed: Map<string, BuyerOrder>;
let calls: string[];
/** What the network does with a request. The server does its work in `reach`. */
let network: (call: string, reach: () => Response) => Response | Promise<Response>;

const failure = (status: number, code: string) => Response.json({ code, message: "", requestId: "1" }, { status });
const lost = (): never => { throw new TypeError("Failed to fetch"); };

function toOrder(number: string, { dropoffPointId, sales }: PlaceOrderInput): BuyerOrder {
  return {
    number, status: "ordered", dropoffPoint: { id: dropoffPointId, name: "", address: "", hours: "", mapUrl: "" },
    // Like the server, without parts of a second.
    placedAt: new Date(Math.floor(Date.now() / 1000) * 1000).toISOString(), // eslint-disable-line no-restricted-properties -- this is the server
    totalKg: 0, totalAmount: 0, readyKg: 0, readyAmount: 0,
    parts: sales.map(({ saleNumber, items }) => ({
      saleNumber, saleName: "", pickupDate: "2026-12-29", status: "ordered", amount: 0, kg: 0, readyAt: null, paidAt: null, method: null,
      lines: items.map(({ kg }) => ({ name: "", photoUrl: null, kg, amount: 0 })),
    })),
  };
}

async function server(url: string, init: RequestInit): Promise<Response> {
  const call = `${init.method} ${url.replace("/api/v1/buyer", "")}`;
  calls.push(call);
  return network(call, () => {
    if (call === "GET /orders") return Response.json(orders);
    if (call !== "POST /orders") return Response.json([]);
    const key = new Headers(init.headers).get("Idempotency-Key")!;
    if (!placed.has(key)) {
      placed.set(key, toOrder(String(201 + placed.size).padStart(4, "0"), JSON.parse(String(init.body))));
      orders = [placed.get(key)!, ...orders];
    }
    return Response.json(placed.get(key));
  });
}
const good: typeof network = (_call, reach) => reach();
/** The server makes the order, but its answer gets lost. */
const answerLost: typeof network = (call, reach) => { const answer = reach(); return call === "POST /orders" ? lost() : answer; };
/** The same, and after that nothing gets through, so nobody can find out. */
const allLost: typeof network = (call, reach) => { if (call === "POST /orders") reach(); return lost(); };
/** Nothing arrives. */
const down: typeof network = () => lost();
const sent = () => calls.filter((call) => call === "POST /orders").length;

let client: QueryClient;
let root: Root;
const text = () => document.body.textContent;
/** One ms more, because React Query tells the screen a moment after the answer. */
const pass = (ms = 0) => act(() => vi.advanceTimersByTimeAsync(ms + 1));

const form = {} as ReturnType<typeof usePlaceOrder>;
function Form() {
  const place = usePlaceOrder();
  useEffect(() => { Object.assign(form, place); });
  if (place.error) return (place.error as ApiError).code ?? place.error.message;
  return place.data ? [place.data.number, ...place.data.notAsSent].join(" ") : place.status;
}
const Elsewhere = () => "elsewhere";

function open(screen: ReactNode) {
  const grant = { signedIn: true, permissions: {}, pointIds: [] };
  act(() => root.render(h(QueryClientProvider, { client }, h(AccessProvider, { grant, children: screen }))));
}
async function press(input = basket) {
  act(() => form.mutate(input));
  await pass();
}
const newClient = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
/** The app closes and opens again. Only what is on the phone is left. */
function reload() {
  open(null);
  client.clear();
  client = newClient();
}

beforeEach(async () => {
  vi.useFakeTimers();
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("fetch", server);
  localStorage.clear();
  useBasket.setState({ "SO-0031": { si_1: 2 } }, true);
  orders = [];
  placed = new Map();
  calls = [];
  network = good;
  client = newClient();
  root = createRoot(document.body.appendChild(document.createElement("div")));
  open(h(Form));
});
afterEach(() => {
  act(() => root.unmount());
  client.clear();
  onlineManager.setOnline(true);
  document.body.replaceChildren();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("a form makes one order", () => {
  it("when Order is pressed again after the success, and a new one after the form went away", async () => {
    await press();
    expect(text()).toBe("0201");
    // The next screen takes a moment, also without a signal.
    network = down;
    await press();
    expect(text()).toBe("0201");
    network = good;
    // Not even when the basket changes in that moment.
    await press(more);
    expect(text()).toBe("0201 goods");
    expect(placed.size).toBe(1);

    open(h(Elsewhere));
    open(h(Form));
    await press();
    expect(text()).toBe("0202");
  });

  it("from a double tap", async () => {
    act(() => { form.mutate(basket); form.mutate(basket); });
    await pass();
    expect(text()).toBe("0201");
    expect(placed.size).toBe(1);
  });

  it.each([
    ["to another screen", h(Elsewhere)],
    ["on, and Next.js keeps the form hidden", h(Activity, { mode: "hidden", children: h(Form) })],
  ])("when the buyer goes %s before the answer, comes back and presses again", async (_where, next) => {
    const screen = h(Activity, { mode: "visible", children: h(Form) });
    open(screen);
    let answer = () => {};
    network = (_call, reach) => { const response = reach(); return new Promise((resolve) => { answer = () => resolve(response); }); };
    await press();
    open(next);
    answer();
    await pass();
    network = good;
    open(screen);
    await press();
    expect(text()).toBe("0201");
    expect(placed.size).toBe(1);
  });

  it("when another basket is sent before the answer to the first", async () => {
    let answer = () => {};
    network = (call, reach) => {
      if (call !== "POST /orders" || sent() > 1) return reach();
      return new Promise((resolve) => { answer = () => resolve(reach()); });
    };
    await press();
    open(h(Elsewhere));
    open(h(Form));
    await press(more);
    expect(sent()).toBe(1);
    answer();
    await pass();
    expect(text()).toBe("0201 goods");
    expect(placed.size).toBe(1);
  });
});

describe("after a lost answer", () => {
  it("finds the order, and that is the success", async () => {
    network = answerLost;
    await press();
    expect(text()).toBe("0201");
    expect(sent()).toBe(1);
  });

  it("finds it too when a server in between broke", async () => {
    network = (call, reach) => { const answer = reach(); return call === "POST /orders" ? new Response("Bad gateway", { status: 502 }) : answer; };
    await press();
    expect(text()).toBe("0201");
  });

  it("is NETWORK when there is no order, and the same goods keep their key", async () => {
    network = (call, reach) => (call === "POST /orders" ? new Response("", { status: 503 }) : reach());
    await press();
    expect(text()).toBe("NETWORK");
    const keys: (string | null)[] = [];
    vi.stubGlobal("fetch", (url: string, init: RequestInit) => {
      keys.push(new Headers(init.headers).get("Idempotency-Key"));
      return server(url, init);
    });
    const [{ key }] = JSON.parse(localStorage.getItem(ATTEMPTS)!);
    network = good;
    await press();
    expect(text()).toBe("0201");
    expect(keys).toEqual([key]);
  });

  it.each([
    ["presses again", () => {}],
    ["leaves the form and comes back", () => { open(h(Elsewhere)); open(h(Form)); }],
    ["opens the app again", () => { reload(); open(h(Form)); }],
    ["waits an hour", () => vi.advanceTimersByTime(60 * MINUTE)],
  ])("makes no second order when nobody could find out and the buyer %s", async (_what, happens) => {
    network = allLost;
    await press();
    expect(text()).toBe("NETWORK");
    happens();
    network = good;
    await press({ ...basket, sales: [cucumbers, { ...vegetables, items: [...vegetables.items].reverse() }] });
    expect(text()).toBe("0201");
    expect(placed.size).toBe(1);
  });

  it.each<[string, PlaceOrderInput, string]>([
    ["more of the goods", more, "0201 goods"],
    ["other goods", other, "0201 goods"],
    ["another pickup point", { ...basket, dropoffPointId: "phnom_penh" }, "0201 point"],
    ["another phone number", { ...basket, phone: "099 999 999" }, "0201 phone"],
    ["everything", { ...more, dropoffPointId: "phnom_penh", phone: "099 999 999" }, "0201 goods point phone"],
    ["only the spaces in the phone number", { ...basket, phone: "012345678" }, "0201"],
  ])("gives the first order, and says what is different, after changing to %s", async (_what, changed, result) => {
    network = allLost;
    await press();
    network = good;
    await press(changed);
    expect(text()).toBe(result);
    expect(placed.size).toBe(1);
  });

  it("orders what the buyer changed to on the next visit, once the first order was shown", async () => {
    network = allLost;
    await press();
    network = good;
    await press(more);
    open(h(Elsewhere));
    open(h(Form));
    await press(more);
    expect(text()).toBe("0202");
  });

  it("sends the changed order when the first one was not made", async () => {
    network = down;
    await press();
    network = good;
    await press({ ...more, dropoffPointId: "phnom_penh" });
    expect(text()).toBe("0201");
    expect(orders).toMatchObject([{ dropoffPoint: { id: "phnom_penh" } }]);
  });

  it("does not send a changed order until it knows about the first", async () => {
    network = allLost;
    await press();
    for (const check of [down, () => failure(500, "UNKNOWN")]) {
      network = (call, reach) => (call === "GET /orders" ? check(call, reach) : reach());
      await press(more);
      expect(text()).toBe("NETWORK");
    }
    expect(sent()).toBe(1);
  });

  it("makes one order when another basket was refused in between, also when the first request came late", async () => {
    let late = () => {};
    network = (call, reach) => { if (call === "POST /orders") late = () => void reach(); return lost(); };
    await press();
    network = (call, reach) => (call === "POST /orders" ? failure(409, "BASKET_CHANGED") : reach());
    await press(more);
    expect(text()).toBe("BASKET_CHANGED");
    late();
    network = good;
    await press();
    expect(text()).toBe("0201");
    expect(placed.size).toBe(1);
  });

  it("makes a new order from the same goods after the basket was empty", async () => {
    network = allLost;
    await press();
    // The buyer finds the order in My orders, and wants the same again later.
    open(h(Elsewhere));
    useBasket.setState({}, true);
    await pass(60 * MINUTE);
    useBasket.setState({ "SO-0031": { si_1: 2 } }, true);
    network = good;
    open(h(Form));
    await press();
    expect(text()).toBe("0202");
  });

  it("forgets it after a day", async () => {
    network = allLost;
    await press();
    await pass(24 * 60 * MINUTE);
    network = good;
    await press();
    expect(text()).toBe("0202");
  });

  it("does not take an older order with the same goods for this one", async () => {
    orders = [toOrder("0099", basket)];
    // Known, because the list was loaded.
    await client.fetchQuery(ordersQuery);
    network = (call, reach) => (call === "POST /orders" ? lost() : reach());
    await press();
    expect(text()).toBe("NETWORK");
    // Not known, but too old. It was made on another phone.
    reload();
    localStorage.clear();
    await pass(2 * MINUTE);
    open(h(Form));
    await press();
    expect(text()).toBe("NETWORK");
  });

  it.each(["{", "null", "[null]", '[{"key":"x"}]', '"text"'])("works when the phone holds %s", async (broken) => {
    localStorage.setItem(ATTEMPTS, broken);
    await press();
    expect(text()).toBe("0201");
  });

  it("works when storage is blocked", async () => {
    const blocked = () => { throw new Error("blocked"); };
    vi.stubGlobal("localStorage", { getItem: blocked, setItem: blocked, removeItem: blocked });
    network = allLost;
    await press();
    open(h(Elsewhere));
    open(h(Form));
    network = good;
    await press();
    expect(text()).toBe("0201");
    expect(placed.size).toBe(1);
    open(h(Elsewhere)); // Not kept for the next test.
  });
});

it("a refusal is an answer: the next basket is sent without asking first", async () => {
  network = (call, reach) => (call === "POST /orders" ? failure(409, "BASKET_CHANGED") : reach());
  await press();
  expect(text()).toBe("BASKET_CHANGED");
  network = good;
  await press(more);
  expect(text()).toBe("0201");
  expect(calls).toEqual(["POST /orders", "POST /orders"]);
});

it("sends nothing later when the phone was offline", async () => {
  act(() => onlineManager.setOnline(false));
  network = down;
  await press();
  expect(text()).toBe("NETWORK");
  network = good;
  act(() => onlineManager.setOnline(true));
  await pass(MINUTE);
  expect(placed.size).toBe(0);
});

it("puts the order in the cache, and refreshes orders and sales, also after an error", async () => {
  orders = [toOrder("0147", more)];
  const load = () => Promise.all([client.fetchQuery(ordersQuery), client.fetchQuery(openSalesQuery)]);
  const areOld = () => [["orders"], ["sales"]].map((key) => client.getQueryState(key)?.isInvalidated);
  await load();
  await press();
  expect(client.getQueryData(["orders", "0201"])).toMatchObject({ number: "0201" });
  expect(client.getQueryData(ordersQuery.queryKey)?.map(({ number }) => number)).toEqual(["0201", "0147"]);
  expect(areOld()).toEqual([true, true]);

  open(h(Elsewhere));
  open(h(Form));
  await load();
  network = () => failure(409, "BASKET_CHANGED");
  await press(more);
  expect(text()).toBe("BASKET_CHANGED");
  expect(areOld()).toEqual([true, true]);
});
