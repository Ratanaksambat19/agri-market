// @vitest-environment happy-dom
import { QueryClientProvider } from "@tanstack/react-query";
import { act, createElement, useEffect, useState, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DraftInput, Permission, SaleDetail } from "@agri/api";
import { AccessProvider } from "@/access";
import { ApiContext, connect } from "@/api";
import { signIn } from "@/auth";
import { LIVE } from "./keys";
import { changeNewSale, useNewSale } from "@/lib/newSale";
import { useCreateDraft, useDeleteDraft, usePublishSale, useSale, useSales, useSaveDraft, useSetClosingTime } from "./sales";

// The real hooks, cache and API client, with a server that keeps sales, versions and pages like SRS 7.1 and 9.1.

const numberOf = (index: number) => `SO-${String(index).padStart(4, "0")}`;
const sale = (number: string, status: SaleDetail["status"] = "draft"): SaleDetail => ({
  number, name: `Sale ${number}`, province: { id: "kandal", name: "Kandal" }, status, sellingDate: "2026-12-28",
  pickupDate: "2026-12-29", closesAt: inCambodia("15:00"), itemCount: 0, offeredKg: 0, orderedKg: 0, buyerCount: 0,
  totalAmount: 0, orderCount: 0, collectedCount: 0, version: 1, items: [], points: [], channelPost: null,
});
const NEW: DraftInput = { name: "New", provinceId: "kandal", sellingDate: "2026-12-28", closingTime: "15:00", items: [] };

const inCambodia = (time: string) => new Date(`2026-12-28T${time}:00+07:00`).toISOString();

/** The server gives the number of the last row, without its letters. */
const cursorOf = (number: string) => String(Number(number.slice(3)));
const PAGE = 20;
let sales: SaleDetail[];
let requests: string[];
/** What a test wants to happen instead of the normal answer, by request. */
let instead: Record<string, () => Response | Promise<Response>>;
let root: Root;

const refuse = (status: number, code: string) => Response.json({ code, message: code, requestId: "req_1" }, { status });
const lost = () => Promise.reject(new TypeError("Failed to fetch"));
const change = (number: string, more: Partial<SaleDetail>) => {
  const old = sales.find((one) => one.number === number)!;
  const next = { ...old, ...more, version: old.version + 1 };
  sales = sales.map((one) => (one === old ? next : one));
  return next;
};

function answer(request: string, body: Record<string, string | number>): Response {
  const [method, address] = request.split(" ");
  const { pathname, searchParams } = new URL(address, "http://localhost");
  const [, , , number, action] = pathname.split("/");
  if (!number && method === "POST") {
    const draft = { ...sale(numberOf(sales.length + 1)), name: String(body.name) };
    sales = [draft, ...sales];
    return Response.json(draft, { status: 201 });
  }
  if (!number) {
    const cursor = searchParams.get("cursor");
    const start = cursor ? sales.findIndex((one) => cursorOf(one.number) === cursor) + 1 : 0;
    if (cursor && start === 0) return refuse(400, "INVALID_INPUT");
    const some = sales.slice(start, start + PAGE);
    return Response.json({ sales: some, nextCursor: start + PAGE < sales.length ? Number(cursorOf(some[PAGE - 1].number)) : null });
  }
  const old = sales.find((one) => one.number === number);
  if (!old) return refuse(404, "NOT_FOUND");
  if (method === "GET") return Response.json(old);
  if (action === "closing-time") return Response.json(change(number, { closesAt: inCambodia(String(body.closingTime)) }));
  if (old.status !== "draft") return refuse(409, "INVALID_STATUS");
  if (method === "DELETE") {
    sales = sales.filter((one) => one !== old);
    return new Response(null, { status: 204 });
  }
  if (action === "publish") return body.version === old.version ? Response.json(change(number, { status: "open" })) : refuse(409, "CHANGED");
  // Like the real one, a change has no version, so the last one wins.
  return "version" in body ? refuse(400, "INVALID_INPUT") : Response.json(change(number, { name: String(body.name) }));
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  sales = [sale("SO-0002"), { ...sale("SO-0001", "open"), closesAt: inCambodia("15:00") }];
  requests = [];
  instead = {};
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    const request = `${init.method} ${url.replace("/api/v1", "")}`;
    requests.push(request);
    await new Promise((resolve) => setTimeout(resolve, 5)); // On its way, long enough to draw what happens before the answer.
    return instead[request]?.() ?? answer(request, JSON.parse(String(init.body ?? "{}")));
  });
  signIn("distributor");
  root = createRoot(document.body);
});
afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

