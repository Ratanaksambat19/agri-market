// @vitest-environment happy-dom
import { onlineManager, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, Activity, createElement as h, useEffect, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ApiError, BuyerOrder, BuyerSale, PlaceOrderInput } from "@agri/api";
import { AccessProvider } from "@/access";
import { useBasket } from "@/features/basket/store";
import { ordersQuery, usePlaceOrder } from "./orders";
import type { PlacedOrder } from "./placeOrder";
import { openSalesQuery } from "./sales";
import { startSession } from "./session";

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const KEYS = "agri-order-keys";

const item = (id: string, name: string, pricePerKg: number) => ({ id, name, pricePerKg, photoUrl: null, offeredKg: 99, leftKg: 99 });
const sale = (number: string, ...items: BuyerSale["items"]): BuyerSale =>
  ({ number, name: number, province: "", sellingDate: "2026-12-28", pickupDate: "2026-12-29", closesAt: "2026-12-28T08:00:00Z", isOpen: true, items });
const SALES = [
  sale("SO-0031", item("si_1", "Morning glory", 3000), item("si_2", "Long beans", 4500)),
  sale("SO-0032", item("si_7", "Cucumber", 2600), item("si_8", "Pumpkin", 2100)),
];

type Goods = Record<string, number>;
/** What Telegram calls each buyer, and never changes. */
const IDS: Record<string, number> = { dara: 1, sokha: 2 };
/** The names that buyers typed over their own. */
let names: Record<string, string> = {};

/** What the buyer sends, from the kg of each item. */
function order(goods: Goods, dropoffPointId = "sen_sok", phone = "012 345 678"): PlaceOrderInput {
  const sales = SALES.map(({ number, items }) => ({
    saleNumber: number,
    items: items.filter(({ id }) => goods[id]).map(({ id }) => ({ saleItemId: id, kg: goods[id] })),
  }));
  return { dropoffPointId, phone, sales: sales.filter(({ items }) => items.length > 0) };
}
const basket = order({ si_1: 2, si_7: 1 });

// ---------- A server that follows SRS 8.2: the key alone decides ----------

interface Made { number: string; buyer: string; key: string; input: PlaceOrderInput; at: number }
let made: Made[];
/** What the network does with POST /orders. The server does its work in `reach`. */
let network: (reach: () => Response) => Response | Promise<Response>;
/** Everything else, such as a sale or the list of orders. */
let others: (answer: () => Response) => Response;
let keys: (string | null)[];

const failure = (status: number, code: string) => Response.json({ code, message: "", requestId: "1" }, { status });
const serverTime = () => Date.now(); // eslint-disable-line no-restricted-properties -- this is the server

function toOrder({ number, input, at }: Made): BuyerOrder {
  return {
    number, status: "ordered", dropoffPoint: { id: input.dropoffPointId, name: "", address: "", hours: "", mapUrl: null },
    phone: input.phone.replace(/^0/, "+855").replace(/ /g, ""), placedAt: new Date(at).toISOString(), totalKg: 0, totalAmount: 0, readyKg: 0, readyAmount: 0,
    parts: input.sales.map(({ saleNumber, items }) => ({
      saleNumber, saleName: "", pickupDate: "2026-12-29", status: "ordered", amount: 0, totalKg: 0, readyAt: null, paidAt: null, paymentMethod: null,
      lines: items.map(({ saleItemId, kg }) => {
        const { name, pricePerKg } = SALES.flatMap(({ items }) => items).find(({ id }) => id === saleItemId)!;
        return { saleItemId, name, photoUrl: null, kg, pricePerKg, amount: kg * pricePerKg };
      }),
    })),
  };
}

