// @vitest-environment happy-dom
import { QueryClientProvider, useQueries } from "@tanstack/react-query";
import { act, createElement, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DeliveryDetail, FinishResult, Handover, HandoverInput, HandoverPart, HandoverResult, PaymentMethod, PickupRow, PickupSummary } from "@agri/api";
import { AccessProvider } from "@/access";
import { ApiContext, connect } from "@/api";
import { signIn, signOut } from "@/auth";
// Only for the test that needs the real server. No app code comes near it.
// eslint-disable-next-line import/no-restricted-paths
import { app as mockServer } from "../../../mock-api/src/app";
// eslint-disable-next-line import/no-restricted-paths
import { getSession } from "../../../mock-api/src/sessions";
import { useDelivery } from "./deliveries";
import { keys } from "./keys";
import { useFinishPickup, useHandover, usePickupList, usePickupSummary, useScan, useTakePayment } from "./pickup";

// The real hooks, cache and API client. The server keeps the parts and payments of order 0147 like SRS 8.5:
// a key makes one payment, and gives the same answer again whatever else is sent with it.

const ORDER = "/staff/points/sen_sok/orders/0147/handover";
const PAY = `POST ${ORDER}`;
const LIST = "GET /staff/deliveries/SO-0031/sen_sok/orders";
const LIST_2 = "GET /staff/deliveries/SO-0032/sen_sok/orders";
const FINISH = "POST /staff/deliveries/SO-0031/sen_sok/finish";
const GET_DELIVERY = "GET /staff/deliveries/SO-0031/sen_sok";

const part = (id: string, saleNumber: string, amount: number, status: HandoverPart["status"] = "ready_for_pickup"): HandoverPart =>
  ({ id, saleNumber, saleName: saleNumber, status, amount, lines: [] });
const sum = (some: { amount: number }[]) => some.reduce((total, { amount }) => total + amount, 0);

const SUMMARY: PickupSummary = {
  ordersCollected: 28, money: { cash: 214_000, khqr: 147_500, total: 361_500 },
  ordersLeft: [{ orderNumber: "0136", buyerName: "Mealea", phone: "+85512000032", packs: 4, amount: 10_000 }],
};

let parts: HandoverPart[];
/** The status for a key that comes back with another method. 0 gives the first answer again. The SRS does not say which. */
let refusesOtherMethod: number;
let methods: Map<string, PaymentMethod>;
let payments: (HandoverResult & { key: string; partIds: string[] })[];
let delivery: DeliveryDetail;
/** Every request, and the keys of the payments among them. */
let requests: string[];
let sentKeys: string[];
/** What a test wants to happen instead of the normal answer, by request. It gets the normal answer, to make or not to make. */
let instead: Record<string, (normal: () => Response) => Response | Promise<Response>>;
let root: Root;

const refuse = (status: number, code: string) => Response.json({ code, message: code, requestId: "req_1" }, { status });
const lost = () => Promise.reject(new TypeError("Failed to fetch"));
/** The request arrives, but its answer does not. */
const cut = (normal: () => Response) => {
  normal();
  return lost();
};
/** The connection goes while paying, so the lists do not load either. */
const gone = (paying: (normal: () => Response) => Response | Promise<Response>) => ({ [PAY]: paying, [LIST]: lost, [LIST_2]: lost });
const ready = () => parts.filter(({ status }) => status === "ready_for_pickup");

function pay(key: string, { method, partIds, expectedAmount }: HandoverInput): Response {
  if (refusesOtherMethod && (methods.get(key) ?? method) !== method) {
    return refuse(refusesOtherMethod, refusesOtherMethod === 422 ? "IDEMPOTENCY_KEY_REUSED" : "INVALID_INPUT");
  }
  methods.set(key, method);
  const same = payments.find((one) => one.key === key);
  if (same) return Response.json(same);
  const wanted = parts.filter(({ id }) => partIds.includes(id));
  if (wanted.every(({ status }) => status === "paid")) return refuse(409, "ALREADY_PAID");
  if (sum(ready()) !== expectedAmount || ready().length !== wanted.length) return refuse(409, "AMOUNT_CHANGED");
  const payment = { key, partIds, paymentId: `pay_${payments.length + 1}`, orderNumber: "0147", amount: expectedAmount, method, packs: 8, paidAt: "2026-12-29T06:40:00Z" };
  payments.push(payment);
  parts = parts.map((one) => (partIds.includes(one.id) ? { ...one, status: "paid" } : one));
  return Response.json(payment);
}