/** Lets time pass. The last 100 ms go in small steps, so the screen is drawn between one answer and the next. */
async function pass(ms = 100) {
  if (ms > 100) await act(() => vi.advanceTimersByTimeAsync(ms - 100));
  for (let step = 0; step < 50; step++) await act(() => vi.advanceTimersByTimeAsync(2));
}
const ALL: Permission[] = ["SALES.VIEW", "SALES.CREATE", "SALES.EDIT", "SALES.PUBLISH", "SALES.SET_CLOSING"];

/** Shows something inside one visit. Call `show` again for the next screen, with the same saved answers. */
function visit(permissions = ALL) {
  const { api, queryClient } = connect();
  const grant = { signedIn: true, permissions: Object.fromEntries(permissions.map((one) => [one, "ALL"])), pointIds: [] };
  return async (children: ReactNode) => {
    const inside = { grant, children };
    act(() => root.render(
      createElement(QueryClientProvider, { client: queryClient },
        createElement(ApiContext, { value: api },
          createElement(AccessProvider, inside))),
    ));
    await pass();
  };
}

/** A component that only calls hooks. `now()` gives what they returned last. */
function probe<T, Props extends object = object>(useHooks: (props: Props) => T) {
  const draws: T[] = [];
  const keep = (value: T) => void draws.push(value);
  function Probe(props: Props) {
    keep(useHooks(props));
    return null;
  }
  return { Probe, now: () => draws[draws.length - 1], draws };
}

/** Like the route of a sale: loads it, and gives it to a screen that changes with the status. */
function saleRoute<T>(useScreen: (sale: SaleDetail) => T, number = "SO-0002") {
  const screen = probe(({ sale }: { sale: SaleDetail }) => ({ sale, ...useScreen(sale) }));
  const { Probe } = screen;
  function Route() {
    const { data } = useSale(number);
    return data ? createElement(Probe, { key: data.status, sale: data }) : "Loading";
  }
  return { page: createElement(Route), now: screen.now, draws: screen.draws };
}

const rows = (list: { data?: { number: string }[] }) => list.data?.map(({ number }) => number);
const count = (request: string) => requests.filter((one) => one === request).length;