function answer(call: string, init: RequestInit): Response {
  const headers = new Headers(init.headers);
  const buyer = headers.get("Authorization")?.replace("Bearer ", "") ?? "";
  const body = init.body ? JSON.parse(String(init.body)) : undefined;
  if (call === "POST /session") {
    const name = body.initData.replace("mock:", "");
    return Response.json({ token: name, expiresAt: "2026-12-29T08:00:00Z", buyer: { name: names[name] ?? name, username: null, phone: null, defaultPointId: null, locale: "km", canMessage: true } });
  }
  if (call === "GET /sales") return Response.json({ sales: SALES });
  if (call.startsWith("GET /sales/")) return Response.json(SALES.find(({ number }) => call.endsWith(number)));
  if (call === "GET /orders") return Response.json({ orders: made.filter((one) => one.buyer === buyer).map(toOrder).reverse(), nextCursor: null });
  const key = headers.get("Idempotency-Key")!;
  let one = made.find((one) => one.buyer === buyer && one.key === key);
  if (!one) {
    if ((body as PlaceOrderInput).sales.some(({ items }) => items.some(({ kg }) => kg > 99))) return failure(409, "BASKET_CHANGED");
    one = { number: String(201 + made.length).padStart(4, "0"), buyer, key, input: body, at: serverTime() };
    made.push(one);
  }
  return Response.json(toOrder(one));
}

async function server(url: string, init: RequestInit): Promise<Response> {
  const call = `${init.method} ${url.replace("/api/v1/buyer", "")}`;
  if (call === "POST /orders") keys.push(new Headers(init.headers).get("Idempotency-Key"));
  const response = await (call === "POST /orders" ? network(() => answer(call, init)) : others(() => answer(call, init)));
  response.headers.set("X-Server-Time", new Date(serverTime()).toISOString());
  return response;
}

const lost = (): never => { throw new TypeError("Failed to fetch"); };
const good: typeof network = (reach) => reach();
/** The server makes the order, but its answer gets lost. */
const answerLost: typeof network = (reach) => { reach(); return lost(); };
/** Nothing arrives. */
const down: typeof network = () => lost();
/** Only the first request goes wrong. */
const once = (wrong: typeof network): typeof network => (reach) => { network = good; return wrong(reach); };

// ---------- The app ----------

let client: QueryClient;
let root: Root;
const text = () => document.body.textContent;
const pass = (ms = 0) => act(() => vi.advanceTimersByTimeAsync(ms + 1));

const form = {} as ReturnType<typeof usePlaceOrder>;
const say = ({ number, placedEarlier, notAsSent }: PlacedOrder) => [number, placedEarlier && "earlier", ...notAsSent].filter(Boolean).join(" ");
function Form() {
  const place = usePlaceOrder();
  useEffect(() => { Object.assign(form, place); });
  if (place.error) return (place.error as ApiError).code ?? place.error.message;
  return place.data ? say(place.data) : place.status;
}
const Elsewhere = () => "elsewhere";

function open(screen: ReactNode) {
  const grant = { signedIn: true, permissions: {}, pointIds: [] };
  act(() => root.render(h(QueryClientProvider, { client }, h(AccessProvider, { grant, children: screen }))));
}
/** Long enough for the app to send three times. */
async function press(input = basket) {
  act(() => form.mutate(input));
  await pass(4 * SECOND);
}
const newClient = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
/** The app closes and opens again. Only what is on the phone is left. */
function reload() {
  open(null);
  client.clear();
  client = newClient();
  open(h(Form));
}
function leaveAndComeBack() {
  open(h(Elsewhere));
  open(h(Form));
}
async function signIn(buyer: string) {
  vi.stubGlobal("Telegram", { WebApp: { platform: "ios", initData: `mock:${buyer}`, initDataUnsafe: { user: { id: IDS[buyer] } } } });
  await startSession();
}