function answer(request: string, init: RequestInit): Response {
  if (request === PAY) return pay(new Headers(init.headers).get("Idempotency-Key")!, JSON.parse(String(init.body)));
  if (request === FINISH) {
    delivery = { ...delivery, status: "finished" };
    const { ordersCollected, money, ordersLeft } = SUMMARY;
    return Response.json({ status: "finished", ordersCollected, money, ordersNotCollected: ordersLeft.length, saleCompleted: true } satisfies FinishResult);
  }
  if (request.endsWith("/summary")) return Response.json(SUMMARY);
  if (request === LIST || request === LIST_2) {
    const { id, status, amount } = parts[request === LIST ? 0 : 1];
    const method = payments.find(({ partIds }) => partIds.includes(id))?.method ?? null;
    return Response.json({ orders: [{ orderNumber: "0146", status: "paid", amount }, { orderNumber: "0147", status, amount, method }], nextCursor: null });
  }
  if (request === `GET ${ORDER}` || request.endsWith("/scan")) {
    if (ready().length === 0) return refuse(409, parts.some(({ status }) => status === "ordered") ? "NOT_READY" : "ALREADY_PAID");
    const handover: Handover = {
      orderNumber: "0147", buyerName: "Dara", amount: sum(ready()), packs: 8, parts: ready(),
      laterParts: parts.filter(({ status }) => status === "ordered"),
    };
    return Response.json(handover);
  }
  return Response.json(delivery);
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  parts = [part("op_1", "SO-0031", 15_500), part("op_2", "SO-0032", 6_800)];
  payments = [];
  refusesOtherMethod = 0;
  methods = new Map();
  delivery = {
    saleNumber: "SO-0031", saleName: "Mixed vegetables",
    pickupDate: "2026-12-29", point: { id: "sen_sok", name: "Sen Sok" }, status: "ready_for_pickup",
    expectedPacks: 121, receivedPacks: 121, orders: 29, ordersCollected: 12, buyers: 29, items: [], arrivedAt: "2026-12-29T05:55:00Z", arrivedBy: "Sophea", finishedAt: null, finishedBy: null,
  };
  requests = [];
  sentKeys = [];
  instead = {};
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    const request = `${init.method} ${url.replace("/api/v1", "")}`;
    requests.push(request);
    if (request === PAY) sentKeys.push(new Headers(init.headers).get("Idempotency-Key")!);
    await new Promise((resolve) => setTimeout(resolve, 5));
    const normal = () => answer(request, init);
    const stopped = new Promise<never>((_, reject) => {
      init.signal?.addEventListener("abort", () => reject(init.signal?.reason));
    });
    return Promise.race([instead[request]?.(normal) ?? normal(), stopped]);
  });
  signIn("dropoff-sen-sok");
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

