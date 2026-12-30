// @vitest-environment happy-dom
import { QueryClientProvider } from "@tanstack/react-query";
import { act, createElement, useEffect } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Permission, SaleSummary } from "@agri/api";
import { AccessProvider } from "@/access";
import { ApiContext, connect } from "@/api";
import { signIn, signOut } from "@/auth";
import { LIVE } from "./keys";
import { useExport, useOrderTotals, useSaleOrders, useSortingList } from "./orders";

// The real hooks, cache and API client, with a server that has 45 orders and gives 20 at a time.

const saleWith = (status: SaleSummary["status"]): SaleSummary => ({
  number: "SO-0031", name: "Mixed vegetables", province: { id: "kandal", name: "Kandal" }, status, sellingDate: "2026-12-28",
  pickupDate: "2026-12-29", closesAt: "2026-12-28T08:00:00Z", itemCount: 0, offeredKg: 0, orderedKg: 0, buyerCount: 0,
  totalAmount: 0, orderCount: 0, collectedCount: 0,
});
const SALE = "/staff/sales/SO-0031";
const EXPORT = `POST ${SALE}/exports`;
const FILE = "/api/v1/staff/exports/abc";
const excel = { type: "ORDERS", format: "XLSX" } as const;

let orders: number[];
let requests: string[];
/** What a test wants to happen instead of the normal answer, by request. */
let instead: Record<string, () => Response | Promise<Response>>;
let root: Root;
const page = { href: "/start" };
const openWindow = vi.fn();