beforeEach(async () => {
  vi.useFakeTimers();
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("fetch", server);
  localStorage.clear();
  made = [];
  keys = [];
  names = {};
  network = good;
  others = (answer) => answer();
  client = newClient();
  root = createRoot(document.body.appendChild(document.createElement("div")));
  await signIn("dara");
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
    // The next screen takes a moment. Nothing is sent, so this also works without a signal.
    network = down;
    await press();
    expect(text()).toBe("0201");
    await press(order({ si_1: 2, si_7: 2 }));
    expect(text()).toBe("0201 earlier goods");
    expect(keys).toHaveLength(1);

    network = good;
    leaveAndComeBack();
    await press();
    expect(text()).toBe("0202");
  });

  it("from a double tap", async () => {
    act(() => { form.mutate(basket); form.mutate(basket); });
    await pass();
    expect(text()).toBe("0201");
    expect(keys).toHaveLength(1);
  });

  it.each([
    ["to another screen", h(Elsewhere)],
    ["on, and Next.js keeps the form hidden", h(Activity, { mode: "hidden", children: h(Form) })],
  ])("when the buyer goes %s before the answer, comes back and presses again", async (_where, next) => {
    const screen = h(Activity, { mode: "visible", children: h(Form) });
    open(screen);
    let arrive = () => {};
    network = (reach) => { const response = reach(); return new Promise((resolve) => { arrive = () => resolve(response); }); };
    await press();
    open(next);
    arrive();
    await pass();
    network = good;
    open(screen);
    await press();
    expect(text()).toBe("0201 earlier");
    expect(made).toHaveLength(1);
  });

  it("when another basket is sent before the answer to the first", async () => {
    let arrive = () => {};
    network = once((reach) => new Promise((resolve) => { arrive = () => resolve(reach()); }));
    await press();
    leaveAndComeBack();
    await press(order({ si_1: 5 }));
    expect(keys).toHaveLength(1);
    arrive();
    await pass();
    expect(text()).toBe("0201 earlier goods");
    expect(made).toHaveLength(1);
  });
});

describe("after a lost answer", () => {
  it.each<[string, typeof network]>([
    ["the server made the order", answerLost],
    ["the server got nothing", down],
    ["a server in between broke", (reach) => { reach(); return new Response("Bad gateway", { status: 502 }); }],
  ])("the app sends the same again by itself, when %s", async (_what, wrong) => {
    network = once(wrong);
    act(() => form.mutate(basket));
    await pass();
    expect(text()).toBe("pending");
    await pass(SECOND);
    expect(text()).toBe("0201");
    expect(keys).toHaveLength(2);
    expect(new Set(keys).size).toBe(1);
    expect(made).toHaveLength(1);
  });

  it("it is NETWORK after three times", async () => {
    network = answerLost;
    await press();
    expect(text()).toBe("NETWORK");
    await pass(MINUTE);
    expect(keys).toHaveLength(3);
  });

  it("nothing is sent again after a refusal, not even when the first answer was lost", async () => {
    network = () => failure(409, "BASKET_CHANGED");
    await press();
    expect(text()).toBe("BASKET_CHANGED");
    expect(keys).toHaveLength(1);
    let turn = 0;
    network = () => (turn++ === 0 ? lost() : failure(429, "TOO_MANY_REQUESTS"));
    await press();
    expect(text()).toBe("TOO_MANY_REQUESTS");
    expect(keys).toHaveLength(3);
  });

  it("an offline phone says so at once, and sends nothing later", async () => {
    act(() => onlineManager.setOnline(false));
    network = down;
    act(() => form.mutate(basket));
    await pass();
    expect(text()).toBe("NETWORK");
    network = good;
    act(() => onlineManager.setOnline(true));
    await pass(MINUTE);
    expect(made).toHaveLength(0);
  });
});