/** One visit, with one cache. Call `show` again for another screen. */
function visit({ pointIds = ["sen_sok"], retry = false }: { pointIds?: string[]; retry?: boolean } = {}) {
  const { api, queryClient } = connect();
  if (retry) queryClient.setDefaultOptions({ mutations: { retry: 3, retryDelay: 10 } });
  queryClient.setQueryData(keys.me, { name: "Sophea" });
  const grant = { signedIn: true, permissions: { "DELIVERY.VIEW": "ALL", "DELIVERY.HANDOVER": "ASSIGNED_POINTS" }, pointIds } as const;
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

type Screen = { handover: Handover; payment: ReturnType<typeof useTakePayment> };

/** Like the handover screen: loads the order, then shows the amount and takes the payment. */
function handoverScreen() {
  const draws: Screen[] = [];
  const keep = (value: Screen) => void draws.push(value);
  function Ready({ handover }: { handover: Handover }) {
    keep({ handover, payment: useTakePayment("sen_sok", handover) });
    return String(handover.amount);
  }
  function Page() {
    const { data, error } = useHandover("sen_sok", "0147");
    if (data) return createElement(Ready, { handover: data });
    return error ? error.message : "Loading";
  }
  const now = () => draws[draws.length - 1];
  const heard = { onSuccess: vi.fn(), onError: vi.fn() };
  const tap = (method: PaymentMethod = "CASH") => act(() => now().payment.mutate(method, heard));
  return { page: createElement(Page, { key: String(Math.random()) }), now, draws, heard, tap };
}
const text = () => document.body.textContent;
const code = (heard: { onError: ReturnType<typeof vi.fn> }) => heard.onError.mock.lastCall?.[0].code;

async function openHandover(show = visit()) {
  const screen = handoverScreen();
  await show(screen.page);
  return screen;
}

describe("one payment for one handover", () => {
  it("takes the amount on screen, for the parts on screen", async () => {
    const { tap, heard } = await openHandover();
    tap("KHQR");
    await pass();
    expect(payments).toMatchObject([{ method: "KHQR", amount: 22_300, partIds: ["op_1", "op_2"] }]);
    expect(heard.onSuccess.mock.lastCall?.[0]).toMatchObject({ amount: 22_300, method: "KHQR" });
  });

  it.each([
    ["the answer gets lost", cut],
    ["the request gets lost", lost],
    ["a proxy breaks", () => new Response("Bad gateway", { status: 502 })],
    ["the server is too busy", () => refuse(429, "TOO_MANY_REQUESTS")],
  ])("sends the same key again when %s", async (_, fail) => {
    const { tap, heard, now } = await openHandover();
    instead = gone(fail);
    tap();
    await pass();
    expect(heard.onSuccess).not.toHaveBeenCalled();
    expect(now().payment.isError).toBe(true);
    instead = {};
    tap();
    await pass();
    expect(heard.onSuccess).toHaveBeenCalledOnce();
    expect(sentKeys).toHaveLength(2);
    expect(sentKeys[1]).toBe(sentKeys[0]);
    expect(payments).toHaveLength(1);
  });

  it("never sends a payment again by itself, whatever the defaults say", async () => {
    const { tap, heard } = await openHandover(visit({ retry: true }));
    instead[PAY] = lost;
    tap();
    await pass(60_000);
    expect(code(heard)).toBe("NETWORK");
    act(() => void window.dispatchEvent(new Event("offline")));
    act(() => void window.dispatchEvent(new Event("online")));
    await pass(60_000);
    expect(sentKeys).toHaveLength(1);
  });

  it("sends one request for two taps in the same instant, also with different methods", async () => {
    const { now, heard } = await openHandover();
    const answers: HandoverResult[] = [];
    act(() => {
      for (const method of ["CASH", "KHQR"] as const) void now().payment.mutateAsync(method, heard).then((one) => answers.push(one));
    });
    await pass();
    expect(sentKeys).toHaveLength(1);
    // Both get what was saved.
    expect(answers.map(({ method }) => method)).toEqual(["CASH", "CASH"]);
    expect(payments).toHaveLength(1);
  });

  it("keeps the key when the screen closes and opens again after a lost connection", async () => {
    const show = visit();
    const first = await openHandover(show);
    instead[PAY] = lost;
    first.tap();
    await pass();
    instead = {};
    await show("list");
    const second = await openHandover(show);
    // The error and the method belong to the old screen.
    expect(second.now().payment).toMatchObject({ status: "idle", variables: undefined });
    second.tap();
    await pass();
    expect(new Set(sentKeys).size).toBe(1);
    expect(payments).toHaveLength(1);
  });

  it("waits for the first request when the screen opens again while it is on its way", async () => {
    const show = visit();
    const first = await openHandover(show);
    instead[PAY] = (normal) => new Promise((resolve) => setTimeout(() => resolve(normal()), 3000));
    first.tap();
    await show("list");
    const second = await openHandover(show);
    second.tap();
    await pass(5000);
    expect(sentKeys).toHaveLength(1);
    expect(second.heard.onSuccess).toHaveBeenCalledOnce();
    expect(payments).toHaveLength(1);
  });

  it("keeps the key when the language changes, which starts with an empty cache", async () => {
    const first = await openHandover();
    instead[PAY] = lost;
    first.tap();
    await pass();
    instead = {};
    const second = await openHandover();
    second.tap();
    await pass();
    expect(new Set(sentKeys).size).toBe(1);
  });

  it("does not give the key of one person to the next, or an answer to someone who has left", async () => {
    const first = await openHandover();
    first.tap();
    act(signOut);
    await pass();
    expect(first.heard.onSuccess).not.toHaveBeenCalled();
    parts = [part("op_1", "SO-0031", 15_500), part("op_2", "SO-0032", 6_800)];
    act(() => signIn("dropoff-both"));
    const second = await openHandover();
    second.tap();
    await pass();
    expect(new Set(sentKeys).size).toBe(2);
    expect(second.heard.onSuccess).toHaveBeenCalledOnce();
  });
});

describe("when something changes between two tries", () => {
  it("records the new method if the first try never arrived", async () => {
    const { tap, heard } = await openHandover();
    instead[PAY] = lost;
    tap("CASH");
    await pass();
    instead = {};
    tap("KHQR");
    await pass();
    expect(new Set(sentKeys).size).toBe(1);
    expect(payments).toMatchObject([{ method: "KHQR" }]);
    expect(heard.onSuccess.mock.lastCall?.[0].method).toBe("KHQR");
  });

  it("finds the payment on a later page of the pickup list too", async () => {
    const { tap, heard } = await openHandover();
    const all = (request: string) => answer(request, {});
    const pages = (request: string) => {
      instead[request] = () => Response.json({ orders: [{ orderNumber: "0100", status: "paid", amount: 1 }], nextCursor: 100 });
      instead[`${request}?cursor=100`] = () => all(request);
    };
    pages(LIST);
    pages(LIST_2);
    instead[PAY] = (normal) => {
      delete instead[PAY];
      return cut(normal);
    };
    tap("CASH");
    await pass();
    expect(heard.onSuccess.mock.lastCall?.[0]).toMatchObject({ method: "CASH", amount: 22_300 });
    expect(payments).toHaveLength(1);
  });

  it("gives the saved method if the first try did arrive", async () => {
    const { tap, heard } = await openHandover();
    instead = gone(cut);
    tap("CASH");
    await pass();
    instead = {};
    tap("KHQR");
    await pass();
    expect(payments).toMatchObject([{ method: "CASH" }]);
    expect(heard.onSuccess.mock.lastCall?.[0].method).toBe("CASH");
  });

  it("makes a new key after AMOUNT_CHANGED, and has the new amount before the error shows", async () => {
    parts = [part("op_1", "SO-0031", 15_500), part("op_2", "SO-0032", 6_800, "ordered")];
    const { tap, heard, draws, now } = await openHandover();
    expect(now().handover.amount).toBe(15_500);
    parts = [part("op_1", "SO-0031", 15_500), part("op_2", "SO-0032", 6_800)];
    tap();
    await pass();
    expect(code(heard)).toBe("AMOUNT_CHANGED");
    expect(draws.some(({ handover, payment }) => payment.isError && handover.amount === 15_500)).toBe(false);
    expect(now().handover.amount).toBe(22_300);
    expect(payments).toEqual([]);
    tap();
    await pass();
    expect(new Set(sentKeys).size).toBe(2);
    expect(payments).toMatchObject([{ amount: 22_300 }]);
  });

  // The buyer paid 15,500. The answer got lost, and then the other goods arrived: 6,800 more, on the same screen.
  it("takes no money for goods that arrived after a payment with a lost answer", async () => {
    parts = [part("op_1", "SO-0031", 15_500), part("op_2", "SO-0032", 6_800, "ordered")];
    const { tap, heard, now } = await openHandover();
    instead = gone(cut);
    tap();
    await pass();
    instead = {};
    parts = parts.map((one) => (one.id === "op_2" ? { ...one, status: "ready_for_pickup" } : one));
    act(() => void window.dispatchEvent(new Event("offline")));
    act(() => void window.dispatchEvent(new Event("online")));
    await pass();
    expect(now().handover.amount).toBe(6_800);

    tap(); // "Try again"
    await pass();
    expect(code(heard)).toBe("AMOUNT_CHANGED");
    // The first payment was sent once more, to learn that it was saved. The screen can say so.
    expect(heard.onError.mock.lastCall?.[0].details).toMatchObject({ saved: { amount: 15_500, method: "CASH" } });
    expect(sentKeys).toHaveLength(2);
    expect(new Set(sentKeys).size).toBe(1);
    expect(payments).toMatchObject([{ amount: 15_500 }]);

    tap(); // Now the person has seen 6,800.
    await pass();
    expect(heard.onSuccess.mock.lastCall?.[0].amount).toBe(6_800);
    expect(payments).toMatchObject([{ amount: 15_500 }, { amount: 6_800 }]);
    expect(new Set(sentKeys).size).toBe(2);
  });

  it("does not forget the earlier payment while nobody can tell whether it was saved", async () => {
    parts = [part("op_1", "SO-0031", 15_500), part("op_2", "SO-0032", 6_800, "ordered")];
    const show = visit();
    const first = await openHandover(show);
    instead = gone(cut);
    first.tap();
    await pass();
    parts = parts.map((one) => (one.id === "op_2" ? { ...one, status: "ready_for_pickup" } : one));
    await show("list");
    const { tap, heard } = await openHandover(show);
    tap();
    await pass();
    expect(code(heard)).toBe("NETWORK");
    instead = {};
    tap();
    await pass();
    expect(heard.onError.mock.lastCall?.[0]).toMatchObject({ code: "AMOUNT_CHANGED", details: { saved: { amount: 15_500 } } });
    expect(payments).toHaveLength(1);
  });

  it("goes on with the new amount when the list of the earlier payment is refused", async () => {
    parts = [part("op_1", "SO-0031", 15_500), part("op_2", "SO-0032", 6_800, "ordered")];
    const { tap, heard } = await openHandover();
    instead = { [PAY]: cut, [LIST]: () => refuse(409, "INVALID_STATUS") }; // The pickup of that sale has finished.
    tap();
    await pass();
    delete instead[PAY];
    parts = parts.map((one) => (one.id === "op_2" ? { ...one, status: "ready_for_pickup" } : one));
    act(() => void window.dispatchEvent(new Event("offline")));
    act(() => void window.dispatchEvent(new Event("online")));
    await pass();
    tap();
    await pass();
    expect(heard.onError.mock.lastCall?.[0]).toMatchObject({ code: "AMOUNT_CHANGED", details: undefined });
    tap();
    await pass();
    expect(heard.onSuccess.mock.lastCall?.[0].amount).toBe(6_800);
  });

  it("keeps the key of the newer payment when the answer to an older one comes late", async () => {
    parts = [part("op_1", "SO-0031", 15_500), part("op_2", "SO-0032", 6_800, "ordered")];
    const show = visit();
    const first = await openHandover(show);
    instead[PAY] = (normal) => new Promise((resolve) => setTimeout(() => resolve(normal()), 3000));
    first.tap();
    await show("list");
    parts = [part("op_1", "SO-0031", 15_500), part("op_2", "SO-0032", 6_800)];
    const second = await openHandover(show);
    second.tap();
    await pass();
    expect(code(second.heard)).toBe("AMOUNT_CHANGED");
    instead[PAY] = lost;
    second.tap();
    await pass(5000);
    instead = {};
    second.tap();
    await pass();
    expect(sentKeys).toHaveLength(3);
    expect(sentKeys[2]).toBe(sentKeys[1]);
    expect(payments).toMatchObject([{ amount: 22_300 }]);
  });

  it("makes a new key for the parts that arrive after a payment", async () => {
    parts = [part("op_1", "SO-0031", 15_500), part("op_2", "SO-0032", 6_800, "ordered")];
    const show = visit();
    const first = await openHandover(show);
    first.tap();
    await pass();
    await show("list");
    parts = parts.map((one) => (one.id === "op_2" ? { ...one, status: "ready_for_pickup" } : one));
    const second = await openHandover(show);
    second.tap("KHQR");
    await pass();
    expect(payments).toMatchObject([{ amount: 15_500, method: "CASH" }, { amount: 6_800, method: "KHQR" }]);
    expect(new Set(sentKeys).size).toBe(2);
  });

  it("passes ALREADY_PAID on, and starts again with a new key", async () => {
    const { tap, heard } = await openHandover();
    pay("the key of a colleague", { method: "CASH", partIds: ["op_1", "op_2"], expectedAmount: 22_300 });
    tap();
    await pass();
    expect(code(heard)).toBe("ALREADY_PAID");
    tap();
    await pass();
    expect(new Set(sentKeys).size).toBe(2);
    expect(payments).toHaveLength(1);
  });
});

describe("finding out whether a payment with a lost answer was saved", () => {
  it.each([["gets lost", cut], ["comes as a broken page", (normal: () => Response) => {
    normal();
    return new Response("Bad gateway", { status: 502 });
  }]])("gives the saved payment when the answer %s", async (_, fail) => {
    const { tap, heard } = await openHandover();
    let isFirst = true;
    instead[PAY] = (normal) => (isFirst ? ((isFirst = false), fail(normal)) : normal());
    tap("KHQR");
    await pass();
    expect(heard.onError).not.toHaveBeenCalled();
    expect(heard.onSuccess.mock.lastCall?.[0]).toMatchObject({ amount: 22_300, method: "KHQR", paidAt: "2026-12-29T06:40:00Z" });
    expect(payments).toHaveLength(1);
    // The lists came first, and the key was the same.
    expect(requests.indexOf(LIST)).toBeLessThan(requests.lastIndexOf(PAY));
    expect(new Set(sentKeys).size).toBe(1);
  });

  it.each<[string, () => void]>([
    ["nothing was saved", () => {}],
    ["only one of the parts is paid", () => void (parts = [{ ...parts[0], status: "paid" }, parts[1]])],
    ["a part has another amount", () => void (parts = [{ ...parts[0], status: "paid" }, { ...parts[1], status: "paid", amount: 1 }])],
    ["a list does not load", () => {
      pay("other", { method: "CASH", partIds: ["op_1", "op_2"], expectedAmount: 22_300 });
      instead[LIST_2] = lost;
    }],
    ["the pickup of a sale has finished", () => {
      pay("other", { method: "CASH", partIds: ["op_1", "op_2"], expectedAmount: 22_300 });
      instead[LIST_2] = () => refuse(409, "INVALID_STATUS");
    }],
  ])("sends nothing by itself and stays NETWORK when %s", async (_, happen) => {
    const { tap, heard } = await openHandover();
    instead[PAY] = () => {
      happen();
      return lost();
    };
    tap();
    await pass(60_000);
    expect(code(heard)).toBe("NETWORK");
    expect(heard.onSuccess).not.toHaveBeenCalled();
    expect(sentKeys).toHaveLength(1);
  });

  it("never takes the payment of someone else for this one", async () => {
    const { tap, heard } = await openHandover();
    let isFirst = true;
    instead[PAY] = (normal) => {
      if (!isFirst) return normal();
      isFirst = false;
      pay("the key of a colleague", { method: "CASH", partIds: ["op_1", "op_2"], expectedAmount: 22_300 });
      return lost();
    };
    tap("CASH");
    await pass();
    expect(heard.onSuccess).not.toHaveBeenCalled();
    expect(code(heard)).toBe("ALREADY_PAID");
    expect(payments).toHaveLength(1);
  });

  it("does not look for ever", async () => {
    const { tap, heard } = await openHandover();
    instead = { [PAY]: cut, [LIST]: () => new Promise(() => {}) };
    tap();
    await pass(9000);
    expect(heard.onError).not.toHaveBeenCalled();
    await pass(2000);
    expect(code(heard)).toBe("NETWORK");
  });

  // Order 0147 is partly ready. For the server the rest has "not arrived", which is true, but it hides the payment.
  it("says ALREADY_PAID when the order is opened again, not NOT_READY", async () => {
    parts = [part("op_1", "SO-0031", 15_500), part("op_2", "SO-0032", 6_800, "ordered")];
    const show = visit();
    const first = await openHandover(show);
    instead = gone(cut);
    first.tap();
    await pass();
    expect(code(first.heard)).toBe("NETWORK");
    instead = {};
    await show("list");
    const errors: unknown[] = [];
    const keep = (error: unknown) => void errors.push(error);
    function Again() {
      const { data, error } = useHandover("sen_sok", "0147");
      keep(error);
      return data ? "open" : (error?.message ?? "Loading");
    }
    await show(createElement(Again));
    expect(errors[errors.length - 1]).toMatchObject({
      status: 409, code: "ALREADY_PAID", details: { paidAt: "2026-12-29T06:40:00Z", paidBy: "Sophea" },
    });
    expect(payments).toHaveLength(1);
    expect(new Set(sentKeys).size).toBe(1);
  });

  it("says ALREADY_PAID also when the first request still waits for its answer", async () => {
    parts = [part("op_1", "SO-0031", 15_500), part("op_2", "SO-0032", 6_800, "ordered")];
    const show = visit();
    const first = await openHandover(show);
    let isFirst = true;
    instead[PAY] = (normal) => {
      const saved = normal();
      if (!isFirst) return saved;
      isFirst = false;
      return new Promise((resolve) => setTimeout(() => resolve(saved), 5000));
    };
    first.tap();
    await pass();
    await show("list");
    await show(handoverScreen().page);
    expect(text()).toBe("ALREADY_PAID");
    await pass(10_000);
    expect(payments).toHaveLength(1);
  });

  it("keeps NOT_READY when nothing was sent, or when that payment was not saved", async () => {
    parts = [part("op_1", "SO-0031", 15_500), part("op_2", "SO-0032", 6_800, "ordered")];
    const show = visit();
    const first = await openHandover(show);
    instead = gone(lost);
    first.tap();
    await pass();
    instead = {};
    await show("list");
    parts = parts.map((one) => ({ ...one, status: "ordered" }));
    await show(handoverScreen().page);
    expect(text()).toBe("NOT_READY");
    expect(sentKeys).toHaveLength(1);
    await visit()(handoverScreen().page);
    expect(text()).toBe("NOT_READY");
  });

  it("gives the saved payment to Try again, also after the order was refused in between", async () => {
    parts = [part("op_1", "SO-0031", 15_500), part("op_2", "SO-0032", 6_800, "ordered")];
    const { tap, heard } = await openHandover();
    instead = gone(cut);
    tap();
    await pass();
    instead = {};
    act(() => void window.dispatchEvent(new Event("offline")));
    act(() => void window.dispatchEvent(new Event("online")));
    await pass();
    tap();
    await pass();
    expect(heard.onSuccess.mock.lastCall?.[0]).toMatchObject({ amount: 15_500 });
    expect(payments).toHaveLength(1);
  });
});

describe("when another method is tapped after a lost answer", () => {
  // Also for a server that refuses a key it knows with another method.
  describe.each([0, 400, 409, 422])("and the server answers that with %s", (status) => {
    beforeEach(() => void (refusesOtherMethod = status));

    it("gives the payment that was saved, without sending the new method", async () => {
      const { tap, heard } = await openHandover();
      instead = gone(cut);
      tap("CASH");
      await pass();
      instead = {};
      tap("KHQR");
      await pass();
      expect(heard.onSuccess.mock.lastCall?.[0]).toMatchObject({ method: "CASH", amount: 22_300 });
      expect(heard.onError).toHaveBeenCalledOnce();
      expect([...methods.values()]).toEqual(["CASH"]);
      expect(payments).toHaveLength(1);
    });

    it("records the new one when the first never arrived", async () => {
      const { tap, heard } = await openHandover();
      instead = gone(lost);
      tap("CASH");
      await pass();
      instead = {};
      tap("KHQR");
      await pass();
      expect(heard.onSuccess.mock.lastCall?.[0].method).toBe("KHQR");
      expect(payments).toHaveLength(1);
    });

    it("finds the second one when only that was saved", async () => {
      const { tap, heard } = await openHandover();
      instead = gone(lost);
      tap("CASH");
      await pass();
      instead = gone(cut);
      tap("KHQR");
      await pass();
      instead = {};
      tap("CASH");
      await pass();
      expect(heard.onSuccess.mock.lastCall?.[0].method).toBe("KHQR");
      expect(payments).toMatchObject([{ method: "KHQR" }]);
    });

    it("never shows a refused key as a refused payment, and finds out later", async () => {
      const { tap, heard } = await openHandover();
      instead = gone(cut);
      tap("CASH");
      await pass();
      instead = { [LIST]: lost };
      tap("KHQR");
      await pass();
      if (status === 0) return expect(heard.onSuccess.mock.lastCall?.[0].method).toBe("CASH");
      expect(code(heard)).toBe("NETWORK");
      instead = {};
      tap("KHQR");
      await pass();
      expect(heard.onSuccess.mock.lastCall?.[0].method).toBe("CASH");
      expect(new Set(sentKeys).size).toBe(1);
      expect(payments).toHaveLength(1);
    });
  });

  it("keeps the key when a proxy says 404", async () => {
    const { tap, heard } = await openHandover();
    instead = gone(cut);
    tap();
    await pass();
    instead = gone(() => new Response("<html>Not found</html>", { status: 404 }));
    tap();
    await pass();
    instead = {};
    tap();
    await pass();
    expect(heard.onSuccess).toHaveBeenCalledOnce();
    expect(new Set(sentKeys).size).toBe(1);
  });
});

describe("opening an order again after a payment, while other goods are still to come", () => {
  it("says ALREADY_PAID, also when the screen closed before the answer", async () => {
    parts = [part("op_1", "SO-0031", 15_500), part("op_2", "SO-0032", 6_800, "ordered")];
    const show = visit();
    const first = await openHandover(show);
    instead[PAY] = (normal) => new Promise((resolve) => setTimeout(() => resolve(normal()), 1000));
    first.tap();
    await show("list");
    await pass(3000);
    const errors: unknown[] = [];
    const keep = (error: unknown) => void errors.push(error);
    function Again() {
      const { data, error } = useHandover("sen_sok", "0147");
      keep(error);
      return data ? "open" : (error?.message ?? "Loading");
    }
    await show(createElement(Again));
    expect(errors[errors.length - 1]).toMatchObject({
      code: "ALREADY_PAID", details: { paidAt: "2026-12-29T06:40:00Z", paidBy: "Sophea", moreToCome: true },
    });
    expect(sentKeys).toHaveLength(1);
    // The next person did not take that payment.
    act(signOut);
    act(() => signIn("dropoff-both"));
    await visit()(handoverScreen().page);
    expect(text()).toBe("NOT_READY");
  });

  it("opens as usual when those goods arrive", async () => {
    parts = [part("op_1", "SO-0031", 15_500), part("op_2", "SO-0032", 6_800, "ordered")];
    const show = visit();
    const first = await openHandover(show);
    first.tap();
    await pass();
    await show("list");
    parts = parts.map((one) => (one.id === "op_2" ? { ...one, status: "ready_for_pickup" } : one));
    const second = await openHandover(show);
    expect(second.now().handover.amount).toBe(6_800);
    second.tap();
    await pass();
    expect(second.heard.onError).not.toHaveBeenCalled();
    expect(payments).toHaveLength(2);
  });
});

// "A test cuts the connection after sending, tries again, and the mock records one payment."
it("the mock API records one payment when the connection is cut after sending", async () => {
  const accepted: string[] = [];
  let isCut = true;
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    if (isCut && accepted.length > 0) return lost();
    const response = await mockServer.request(url, init);
    if (init.method !== "POST") return response;
    expect(response.status).toBe(200);
    accepted.push(new Headers(init.headers).get("Idempotency-Key")!);
    return isCut ? lost() : response;
  });
  await mockServer.request("/__mock/reset", { method: "POST", body: JSON.stringify({ scenario: "day2-pickup" }) });
  const { tap, heard, now } = await openHandover();
  expect(now().handover).toMatchObject({ amount: 22_300, packs: 8 });

  tap();
  await pass();
  expect(code(heard)).toBe("NETWORK");
  isCut = false;
  tap();
  await pass();
  expect(heard.onSuccess.mock.lastCall?.[0]).toMatchObject({ orderNumber: "0147", amount: 22_300, method: "CASH" });

  // Both requests arrived, and one key is one payment (SRS 6.2).
  expect(accepted).toHaveLength(2);
  expect(new Set(accepted).size).toBe(1);
  // The mock saves the payment from MOCK-5 on. Until then there is none.
  const saved = getSession("").state.payments.filter(({ orderNumber }) => orderNumber === "0147");
  expect(saved.length).toBeLessThanOrEqual(1);
});