describe("the list", () => {
  const { Probe, now, draws } = probe(() => ({ ...useSales("in_progress") }));
  const page = createElement(Probe);
  const many = Array.from({ length: 45 }, (_, index) => numberOf(45 - index));
  beforeEach(() => {
    draws.length = 0;
    sales = many.map((number) => sale(number, "open"));
  });

  it("loads more until the end, and refreshes every page without losing or moving a row", async () => {
    await visit()(page);
    expect(rows(now())).toEqual(many.slice(0, 20));
    for (const length of [40, 45]) {
      expect(now().hasNextPage).toBe(true);
      act(() => void now().fetchNextPage());
      await pass();
      expect(rows(now())).toEqual(many.slice(0, length));
    }
    expect(now().hasNextPage).toBe(false);

    // Nothing new, so nothing is drawn again.
    const { data } = now();
    await pass(LIVE);
    expect(now().data).toBe(data);

    draws.length = 0;
    requests = [];
    sales = [sale("SO-0046", "open"), ...sales];
    await pass(LIVE);
    expect(requests).toHaveLength(3);
    expect(rows(now())).toEqual(["SO-0046", ...many]);
    // Never a moment with fewer rows.
    expect(new Set(draws.map((list) => list.data?.length))).toEqual(new Set([45, 46]));
  });

  it("loads the next page also when a refresh is on its way, and the other way round", async () => {
    await visit()(page);
    instead["GET /staff/sales?tab=in_progress"] = () => new Promise(() => {}); // A slow refresh.
    await pass(LIVE);
    expect(now().isRefetching).toBe(true);
    act(() => void now().fetchNextPage());
    await pass();
    expect(rows(now())).toEqual(many.slice(0, 40));

    instead = {};
    let arrive = () => {};
    const last = "GET /staff/sales?tab=in_progress&cursor=6";
    instead[last] = () => new Promise((resolve) => (arrive = () => resolve(answer(last, {}))));
    act(() => void now().fetchNextPage());
    await pass(LIVE); // The refresh waits its turn.
    instead = {};
    arrive();
    await pass();
    expect(rows(now())).toEqual(many);
  });

  it("asks once for a page that fails, with the condition for the end of the list", async () => {
    const next = "GET /staff/sales?tab=in_progress&cursor=26";
    instead[next] = () => refuse(429, "TOO_MANY_REQUESTS");
    const list = probe(() => {
      const { data, hasNextPage, isFetchingNextPage, isFetchNextPageError, fetchNextPage } = useSales("in_progress");
      // As in the comment of the hook.
      useEffect(() => {
        if (hasNextPage && !isFetchingNextPage && !isFetchNextPageError) void fetchNextPage();
      }, [hasNextPage, isFetchingNextPage, isFetchNextPageError, fetchNextPage]);
      return { data, isFetchNextPageError, fetchNextPage };
    });
    await visit()(createElement(list.Probe));
    await pass(LIVE - 1000);
    expect(count(next)).toBe(1);
    expect(list.now()).toMatchObject({ isFetchNextPageError: true, data: { length: 20 } });
    instead = {};
    act(() => void list.now().fetchNextPage()); // "Try again"
    await pass();
    expect(list.now().data).toHaveLength(45);
  });

  it("keeps the rows when a refresh or the next page fails", async () => {
    await visit()(page);
    instead["GET /staff/sales?tab=in_progress"] = lost;
    await pass(LIVE + 10_000);
    expect(now().isRefetchError).toBe(true);
    expect(rows(now())).toEqual(many.slice(0, 20));
    instead = { "GET /staff/sales?tab=in_progress&cursor=26": () => refuse(400, "INVALID_INPUT") };
    act(() => void now().fetchNextPage());
    await pass();
    expect(now().isFetchNextPageError).toBe(true);
    expect(rows(now())).toEqual(many.slice(0, 20));
    instead = {};
    act(() => void now().fetchNextPage());
    await pass();
    expect(rows(now())).toEqual(many.slice(0, 40));
  });

  it("gives PullToRefresh a promise that ends with the new rows", async () => {
    await visit()(page);
    sales = [sale("SO-0046", "open"), ...sales];
    const done = vi.fn();
    act(() => void now().refetch().then(done));
    await pass();
    expect(done).toHaveBeenCalledOnce();
    expect(rows(now())?.[0]).toBe("SO-0046");
  });
});