describe("one key, until the buyer has seen the order", () => {
  it.each<[string, () => unknown]>([
    ["presses again", () => {}],
    ["leaves the form and comes back", leaveAndComeBack],
    ["opens the app again", reload],
    ["empties the basket and fills it again", () => { useBasket.setState({ "SO-0031": { si_1: 2 } }, true); useBasket.setState({}, true); }],
    ["is told to wait a moment", () => { network = () => failure(429, "TOO_MANY_REQUESTS"); return press(order({ si_8: 1 })); }],
  ])("gives the first order when nobody knew about it and the buyer %s", async (_what, happens) => {
    network = answerLost;
    await press();
    await happens();
    network = good;
    await pass(60 * MINUTE);
    await press();
    expect(text()).toBe("0201 earlier");
    expect(form.data?.placedAt).toBe(new Date(made[0].at).toISOString());
    expect(made).toHaveLength(1);

    // Now the buyer knows, so this is a new order.
    leaveAndComeBack();
    await press();
    expect(text()).toBe("0202");
  });

  it.each<[string, PlaceOrderInput, string]>([
    ["more of the goods", order({ si_1: 2, si_7: 2 }), "goods"],
    ["as many kg of other goods", order({ si_2: 2, si_8: 1 }), "goods"],
    ["another pickup point", { ...basket, dropoffPointId: "phnom_penh" }, "point"],
    ["another phone number", { ...basket, phone: "099 999 999" }, "phone"],
    ["everything", order({ si_8: 3 }, "phnom_penh", "099 999 999"), "goods point phone"],
    ["only the spaces in the phone number", { ...basket, phone: "012345678" }, ""],
  ])("says what is not in the first order after changing to %s", async (_what, changed, different) => {
    network = answerLost;
    await press();
    network = good;
    await press(changed);
    expect(text()).toBe(`0201 earlier ${different}`.trim());
    expect(made).toHaveLength(1);
  });

  it("sends the changed order when the first one was not made, and does not say that it differs", async () => {
    network = down;
    await press();
    network = good;
    await press(order({ si_2: 2, si_8: 1 }, "phnom_penh"));
    expect(text()).toBe("0201");
    expect(made[0].input).toEqual(order({ si_2: 2, si_8: 1 }, "phnom_penh"));
  });

  it("makes one order when the first request comes late, after the basket changed", async () => {
    let late = () => {};
    network = (reach) => { late = () => void reach(); return new Response("", { status: 504 }); };
    await press();
    // As many kg, so only the goods tell which one it was.
    network = once((reach) => { late(); return reach(); });
    await press(order({ si_2: 2, si_8: 1 }));
    expect(text()).toBe("0201 earlier goods");
    expect(made).toHaveLength(1);
  });

  it("needs nothing but the order to say what is in it", async () => {
    network = down;
    await press();
    network = good;
    others = () => failure(500, "UNKNOWN");
    await press({ ...order({ si_2: 2, si_8: 1 }), phone: "099 999 999" });
    expect(text()).toBe("0201");
  });

  it("a refused phone number is not one of the possible ones", async () => {
    network = () => failure(400, "INVALID_INPUT");
    await press({ ...basket, phone: "12" });
    network = good;
    await press();
    expect(text()).toBe("0201");
    expect(new Set(keys).size).toBe(1);
  });

  it("does not take an order that succeeded a moment ago for the next one", async () => {
    await press();
    leaveAndComeBack();
    network = down;
    await press(order({ si_1: 1, si_8: 2 }));
    expect(text()).toBe("NETWORK");
    network = good;
    await press(order({ si_1: 1, si_8: 2 }));
    expect(text()).toBe("0202");
  });

  it("ends after a day without a press", async () => {
    network = answerLost;
    await press();
    network = good;
    await pass(24 * 60 * MINUTE + MINUTE);
    await press();
    expect(text()).toBe("0202");
  });
});