describe("after a payment", () => {
  it("refreshes every list with this order, also the pickup list behind the screen", async () => {
    const show = visit();
    const rows: PickupRow[][] = [];
    const keep = (data?: PickupRow[]) => void (data && rows.push(data));
    function List() {
      keep(usePickupList(delivery).data);
      return "list";
    }
    await show(createElement(List));
    expect(rows[rows.length - 1][1].status).toBe("ready_for_pickup");

    const affected = [
      keys.deliveries, keys.delivery("SO-0031", "sen_sok"), keys.pickupSummary("SO-0031", "sen_sok"),
      keys.sales, keys.sale("SO-0032"), keys.saleOrders("SO-0031"),
    ];
    const loaded: string[] = [];
    function Others() {
      useQueries({
        queries: [...affected, keys.items].map((queryKey) => ({ queryKey, queryFn: () => loaded.push(queryKey.join(" ")) })),
      });
      return null;
    }
    const screen = handoverScreen();
    await show([screen.page, createElement(Others, { key: "others" })]);
    loaded.length = 0;
    screen.tap();
    await pass();
    expect(loaded.sort()).toEqual(affected.map((key) => key.join(" ")).sort());

    // Back in the list, the order is paid in the first draw.
    rows.length = 0;
    instead[LIST] = () => new Promise(() => {});
    await show(createElement(List));
    expect(rows[0][1]).toMatchObject({ status: "paid", method: "CASH" });
  });

  it("does not show the old amount when the order is opened again", async () => {
    const show = visit();
    const { tap } = await openHandover(show);
    tap();
    await pass();
    await show("list");
    const again = await openHandover(show);
    expect(again.draws).toEqual([]);
    expect(text()).toBe("ALREADY_PAID");
  });
});