describe("changing a sale", () => {
  it("keeps the answer, and refreshes the lists", async () => {
    const list = probe(() => ({ ...useSales("in_progress") }));
    const { page, now } = saleRoute((data) => ({ save: useSaveDraft(data) }));
    await visit()([createElement(list.Probe, { key: "list" }), createElement("div", { key: "page" }, page)]);
    requests = [];
    act(() => now().save.mutate({ name: "Cabbage" }));
    await pass();
    expect(now().sale).toMatchObject({ name: "Cabbage", version: 2 });
    expect(list.now().data?.[0].name).toBe("Cabbage");
    // It looks for the change of someone else first.
    expect(requests).toEqual(["GET /staff/sales/SO-0002", "PATCH /staff/sales/SO-0002", "GET /staff/sales?tab=in_progress"]);
    // The next save has the new version.
    act(() => now().save.mutate({ name: "Pumpkin" }));
    await pass();
    expect(now().save.isSuccess).toBe(true);
  });

  it("does not let an older answer that comes late undo it", async () => {
    const { page, now } = saleRoute((data) => ({ set: useSetClosingTime(data) }), "SO-0001");
    await visit()(page);
    let arrive = () => {};
    const old = Response.json(sales[1]);
    instead["GET /staff/sales/SO-0001"] = () => new Promise((resolve) => (arrive = () => resolve(old)));
    await pass(LIVE);
    act(() => now().set.mutate("16:00"));
    await pass();
    arrive();
    await pass();
    expect(now().sale.closesAt).toBe(inCambodia("16:00"));
  });

  it("opens a new draft without waiting for it", async () => {
    const { Probe, now } = probe(() => useCreateDraft());
    const show = visit();
    await show(createElement(Probe));
    const done = vi.fn();
    act(() => now().mutate(NEW, { onSuccess: done }));
    await pass();
    expect(done.mock.lastCall?.[0]).toMatchObject({ number: "SO-0003" });
    const next = saleRoute(() => ({}), "SO-0003");
    instead["GET /staff/sales/SO-0003"] = () => new Promise(() => {});
    await show(next.page);
    expect(next.now().sale.name).toBe("New");
  });

  it("keeps what was filled in until the draft is saved", async () => {
    const { Probe, now } = probe(() => useCreateDraft());
    await visit()(createElement(Probe));
    changeNewSale(NEW);
    instead["POST /staff/sales"] = lost;
    act(() => now().mutate(NEW));
    await pass();
    expect(now().error).toMatchObject({ code: "NETWORK" });
    expect(useNewSale.getState()).toEqual(NEW);
    instead = {};
    act(() => now().mutate(NEW));
    await pass();
    expect(useNewSale.getState()).toEqual({});
  });

  // The new status opens another screen. The old one must still hear that it worked, or its message never shows.
  it("tells the screen before the new status takes it away", async () => {
    const { page, now } = saleRoute((data) => ({ publish: usePublishSale(data) }));
    await visit()(page);
    const done = vi.fn();
    act(() => now().publish.mutate(undefined, { onSuccess: done }));
    await pass();
    expect(now().sale.status).toBe("open");
    expect(done).toHaveBeenCalledOnce();
  });

  /** The request arrives, but its answer does not. */
  const cut = (request: string, body = {}) => () => {
    answer(request, body);
    return lost();
  };
  const PATCH = "PATCH /staff/sales/SO-0002";
  const PUBLISH = "POST /staff/sales/SO-0002/publish";
  const CLOSING = "PATCH /staff/sales/SO-0001/closing-time";

  it.each([["got lost", cut(PUBLISH, { version: 1 })], ["came as a broken page", () => {
    answer(PUBLISH, { version: 1 });
    return new Response("Bad gateway", { status: 502 });
  }]])("counts as opened when the sale is open but the answer %s", async (_, fail) => {
    const list = probe(() => ({ ...useSales("in_progress") }));
    const { page, now } = saleRoute((data) => ({ publish: usePublishSale(data) }));
    await visit()([createElement(list.Probe, { key: "list" }), createElement("div", { key: "page" }, page)]);
    instead[PUBLISH] = fail;
    const heard = { onSuccess: vi.fn(), onError: vi.fn() };
    act(() => now().publish.mutate(undefined, heard));
    await pass();
    expect(heard.onSuccess).toHaveBeenCalledOnce();
    expect(heard.onError).not.toHaveBeenCalled();
    expect(now().sale.status).toBe("open");
    expect(list.now().data?.[0].status).toBe("open");
    expect(count(PUBLISH)).toBe(1);
  });

  it("does not count as opened when someone else changed the sale and opened that", async () => {
    const { page, now } = saleRoute((data) => ({ publish: usePublishSale(data) }));
    await visit()(page);
    instead[PUBLISH] = () => {
      change("SO-0002", { name: "Theirs" });
      change("SO-0002", { status: "open" });
      return lost();
    };
    const heard = { onSuccess: vi.fn(), onError: vi.fn() };
    act(() => now().publish.mutate(undefined, heard));
    await pass();
    expect(heard.onSuccess).not.toHaveBeenCalled();
    expect(heard.onError.mock.lastCall?.[0]).toMatchObject({ code: "INVALID_STATUS" });
    expect(now().sale).toMatchObject({ name: "Theirs", status: "open" });
  });

  it("counts as saved when the closing time or the draft was saved but the answer got lost", async () => {
    const open = saleRoute((data) => ({ set: useSetClosingTime(data) }), "SO-0001");
    await visit()(open.page);
    instead[CLOSING] = cut(CLOSING, { closingTime: "16:00" });
    act(() => open.now().set.mutate("16:00"));
    await pass();
    expect(open.now().set).toMatchObject({ isSuccess: true, data: { closesAt: inCambodia("16:00") } });

    const draft = saleRoute((data) => ({ save: useSaveDraft(data) }));
    await visit()(draft.page);
    instead[PATCH] = cut(PATCH, { name: "Cabbage" });
    act(() => draft.now().save.mutate({ name: "Cabbage " }));
    await pass();
    expect(draft.now().save.isSuccess).toBe(true);
    // The next save has the right version.
    instead = {};
    act(() => draft.now().save.mutate({ name: "Pumpkin" }));
    await pass();
    expect(draft.now().save.isSuccess).toBe(true);
  });

  it("stays NETWORK when it did not work, or when nobody can tell, and sends nothing by itself", async () => {
    const { page, now } = saleRoute((data) => ({ publish: usePublishSale(data), save: useSaveDraft(data) }));
    const open = saleRoute((data) => ({ set: useSetClosingTime(data) }), "SO-0001");
    await visit()([createElement("div", { key: 1 }, page), createElement("div", { key: 2 }, open.page)]);
    instead = { [PUBLISH]: lost, [PATCH]: lost, [CLOSING]: lost };
    act(() => now().publish.mutate());
    act(() => now().save.mutate({ name: "Cabbage" }));
    act(() => open.now().set.mutate("16:00"));
    await pass(10_000);
    for (const { error } of [now().publish, now().save, open.now().set]) expect(error).toMatchObject({ code: "NETWORK" });

    // The sale opens, but the phone has no connection to see it.
    instead = { [PUBLISH]: cut(PUBLISH, { version: 1 }), "GET /staff/sales/SO-0002": lost };
    act(() => now().publish.mutate());
    await pass(10_000);
    expect(now().publish.error).toMatchObject({ code: "NETWORK" });
    expect([PUBLISH, PATCH, CLOSING].map(count)).toEqual([2, 1, 1]);
    // As soon as there is one, the open sale shows.
    instead = {};
    await pass(LIVE);
    expect(now().sale.status).toBe("open");
  });

  // Reporting this as saved would hide that the other person's values are there now.
  it.each<[string, Partial<SaleDetail>[], object]>([
    ["other values", [{ name: "Theirs" }], { name: "Mine" }],
    ["the same name but more changes", [{ name: "Theirs" }, { name: "Mine" }], { name: "Mine" }],
    ["another province", [{ name: "Mine", province: { id: "battambang", name: "Battambang" } }], { name: "Mine", provinceId: "kampong_thom" }],
    ["another day", [{ sellingDate: "2026-12-29" }], { sellingDate: "2026-12-30" }],
    ["another closing time", [{ closesAt: inCambodia("14:00") }], { closingTime: "16:00" }],
    ["a new name beside items that nobody changed", [{ name: "Theirs" }], { items: [] }],
    ["no items", [{ items: [] }], { items: [{ itemId: "it_1", offeredKg: 60 }] }],
  ])("does not count as saved when the draft has %s from someone else", async (_, theirs, mine) => {
    const { page, now } = saleRoute((data) => ({ save: useSaveDraft(data) }));
    await visit()(page);
    instead[PATCH] = () => {
      for (const more of theirs) change("SO-0002", more);
      return lost();
    };
    act(() => now().save.mutate(mine));
    await pass();
    expect(now().save.error).toMatchObject({ code: "NETWORK" });
    expect(now().sale.version).toBe(1);
  });
});

