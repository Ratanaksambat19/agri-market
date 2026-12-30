// @vitest-environment happy-dom
import { onlineManager, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, createElement as h } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { BuyerSale } from "@agri/api";
import { AccessProvider } from "@/access";
import { LIVE } from "./live";
import { openSalesQuery, useOpenSales, useSale, useSalesByNumber } from "./sales";

const sale = (number: string, leftKg: number, isOpen = true): BuyerSale => ({
  number, name: number, province: "Kampong Thom", sellingDate: "2026-12-28", pickupDate: "2026-12-29", closesAt: "2026-12-28T08:00:00Z", isOpen,
  items: [{ id: `item-${number}`, name: "Cucumber", photoUrl: null, pricePerKg: 2500, offeredKg: 50, leftKg }],
});

/** What the server has. The list holds only the open ones. */
let sales: BuyerSale[];
/** The status for a path, instead of an answer. */
let refuse: Record<string, number>;
let calls: string[];
/** Set it to make every answer wait until release(). */
let waiting: Promise<void> | undefined;
let release: () => void;

async function server(url: string, { signal }: RequestInit): Promise<Response> {
  const path = url.replace("/api/v1/buyer/", "");
  calls.push(path);
  const found = path === "sales" ? { sales: sales.filter(({ isOpen }) => isOpen) } : sales.find(({ number }) => path === `sales/${number}`);
  const status = refuse[path] ?? (found ? 200 : 404);
  await waiting;
  signal?.throwIfAborted();
  return Response.json(status === 200 ? found : { code: status === 404 ? "NOT_FOUND" : "UNKNOWN", message: "", requestId: "1" }, { status });
}
const holdAnswers = () => {
  waiting = new Promise((resolve) => {
    release = () => { waiting = undefined; resolve(); };
  });
};

let client: QueryClient;
let root: Root;
const text = () => document.body.textContent;
/** One ms more, because React Query tells the screen a moment after the answer. */
const pass = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms + 1));

const kg = (one: BuyerSale) => `${one.number}: ${one.items[0].leftKg}${one.isOpen ? "" : " closed"}`;
/** What a screen would show. */
const shown = (query: { data?: BuyerSale | BuyerSale[]; isError: boolean }) =>
  query.data ? [query.data].flat().map(kg).join(", ") || "nothing" : query.isError ? "error" : "loading";

const List = () => shown(useOpenSales());
const Sale = ({ number = "SO-0031" }) => shown(useSale(number));
const Basket = ({ numbers = ["SO-0031", "SO-0032"] }) => shown(useSalesByNumber(numbers));