describe("on the phone", () => {
  it("each buyer has a key of their own, and finds it again", async () => {
    network = answerLost;
    await press();
    reload();
    network = good;
    await signIn("sokha");
    await press();
    expect(text()).toBe("0202");
    expect(new Set(keys).size).toBe(2);
    reload();
    await signIn("dara");
    await press(order({ si_8: 1 }));
    expect(text()).toBe("0201 earlier goods");
    expect(made.map(({ buyer }) => buyer)).toEqual(["dara", "sokha"]);
  });

  it("a buyer who types another name still has the same key", async () => {
    network = answerLost;
    await press();
    names = { dara: "Dara Sok" };
    reload();
    await signIn("dara");
    network = good;
    await press();
    expect(new Set(keys).size).toBe(1);
    expect(made).toHaveLength(1);
  });

  it("a key that another tab has started is not taken away", async () => {
    await press();
    // The other tab saw this order too, left its form and sent the next one.
    const next = { "#1": { key: "next", sent: [serverTime()] } };
    localStorage.setItem(KEYS, JSON.stringify(next));
    open(h(Elsewhere));
    expect(JSON.parse(localStorage.getItem(KEYS)!)).toEqual(next);
  });

  it.each(["{", "null", "[null]", '"text"', '{"#1":5}', '{"#1":{"key":"x"}}', '{"#1":{"key":"x","sent":[null]}}'])("works with %s there", async (broken) => {
    localStorage.setItem(KEYS, broken);
    await press();
    expect(text()).toBe("0201");
  });

  it("works when storage is blocked", async () => {
    const blocked = () => { throw new Error("blocked"); };
    vi.stubGlobal("localStorage", { getItem: blocked, setItem: blocked, removeItem: blocked });
    network = answerLost;
    await press();
    leaveAndComeBack();
    network = good;
    await press();
    expect(text()).toBe("0201 earlier");
    open(h(Elsewhere)); // Not kept for the next test.
  });
});

it("puts the order in the cache, and refreshes orders and sales, also after an error", async () => {
  const load = () => Promise.all([client.fetchInfiniteQuery(ordersQuery), client.fetchQuery(openSalesQuery)]);
  const areOld = () => [["orders"], ["sales"]].map((key) => client.getQueryState(key)?.isInvalidated);
  await press();
  leaveAndComeBack();
  await load();
  await press();
  expect(client.getQueryData(["orders", "0202"])).toMatchObject({ number: "0202" });
  expect(client.getQueryData(ordersQuery.queryKey)?.pages.flatMap(({ orders }) => orders).map(({ number }) => number)).toEqual(["0202", "0201"]);
  expect(areOld()).toEqual([true, true]);

  leaveAndComeBack();
  await load();
  await press(order({ si_1: 100 }));
  expect(text()).toBe("BASKET_CHANGED");
  expect(areOld()).toEqual([true, true]);
});