describe("when someone else was first", () => {
  it.each([
    ["saving", (data: SaleDetail) => useSaveDraft(data)],
    ["opening", (data: SaleDetail) => usePublishSale(data)],
  ] as const)("%s an old version gives CHANGED, together with the new version", async (_, useChange) => {
    const { page, now, draws } = saleRoute((data) => ({ change: useChange(data) }));
    await visit()(page);
    change("SO-0002", { name: "Theirs" });
    act(() => (now().change.mutate as (input: unknown) => void)({ name: "Mine" }));
    await pass();
    // The error never shows beside the old version.
    expect(draws.some(({ change, sale }) => change.isError && sale.version === 1)).toBe(false);
    expect(now().change.error).toMatchObject({ name: "ApiError", status: 409, code: "CHANGED" });
    expect(now().sale).toMatchObject({ name: "Theirs", version: 2 });
    expect(sales[0].name).toBe("Theirs");
  });

  it("saves nothing when it cannot look first", async () => {
    const { page, now } = saleRoute((data) => ({ save: useSaveDraft(data) }));
    await visit()(page);
    change("SO-0002", { name: "Theirs" });
    instead["GET /staff/sales/SO-0002"] = lost;
    act(() => now().save.mutate({ name: "Mine" }));
    await pass(10_000);
    expect(now().save.error).toMatchObject({ code: "NETWORK" });
    expect(count("PATCH /staff/sales/SO-0002")).toBe(0);
  });

  it("still gives CHANGED when the new version cannot be loaded", async () => {
    const { page, now } = saleRoute((data) => ({ publish: usePublishSale(data) }));
    await visit()(page);
    change("SO-0002", { name: "Theirs" });
    instead["GET /staff/sales/SO-0002"] = lost;
    act(() => now().publish.mutate());
    await pass(10_000);
    expect(now().publish.error).toMatchObject({ code: "CHANGED" });
  });

  // With a silent new version, saving would undo the other person's change.
  it("a draft never gets a new version by itself, also in the next step of the form", async () => {
    const show = visit();
    const first = saleRoute(() => ({}));
    await show(first.page);
    change("SO-0002", { name: "Theirs" });
    requests = [];
    await pass(LIVE);
    act(() => void window.dispatchEvent(new Event("visibilitychange")));
    act(() => void window.dispatchEvent(new Event("offline")));
    act(() => void window.dispatchEvent(new Event("online")));
    await pass();
    const next = saleRoute((data) => ({ save: useSaveDraft(data) }));
    await show(next.page);
    expect(count("GET /staff/sales/SO-0002")).toBeGreaterThan(1);
    expect(next.now().sale).toMatchObject({ name: "Sale SO-0002", version: 1 });
    act(() => next.now().save.mutate({ name: "Mine" }));
    await pass();
    expect(next.now().save.error).toMatchObject({ code: "CHANGED" });
    expect(next.now().sale.name).toBe("Theirs");
  });

  it("a draft that someone opens becomes an open sale, also when it was in the cache", async () => {
    const show = visit(["SALES.VIEW"]);
    const first = saleRoute(() => ({}));
    await show(first.page);
    // On the screen.
    change("SO-0002", { status: "open" });
    await pass(LIVE);
    expect(first.now().sale.status).toBe("open");

    // And after coming back to it, sooner or later.
    for (const away of [100, 4 * 60_000]) {
      sales = [sale("SO-0002"), sales[1]];
      const next = visit(["SALES.VIEW"]);
      await next(saleRoute(() => ({})).page);
      await next("list");
      change("SO-0002", { status: "open" });
      await pass(away);
      const again = saleRoute(() => ({}));
      await next(again.page);
      expect(again.now().sale.status).toBe("open");
    }
  });

  it("an open sale refreshes by itself", async () => {
    const { page, now } = saleRoute(() => ({}), "SO-0001");
    await visit()(page);
    change("SO-0001", { orderCount: 5 });
    await pass(LIVE);
    expect(now().sale.orderCount).toBe(5);
  });

  it("tells the screen about INVALID_STATUS before the new status takes it away", async () => {
    const { page, now } = saleRoute((data) => ({ publish: usePublishSale(data) }));
    await visit()(page);
    change("SO-0002", { status: "open" });
    const heard = vi.fn();
    act(() => now().publish.mutate(undefined, { onError: heard }));
    await pass();
    expect(heard.mock.lastCall?.[0]).toMatchObject({ code: "INVALID_STATUS" });
    expect(now().sale.status).toBe("open");
  });
});