/** Goes to another screen. The first text is what the buyer sees before any answer. */
function open(screen: ReturnType<typeof h>) {
  const grant = { signedIn: true, permissions: {}, pointIds: [] };
  act(() => root.render(h(QueryClientProvider, { client }, h(AccessProvider, { grant, children: screen }))));
  return text();
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("fetch", server);
  sales = [sale("SO-0031", 20), sale("SO-0032", 30)];
  refuse = {};
  calls = [];
  waiting = undefined;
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

it("opens a sale from the list with no empty screen first, and asks for the newest version at once", async () => {
  open(h(List));
  await pass(0);
  expect(text()).toBe("SO-0031: 20, SO-0032: 30");
  sales = [sale("SO-0031", 5), sale("SO-0032", 30)];
  holdAnswers();
  expect(open(h(Sale))).toBe("SO-0031: 20");
  release();
  await pass(0);
  expect(text()).toBe("SO-0031: 5");
});

it("shows what the list has, not the older copy of the last visit", async () => {
  open(h(Sale));
  await pass(0);
  expect(text()).toBe("SO-0031: 20");
  sales = [sale("SO-0031", 5)];
  open(h(List));
  await pass(0);
  holdAnswers();
  expect(open(h(Sale))).toBe("SO-0031: 5");
});

it("shows the newest copy when the basket has a newer one than the list", async () => {
  open(h(List));
  await pass(0);
  sales = [sale("SO-0031", 5), sale("SO-0032", 30)];
  open(h(Basket));
  await pass(0);
  holdAnswers();
  expect(open(h(Sale))).toBe("SO-0031: 5");
});

it("keeps the list's copy on screen on a weak signal, however often it tries, until an answer comes", async () => {
  // As in the app, which tries again before it calls it an error.
  client.setDefaultOptions({ queries: { retry: 2 } });
  open(h(List));
  await pass(0);
  refuse["sales/SO-0031"] = 500;
  open(h(Sale));
  for (const time of [5_000, LIVE, 60_000]) {
    await pass(time);
    expect(text()).toBe("SO-0031: 20");
  }
  refuse = {};
  sales = [sale("SO-0031", 5)];
  await pass(LIVE + 5_000);
  expect(text()).toBe("SO-0031: 5");
});

it("is an error when the sale cannot load and the phone has no copy", async () => {
  refuse["sales/SO-0031"] = 500;
  open(h(Sale));
  await pass(0);
  expect(text()).toBe("error");
});

it("keeps the rest of the basket on a weak signal when a sale is taken out", async () => {
  client.setDefaultOptions({ queries: { retry: 2 } });
  open(h(Basket));
  await pass(0);
  refuse = { "sales/SO-0031": 500, "sales/SO-0032": 500 };
  expect(open(h(Basket, { numbers: ["SO-0032"] }))).toBe("SO-0032: 30");
  await pass(60_000);
  expect(text()).toBe("SO-0032: 30");
  // Alone in the basket now, and then nothing is left.
  expect(open(h(Basket, { numbers: [] }))).toBe("nothing");
});

it("keeps the sale on screen when only a refresh fails, and refreshes every 10 seconds", async () => {
  open(h(Sale));
  await pass(0);
  refuse["sales/SO-0031"] = 500;
  await pass(LIVE);
  expect(calls).toEqual(["sales/SO-0031", "sales/SO-0031"]);
  expect(text()).toBe("SO-0031: 20");
  refuse = {};
  sales = [sale("SO-0031", 0, false)];
  await pass(LIVE);
  expect(text()).toBe("SO-0031: 0 closed");
});

it("opens the sale from the list on an offline phone, and brings it up to date when the connection returns", async () => {
  open(h(List));
  await pass(0);
  onlineManager.setOnline(false);
  sales = [sale("SO-0031", 5)];
  expect(open(h(Sale))).toBe("SO-0031: 20");
  await pass(60_000);
  expect(text()).toBe("SO-0031: 20");
  onlineManager.setOnline(true);
  await pass(0);
  expect(text()).toBe("SO-0031: 5");
});

it("does not fill the cache with sales that nobody opened", async () => {
  await client.fetchQuery(openSalesQuery);
  expect(client.getQueryCache().getAll()).toHaveLength(1);
});

it("a basket waits for all sales, in the basket's order", async () => {
  sales = [sale("SO-0031", 20), sale("SO-0032", 30), sale("SO-0030", 0, false)];
  await client.fetchQuery(openSalesQuery);
  holdAnswers();
  // The closed one is not in the list.
  expect(open(h(Basket, { numbers: ["SO-0032", "SO-0030", "SO-0031"] }))).toBe("loading");
  release();
  await pass(0);
  expect(text()).toBe("SO-0032: 30, SO-0030: 0 closed, SO-0031: 20");
});

it("a basket is an error when one sale fails, and not half a basket", async () => {
  refuse["sales/SO-0032"] = 500;
  open(h(Basket));
  await pass(0);
  expect(text()).toBe("error");
});

it("a basket with no sales is ready at once and asks nothing, also offline", async () => {
  expect(open(h(Basket, { numbers: [] }))).toBe("nothing");
  await pass(LIVE * 3);
  onlineManager.setOnline(false);
  await pass(LIVE);
  expect(text()).toBe("nothing");
  expect(calls).toEqual([]);
});

it("a sale that does not exist is left out, and does not hide the others", async () => {
  open(h(Basket, { numbers: ["SO-9999", "SO-0032"] }));
  await pass(1000);
  expect(text()).toBe("SO-0032: 30");
  // Alone, that is an empty answer and not an error.
  open(h(Basket, { numbers: ["SO-9999"] }));
  await pass(1000);
  expect(text()).toBe("nothing");
});

it("asks again before it believes that a sale does not exist", async () => {
  open(h(Basket));
  await pass(0);
  refuse["sales/SO-0031"] = 404;
  await pass(LIVE);
  refuse = {};
  await pass(1000);
  expect(text()).toBe("SO-0031: 20, SO-0032: 30");
});

it("shows a sale that was wrongly missing when the buyer adds it again", async () => {
  await client.fetchQuery(openSalesQuery);
  open(h(Basket));
  refuse["sales/SO-0031"] = 404;
  await pass(1000);
  expect(text()).toBe("SO-0032: 30");
  open(h(List));
  await pass(1000);
  refuse = {};
  expect(open(h(Basket))).toBe("SO-0031: 20, SO-0032: 30");
});

it("shows a closed sale again on a weak signal after a look at another screen", async () => {
  sales = [sale("SO-0031", 0, false), sale("SO-0032", 30)];
  open(h(Basket));
  await pass(0);
  open(h(List));
  await pass(1000);
  refuse = { "sales/SO-0031": 500, "sales/SO-0032": 500 };
  expect(open(h(Basket))).toBe("SO-0031: 0 closed, SO-0032: 30");
});

it("a sale that closes stays in the basket, marked as closed", async () => {
  open(h(Basket));
  await pass(0);
  sales = [sale("SO-0031", 20, false), sale("SO-0032", 30)];
  await pass(LIVE);
  expect(text()).toBe("SO-0031: 20 closed, SO-0032: 30");
});

it("taking a sale out keeps the newest version of the rest on screen", async () => {
  // The list is older than the basket.
  await client.fetchQuery(openSalesQuery);
  sales = [sale("SO-0031", 20), sale("SO-0032", 4)];
  await pass(1000);
  open(h(Basket));
  await pass(0);
  holdAnswers();
  expect(open(h(Basket, { numbers: ["SO-0032"] }))).toBe("SO-0032: 4");
});

it("a sale named in the address cannot meet the basket's own data", async () => {
  open(h(Basket, { numbers: [] }));
  await pass(0);
  open(h(Sale, { number: "several" }));
  await pass(0);
  expect(text()).toBe("error");
});