function answer(request: string): Response {
  if (request === EXPORT) return Response.json({ url: FILE, expiresAt: "2026-12-28T08:10:00Z" }, { status: 201 });
  if (!request.startsWith(`GET ${SALE}/orders`)) return Response.json([{ from: request }]);
  const cursor = /cursor=(\d+)/.exec(request)?.[1];
  const start = cursor ? orders.indexOf(Number(cursor)) + 1 : 0;
  const some = orders.slice(start, start + 20);
  return Response.json({
    orders: some.map((orderNumber) => ({ orderNumber })),
    nextCursor: start + 20 < orders.length ? some[19] : null,
  });
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  orders = Array.from({ length: 45 }, (_, index) => 145 - index);
  requests = [];
  instead = {};
  page.href = "/start";
  vi.stubGlobal("location", page);
  vi.stubGlobal("open", openWindow);
  vi.stubGlobal("fetch", async (url: string, { method }: RequestInit) => {
    const request = `${method} ${url.replace("/api/v1", "")}`;
    requests.push(request);
    await new Promise((resolve) => setTimeout(resolve, 5));
    return instead[request]?.() ?? answer(request);
  });
  signIn("distributor");
  root = createRoot(document.body);
});
afterEach(() => {
  act(() => root.unmount());
  expect(openWindow).not.toHaveBeenCalled(); // An iPhone blocks a window that opens after an answer.
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

/** Lets time pass, with everything that happens in it. */
const pass = (ms = 100) => act(() => vi.advanceTimersByTimeAsync(ms));

/** Draws a component that uses the hooks. `now()` gives what they returned last. */
async function open<T>(useHooks: () => T, permissions: Permission[] = ["ORDERS.VIEW", "ORDERS.EXPORT"]) {
  const { api, queryClient } = connect();
  const grant = { signedIn: true, permissions: Object.fromEntries(permissions.map((one) => [one, "ALL"])), pointIds: [] };
  const draws: T[] = [];
  const keep = (value: T) => void draws.push(value);
  function Screen() {
    keep(useHooks());
    return null;
  }
  const inside = { grant, children: createElement(Screen) };
  act(() => root.render(
    createElement(QueryClientProvider, { client: queryClient },
      createElement(ApiContext, { value: api },
        createElement(AccessProvider, inside))),
  ));
  await pass();
  return { now: () => draws[draws.length - 1], draws };
}

it("loads more orders until the end, and shows new ones without losing or repeating a row", async () => {
  const { now, draws } = await open(() => ({ ...useSaleOrders(saleWith("open")) }));
  const shown = () => now().data?.map(({ orderNumber }) => Number(orderNumber));
  expect(shown()).toEqual(orders.slice(0, 20));
  // An order that comes in between two pages must not push a row onto the next page.
  orders = [146, ...orders];
  act(() => void now().fetchNextPage());
  await pass();
  expect(shown()).toEqual(orders.slice(1, 41));
  act(() => void now().fetchNextPage());
  await pass();
  expect(now().hasNextPage).toBe(false);
  draws.length = 0;
  await pass(LIVE);
  expect(shown()).toEqual(orders);
  expect(new Set(draws.map(({ data }) => data?.length))).toEqual(new Set([45, 46]));
});

it("asks once for a page that fails, with the condition for the end of the list", async () => {
  const next = `GET ${SALE}/orders?cursor=126`;
  instead[next] = () => Response.json({ code: "TOO_MANY_REQUESTS" }, { status: 429 });
  const { now } = await open(() => {
    const { data, hasNextPage, isFetchingNextPage, isFetchNextPageError, fetchNextPage } = useSaleOrders(saleWith("open"));
    // As in the comment of the hook.
    useEffect(() => {
      if (hasNextPage && !isFetchingNextPage && !isFetchNextPageError) void fetchNextPage();
    }, [hasNextPage, isFetchingNextPage, isFetchNextPageError, fetchNextPage]);
    return { data, isFetchNextPageError, fetchNextPage };
  });
  await pass(LIVE - 1000);
  expect(requests.filter((request) => request === next)).toHaveLength(1);
  expect(now()).toMatchObject({ isFetchNextPageError: true, data: { length: 20 } });
  instead = {};
  act(() => void now().fetchNextPage()); // "Try again"
  await pass();
  expect(now().data).toHaveLength(45);
});

it("keeps the orders when a refresh fails half way", async () => {
  const { now } = await open(() => ({ ...useSaleOrders(saleWith("open")) }));
  act(() => void now().fetchNextPage());
  await pass();
  instead[`GET ${SALE}/orders?cursor=126`] = () => Response.json({ code: "INVALID_INPUT" }, { status: 400 });
  await pass(LIVE);
  expect(now().isRefetchError).toBe(true);
  expect(now().data).toHaveLength(40);
});

it("asks only for what the status of the sale allows", async () => {
  const reads = (status: SaleSummary["status"]) => () => {
    const sale = saleWith(status);
    return [useOrderTotals(sale), useSaleOrders(sale), useSortingList(sale)];
  };
  const [totals, list, sorting] = [`GET ${SALE}/order-totals`, `GET ${SALE}/orders`, `GET ${SALE}/sorting-list`];
  for (const [status, expected] of [["draft", []], ["open", [totals, list]], ["closed", [totals, list, sorting]], ["packing", [totals, list, sorting]], ["completed", [totals, list, sorting]]] as const) {
    requests = [];
    await open(reads(status));
    expect(requests).toEqual(expected);
  }
});

it("opens the file on the same page after a slow answer", async () => {
  const { now } = await open(() => useExport(saleWith("closed")));
  instead[EXPORT] = () => new Promise((resolve) => setTimeout(() => resolve(answer(EXPORT)), 8000));
  act(() => now().mutate(excel));
  await pass(5000);
  expect(now().isPending).toBe(true);
  expect(page.href).toBe("/start");
  await pass(5000);
  expect(page.href).toBe(FILE);
  expect(now().isSuccess).toBe(true);
});

it.each([
  ["a refusal", () => Response.json({ code: "INVALID_STATUS" }, { status: 409 }), "INVALID_STATUS"],
  ["a lost connection", () => Promise.reject(new TypeError("Failed to fetch")), "NETWORK"],
])("opens nothing after %s, and gives the error", async (_, fail, code) => {
  const { now } = await open(() => useExport(saleWith("closed")));
  instead[EXPORT] = fail;
  act(() => now().mutate(excel));
  await pass();
  expect(now().error).toMatchObject({ name: "ApiError", code });
  expect(page.href).toBe("/start");
});

// The file has names of buyers.
it.each([
  ["signed out", signOut],
  ["signed out, and someone else is here", () => {
    signOut();
    signIn("viewer");
  }],
])("opens nothing when the person has %s before the answer", async (_, leave) => {
  const { now } = await open(() => useExport(saleWith("closed")));
  act(() => now().mutate(excel));
  act(leave);
  await pass(10_000);
  expect(requests).toEqual([EXPORT]);
  expect(page.href).toBe("/start");
});

it("exports nothing without the permission, or for a draft", async () => {
  for (const [status, permissions] of [["closed", ["ORDERS.VIEW"]], ["draft", ["ORDERS.EXPORT"]]] as const) {
    const { now } = await open(() => useExport(saleWith(status)), [...permissions]);
    act(() => now().mutate(excel));
    await pass();
    expect(now().error?.message).toBe("Not allowed: orders.export");
  }
  expect(requests).toEqual([]);
});