describe("deleting a draft", () => {
  it("gives CHANGED with the new version when someone else changed it, and deletes nothing", async () => {
    const { page, now } = saleRoute((data) => ({ remove: useDeleteDraft(data) }));
    await visit()(page);
    change("SO-0002", { name: "Theirs" });
    act(() => now().remove.mutate());
    await pass();
    expect(now().remove.error).toMatchObject({ code: "CHANGED" });
    expect(now().sale.name).toBe("Theirs");
    expect(count("DELETE /staff/sales/SO-0002")).toBe(0);
    // Now the person has seen it.
    act(() => now().remove.mutate());
    await pass();
    expect(now().remove.isSuccess).toBe(true);
    expect(sales).toHaveLength(1);
  });

  it("deletes nothing when it cannot look first", async () => {
    const { page, now } = saleRoute((data) => ({ remove: useDeleteDraft(data) }));
    await visit()(page);
    instead["GET /staff/sales/SO-0002"] = lost;
    act(() => now().remove.mutate());
    await pass();
    expect(now().remove.error).toMatchObject({ code: "NETWORK" });
    expect(sales).toHaveLength(2);
  });

  it("takes it out of the list, and the screen stays until it closes", async () => {
    const list = probe(() => ({ ...useSales("in_progress") }));
    // The button is below the route, like DraftMenu.
    const { page, now } = saleRoute((data) => ({ remove: useDeleteDraft(data) }));
    const show = visit();
    await show(createElement(list.Probe));
    await show(page);
    const done = vi.fn();
    act(() => now().remove.mutate(undefined, { onSuccess: done }));
    await pass();
    expect(done).toHaveBeenCalledOnce();
    expect(document.body.textContent).not.toContain("Loading");

    instead["GET /staff/sales?tab=in_progress"] = () => new Promise(() => {});
    await show(createElement(list.Probe));
    expect(rows(list.now())).toEqual(["SO-0001"]);
    const again = probe(() => useSale("SO-0002"));
    await show(createElement(again.Probe));
    expect(again.now()).toMatchObject({ data: undefined, error: { code: "NOT_FOUND" } });
  });

  it("counts as done when it was gone already", async () => {
    const { page, now } = saleRoute((data) => ({ remove: useDeleteDraft(data) }));
    await visit()(page);
    instead["DELETE /staff/sales/SO-0002"] = () => {
      sales = sales.slice(1);
      return lost();
    };
    act(() => now().remove.mutate());
    await pass();
    expect(now().remove.error).toMatchObject({ code: "NETWORK" });
    instead = {};
    act(() => now().remove.mutate());
    await pass();
    expect(now().remove.isSuccess).toBe(true);
  });

  it("is refused when the sale has opened, and the screen gets the open sale", async () => {
    const { page, now } = saleRoute((data) => ({ remove: useDeleteDraft(data) }));
    await visit()(page);
    change("SO-0002", { status: "open" });
    act(() => now().remove.mutate());
    await pass();
    expect(now().sale.status).toBe("open");
  });
});

it("asks and sends nothing without the permission", async () => {
  const { Probe, now } = probe(() => {
    const [draft] = useState(() => sale("SO-0002"));
    return { list: useSales("in_progress"), sale: useSale("SO-0002"), save: useSaveDraft(draft) };
  });
  await visit(["ITEMS.VIEW"])(createElement(Probe));
  act(() => now().save.mutate({}));
  await pass();
  expect(now().save.error?.message).toBe("Not allowed: sales.edit");
  expect(requests).toEqual([]);
});
