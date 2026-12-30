// @vitest-environment happy-dom
import { QueryClientProvider, useQueries } from "@tanstack/react-query";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ArriveResult, Delivery, DeliveryDetail, DeliveryPage, DeliveryStatus, SaleDeliveries } from "@agri/api";
import { AccessProvider } from "@/access";
import { ApiContext, connect } from "@/api";
import { signIn } from "@/auth";
import { keys, LIVE } from "./keys";
import { useArrive, useDeliveries, useDelivery } from "./deliveries";

// The real hooks, cache and API client, with a server that keeps one delivery like SRS 8.4.

const PAGE = "/staff/deliveries/SO-0031/sen_sok";
const ARRIVE = `POST ${PAGE}/arrive`;

let delivery: DeliveryDetail;
/** How often buyers got their messages. */
let messaged: number;
let requests: string[];
/** What a test wants to happen instead of the normal answer, by request. */
let instead: Record<string, (signal?: AbortSignal | null) => Response | Promise<Response>>;
let root: Root;

const refuse = (status: number, code: string) => Response.json({ code, message: code, requestId: "req_1" }, { status });
const lost = () => Promise.reject(new TypeError("Failed to fetch"));

function arrive(receivedPacks: number, arrivedBy = "Sophea"): Response {
  if (delivery.status === "waiting_goods") {
    delivery = { ...delivery, status: "ready_for_pickup", receivedPacks, arrivedBy, arrivedAt: "2026-12-29T05:30:00Z" };
    messaged++;
  } else if (delivery.status !== "ready_for_pickup") {
    return refuse(409, "INVALID_STATUS");
  }
  const { status, expectedPacks } = delivery;
  return Response.json({ status, expectedPacks, receivedPacks: delivery.receivedPacks!, buyersNotified: 29 } satisfies ArriveResult);
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  delivery = {
    saleNumber: "SO-0031", saleName: "Mixed vegetables",
    pickupDate: "2026-12-29", point: { id: "sen_sok", name: "Sen Sok" }, status: "waiting_goods", expectedPacks: 121,
    receivedPacks: null, orders: 31, ordersCollected: 0, buyers: 29, items: [], arrivedAt: null, arrivedBy: null, finishedAt: null, finishedBy: null,
  };
  messaged = 0;
  requests = [];
  instead = {};
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    const request = `${init.method} ${url.replace("/api/v1", "")}`;
    requests.push(request);
    await new Promise((resolve, reject) => {
      setTimeout(resolve, 5);
      init.signal?.addEventListener("abort", () => reject(init.signal?.reason));
    });
    if (instead[request]) return instead[request](init.signal);
    if (request === ARRIVE) return arrive(JSON.parse(String(init.body)).receivedPacks);
    return Response.json(delivery);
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

type Arrive = ReturnType<typeof useArrive>;

/** Like the page of a delivery: a screen that arrives, and another one as soon as the goods are ready. */
async function open({ pointIds = ["sen_sok"], useBeside = () => {} }: { pointIds?: string[]; useBeside?: () => void } = {}) {
  const { api, queryClient } = connect();
  const grant = { signedIn: true, permissions: { "DELIVERY.VIEW": "ALL", "DELIVERY.ARRIVE": "ASSIGNED_POINTS" }, pointIds } as const;
  const draws: Arrive[] = [];
  const keep = (value: Arrive) => void draws.push(value);
  function ArriveScreen({ delivery }: { delivery: DeliveryDetail }) {
    keep(useArrive(delivery));
    return "count";
  }
  function Page() {
    useBeside();
    const { data } = useDelivery("SO-0031", "sen_sok");
    if (!data) return "Loading";
    return data.status === "waiting_goods" ? createElement(ArriveScreen, { delivery: data }) : `${data.status} by ${data.arrivedBy}`;
  }
  const inside = { grant, children: createElement(Page) };
  act(() => root.render(
    createElement(QueryClientProvider, { client: queryClient },
      createElement(ApiContext, { value: api },
        createElement(AccessProvider, inside))),
  ));
  await pass();
  requests = [];
  const heard = { onSuccess: vi.fn(), onError: vi.fn() };
  return {
    now: () => draws[draws.length - 1],
    heard,
    press: (receivedPacks = 121) => act(() => draws[draws.length - 1].mutate({ receivedPacks }, heard)),
  };
}
const text = () => document.body.textContent;
const count = (request: string) => requests.filter((one) => one === request).length;

it("saves the count, tells the screen, and then the page becomes the pickup list", async () => {
  const { press, heard } = await open();
  press(119);
  await pass();
  expect(heard.onSuccess.mock.lastCall?.[0]).toMatchObject({ receivedPacks: 119, buyersNotified: 29, arrivedBy: "Sophea", savedAsSent: true });
  expect(text()).toBe("ready_for_pickup by Sophea");
});

it("refreshes every list that shows this delivery", async () => {
  const affected = [
    keys.deliveries, keys.sales, keys.sale("SO-0031"), keys.saleOrders("SO-0031"),
    keys.pickupList("SO-0031", "sen_sok"), keys.pickupSummary("SO-0031", "sen_sok"), keys.handover("sen_sok", "0147"),
  ];
  const other = [keys.sale("SO-0032"), keys.pickupList("SO-0031", "phnom_penh"), keys.items];
  const loaded: string[] = [];
  const { press } = await open({
    useBeside: () => void useQueries({
      queries: [...affected, ...other].map((queryKey) => ({ queryKey, queryFn: () => loaded.push(queryKey.join(" ")) })),
    }),
  });
  loaded.length = 0;
  press();
  await pass();
  expect(loaded.sort()).toEqual(affected.map((key) => key.join(" ")).sort());
});

// "Calling useArrive on a delivery that is already ready does not show an error."
it("does not fail when someone else was first, and gives their name and count", async () => {
  const { press, heard } = await open();
  arrive(120, "Chenda");
  press(121);
  await pass();
  expect(heard.onError).not.toHaveBeenCalled();
  expect(heard.onSuccess.mock.lastCall?.[0]).toMatchObject({ receivedPacks: 120, arrivedBy: "Chenda", savedAsSent: false });
  expect(text()).toBe("ready_for_pickup by Chenda");
  expect(messaged).toBe(1);
});

it("says that another count was saved, also when both answers got lost", async () => {
  const { press, heard } = await open();
  instead[ARRIVE] = () => {
    arrive(12);
    return lost();
  };
  instead[`GET ${PAGE}`] = lost;
  press(12);
  await pass();
  delete instead[`GET ${PAGE}`];
  press(121);
  await pass();
  expect(heard.onSuccess.mock.lastCall?.[0]).toMatchObject({ receivedPacks: 12, savedAsSent: false });
});

it.each([
  ["cannot be loaded", lost],
  ["takes too long", (signal?: AbortSignal | null) => new Promise<Response>((_, reject) => {
    signal?.addEventListener("abort", () => reject(signal.reason));
  })],
])("still says that it is saved when the name %s", async (_, fail) => {
  const { press, heard } = await open();
  instead[`GET ${PAGE}`] = fail;
  press();
  await pass(6000);
  expect(heard.onSuccess.mock.lastCall?.[0]).toMatchObject({ status: "ready_for_pickup", buyersNotified: 29, arrivedBy: null });
});

/** Only the hook, for a delivery the phone already knows more about. */
async function openWith(status: DeliveryStatus, pointIds?: string[]) {
  let latest: Arrive;
  const known = { ...delivery, status };
  const keep = (value: Arrive) => void (latest = value);
  await open({ pointIds, useBeside: () => keep(useArrive(known)) });
  act(() => latest.mutate({ receivedPacks: 121 }));
  await pass();
  return latest!;
}

it("does not fail when the phone already knows that it is ready", async () => {
  arrive(121);
  expect(await openWith("ready_for_pickup")).toMatchObject({ isSuccess: true, error: null });
});

it("sends nothing for a finished delivery, or for the point of someone else", async () => {
  expect((await openWith("finished")).error?.message).toBe("Not allowed: delivery.arrive");
  expect((await openWith("waiting_goods", ["phnom_penh"])).error?.message).toBe("Not allowed: delivery.arrive");
  expect((await openWith("ready_for_pickup", ["phnom_penh"])).error?.message).toBe("Not allowed: delivery.arrive");
  expect(count(ARRIVE)).toBe(0);
});

it.each([["the answer gets lost", lost], ["a proxy breaks", () => new Response("Bad gateway", { status: 502 })]])(
  "counts as saved when it worked but %s",
  async (_, fail) => {
    const { press, heard } = await open();
    instead[ARRIVE] = () => {
      arrive(119);
      return fail();
    };
    press(119);
    await pass();
    expect(heard.onError).not.toHaveBeenCalled();
    expect(heard.onSuccess.mock.lastCall?.[0]).toEqual({
      status: "ready_for_pickup", expectedPacks: 121, receivedPacks: 119, buyersNotified: 29, arrivedBy: "Sophea", savedAsSent: true,
    });
    expect(count(ARRIVE)).toBe(1);
    expect(text()).toBe("ready_for_pickup by Sophea");
  },
);

it("finds out first, and then says that it is not saved. Trying again works", async () => {
  const { press, now, heard } = await open();
  instead[ARRIVE] = lost;
  let answerCheck = () => {};
  instead[`GET ${PAGE}`] = () => new Promise((resolve) => (answerCheck = () => resolve(Response.json(delivery))));
  press();
  await pass();
  // The button stays busy until the check has an answer.
  expect(requests).toEqual([ARRIVE, `GET ${PAGE}`]);
  expect(now().isPending).toBe(true);
  instead = {};
  answerCheck();
  await pass();
  expect(heard.onError.mock.lastCall?.[0]).toMatchObject({ code: "NETWORK" });
  expect(text()).toBe("count");
  // Nothing goes out by itself.
  await pass(LIVE);
  expect(count(ARRIVE)).toBe(1);
  press();
  await pass();
  expect(heard.onSuccess).toHaveBeenCalledOnce();
  expect(messaged).toBe(1);
});

it("says that it is not saved when the phone has no connection at all, and a second try is safe", async () => {
  const { press, heard } = await open();
  instead[ARRIVE] = () => {
    arrive(121);
    return lost();
  };
  instead[`GET ${PAGE}`] = lost;
  press();
  await pass();
  expect(heard.onError.mock.lastCall?.[0]).toMatchObject({ code: "NETWORK" });
  instead = {};
  press(100);
  await pass();
  // The person corrected the count, but the first one was saved already.
  expect(heard.onSuccess.mock.lastCall?.[0]).toMatchObject({ receivedPacks: 121, arrivedBy: "Sophea", savedAsSent: false });
  expect(messaged).toBe(1);
});

it("shows the delivery as it is when the server refuses", async () => {
  const { press, heard } = await open();
  delivery = { ...delivery, status: "finished", arrivedBy: "Chenda" };
  press();
  await pass();
  expect(heard.onError.mock.lastCall?.[0]).toMatchObject({ code: "INVALID_STATUS" });
  expect(text()).toBe("finished by Chenda");
  // A refusal is an answer, so there is nothing to find out. This one is the refresh.
  expect(count(`GET ${PAGE}`)).toBe(1);
});

describe("the list", () => {
  const at = (id: string, status: DeliveryStatus): Delivery => ({
    point: { id, name: id }, status, expectedPacks: 1, receivedPacks: null, arrivedAt: null, arrivedBy: null,
    finishedAt: null, finishedBy: null, orders: 1, ordersCollected: 0, buyers: 1,
  });
  const sale = (saleNumber: string, pickupDate: string, ...deliveries: Delivery[]): SaleDeliveries => ({ saleNumber, saleName: "", pickupDate, deliveries });
  const pages: Record<string, DeliveryPage> = {
    "GET /staff/deliveries?finished=false": { sales: [sale("SO-0032", "2026-12-29", at("pp", "ready_for_pickup"), at("ss", "skipped"))], nextCursor: 32 },
    "GET /staff/deliveries?finished=false&cursor=32": { sales: [sale("SO-0031", "2026-12-29", at("pp", "waiting_goods")), sale("SO-0030", "2026-12-28", at("ss", "ready_for_pickup"))], nextCursor: null },
    // SO-0030 finished just after the answer above. There is more, but the older ones do not matter any more.
    "GET /staff/deliveries?finished=true": { sales: [sale("SO-0030", "2026-12-28", at("ss", "finished")), sale("SO-0029", "2026-12-27", at("pp", "finished"), at("ss", "finished"))], nextCursor: 29 },
  };

  it("has what is not finished first, the earliest day on top, and then the newest that is finished", async () => {
    for (const [request, page] of Object.entries(pages)) instead[request] = () => Response.json(page);
    let latest: ReturnType<typeof useDeliveries>["data"];
    const keep = (value: typeof latest) => void (latest = value);
    await open({ useBeside: () => keep(useDeliveries().data) });
    expect(latest?.map(({ saleNumber, point, status }) => `${saleNumber} ${point.id} ${status}`)).toEqual([
      "SO-0031 pp waiting_goods", "SO-0032 pp ready_for_pickup", "SO-0030 ss finished", "SO-0029 pp finished", "SO-0029 ss finished",
    ]);
    // And again while the screen is open.
    await pass(LIVE);
    expect(requests.sort()).toEqual([`GET ${PAGE}`, ...Object.keys(pages)].sort());
  });
});