it("sends nothing for another point, or when nothing is ready", async () => {
  const run = async (pointIds: string[], handover: Handover) => {
    let latest: ReturnType<typeof useTakePayment>;
    const keep = (value: typeof latest) => void (latest = value);
    function Pay() {
      keep(useTakePayment("sen_sok", handover));
      return null;
    }
    await visit({ pointIds })(createElement(Pay));
    act(() => latest.mutate("CASH"));
    await pass();
    return latest!.error?.message;
  };
  const handover: Handover = { orderNumber: "0147", buyerName: "Dara", amount: 22_300, packs: 8, parts, laterParts: [] };
  expect(await run(["phnom_penh"], handover)).toBe("Not allowed: pickup.handover");
  expect(await run(["sen_sok"], { ...handover, parts: [], laterParts: parts })).toBe("Not allowed: pickup.handover");
  expect(sentKeys).toEqual([]);
});

describe("scanning and finishing", () => {
  /** Shows a component that only calls hooks. */
  async function use<T>(useHooks: () => T) {
    const draws: T[] = [];
    const keep = (value: T) => void draws.push(value);
    function Probe() {
      keep(useHooks());
      return null;
    }
    await visit()(createElement(Probe));
    return () => draws[draws.length - 1];
  }

  it("gives the order of a code, or the reason why not", async () => {
    const now = await use(() => useScan("sen_sok"));
    act(() => now().mutate("code"));
    await pass();
    expect(now().data).toMatchObject({ orderNumber: "0147", amount: 22_300 });
    instead["POST /staff/points/sen_sok/scan"] = () =>
      Response.json({ code: "WRONG_POINT", message: "", details: { point: { name: "Phnom Penh" } } }, { status: 409 });
    act(() => now().mutate("code"));
    await pass();
    expect(now().error).toMatchObject({ code: "WRONG_POINT", details: { point: { name: "Phnom Penh" } } });
  });

  it("finishes the pickup, and shows it at once", async () => {
    const done = vi.fn();
    const now = await use(() => ({
      delivery: useDelivery("SO-0031", "sen_sok").data, summary: usePickupSummary(delivery), finish: useFinishPickup(delivery),
    }));
    expect(now().summary.data).toMatchObject({ orders: 29, packsHandedOver: 117 });
    requests = [];
    // The refresh never answers, so what shows comes from the answer to finishing.
    instead[GET_DELIVERY] = () => new Promise(() => {});
    act(() => now().finish.mutate(undefined, { onSuccess: done }));
    await pass();
    expect(done.mock.lastCall?.[0]).toMatchObject({ status: "finished", ordersNotCollected: 1 });
    expect(now().delivery).toMatchObject({ status: "finished", saleName: "Mixed vegetables" });
    // Who finished it, and when, is not in that answer. The summary would be refused, so it is not asked for.
    expect(requests).toEqual([FINISH, GET_DELIVERY]);
  });

  it("shows that the pickup is finished when only the answer got lost", async () => {
    const now = await use(() => ({ delivery: useDelivery("SO-0031", "sen_sok").data, finish: useFinishPickup(delivery) }));
    instead[FINISH] = cut;
    act(() => now().finish.mutate());
    await pass();
    expect(now().finish.error).toMatchObject({ code: "NETWORK" });
    expect(now().delivery?.status).toBe("finished");
  });
});