// Fixed seeds, so a failure is the same every time. The message has everything that happened.
it("what the buyer was told is what the server has, whatever happens", { timeout: 60_000 }, async () => {
  for (let run = 0; run < 300; run++) {
    let seed = run * 7919 + 1;
    const random = (below: number) => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return (seed >> 8) % below;
    };
    const pick = <T,>(all: readonly T[]) => all[random(all.length)];
    const story: string[] = [`run ${run}`];
    // Not expect(), because React Query keeps an error in a callback to itself.
    const problems: string[] = [];
    const right = (is: boolean, problem: string) => { if (!is) problems.push(`${problem}: ${story.join(", ")}`); };

    made = [];
    network = good;
    open(null);
    localStorage.clear();
    reload();
    const buyer = "dara";
    await signIn(buyer);

    const networks: Record<string, typeof network> = {
      good, down, answerLost,
      broken: (reach) => { if (random(2)) reach(); return new Response("", { status: 502 }); },
      late: (reach) => { setTimeout(reach, random(50) * SECOND); return new Response("", { status: 504 }); },
      slow: (reach) => new Promise((resolve) => {
        setTimeout(() => { const response = reach(); setTimeout(() => resolve(response), random(10) * SECOND); }, random(10) * SECOND);
      }),
      busy: () => failure(429, "TOO_MANY_REQUESTS"),
    };
    let goods: Goods = { si_1: 1 };
    let point = "sen_sok";
    let phone = "012345678";
    const told = new Set<string>();
    /** The buyer has seen an order, so the next press is for something new. */
    let isDone = false;

    /** The number goes along to the server, so the test knows which press made an order. The app does not look at it. */
    let presses = 0;
    const send = (times = 1) => {
      const input = { ...order(goods, point, phone), press: ++presses };
      const at = serverTime();
      story.push(`press ${JSON.stringify(goods)} ${point} ${phone}`);
      const onSuccess = (result: PlacedOrder) => {
        story.push(`told ${say(result)}`);
        const real = made.find(({ number }) => number === result.number)!;
        const isThis = (real.input as typeof input).press === input.press;
        const said = (what: "goods" | "point" | "phone") => result.notAsSent.includes(what);
        right(isDone || !told.has(real.number), "an old order for something new");
        right(real.buyer === buyer, "an order of another buyer");
        right(said("goods") === (JSON.stringify(real.input.sales) !== JSON.stringify(input.sales)), "goods");
        right(said("point") === (real.input.dropoffPointId !== input.dropoffPointId), "point");
        right(said("phone") === (real.input.phone !== input.phone), "phone");
        right(!result.placedEarlier || !isThis, "not placed earlier");
        // The phone's clock can be behind by as long as an answer took.
        right(result.placedEarlier || isThis || (real.at > at - 12 * SECOND && !said("goods") && !said("point")), "placed earlier");
        told.add(real.number);
        isDone = true;
      };
      for (let time = 0; time < times; time++) form.mutate(input, { onSuccess });
    };
    const change = () => {
      const id = pick(["si_1", "si_2", "si_7", "si_8"]);
      goods = { ...goods, [id]: random(3) };
      if (random(10) === 0) goods[id] = 100; // More than there is.
      if (Object.values(goods).every((kg) => kg === 0)) goods = { [id]: 1 };
    };

    for (let step = 0; step < 14; step++) {
      if (isDone && !form.isPending && random(3) > 0) {
        story.push("something new");
        leaveAndComeBack();
        await pass(random(90) * SECOND);
        isDone = false;
        change();
      }
      const what = pick(["press", "press", "press", "press", "double", "goods", "swap", "point", "phone", "leave", "reload", "wait", "network", "network", "buyer"]);
      if (what === "press" || what === "double") {
        act(() => send(what === "double" ? 2 : 1));
        await pass(pick([0, 4 * SECOND, 8 * SECOND]));
      } else if (what === "goods") change();
      else if (what === "swap") goods = { [pick(["si_1", "si_2"])]: 1 };
      else if (what === "point") point = pick(["sen_sok", "phnom_penh"]);
      else if (what === "phone") phone = pick(["012345678", "099999999"]);
      else if (what === "network") { const name = pick(Object.keys(networks)); network = networks[name]; story.push(name); }
      else {
        story.push(what);
        if (what === "leave") leaveAndComeBack();
        if (what === "wait") await pass(random(80) * SECOND);
        // The other buyer orders something, and then it is Dara again.
        if (what === "buyer") {
          reload();
          // Closing the app ends what it was sending. Here that goes on, so wait for it.
          await pass(5 * MINUTE);
          await signIn("sokha");
          await press();
          reload();
          await signIn("dara");
        }
        if (what === "reload") reload();
        // Leaving a form that has its order ends that key.
        if (what !== "wait") isDone = false;
      }
    }

    // At last everything works. Then the buyer has been told about each order.
    network = good;
    if (Object.values(goods).some((kg) => kg > 99)) goods = { si_1: 1 };
    await pass(5 * MINUTE);
    if (!isDone) { act(() => send()); await pass(10 * SECOND); }
    const orders = made.filter((one) => one.buyer === buyer).map(({ number }) => number);
    right(form.isSuccess && orders.every((number) => told.has(number)), `an order nobody was told about, in ${orders}`);
    expect(problems).toEqual([]);
  }
});
