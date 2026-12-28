import { uploadFile } from "@agri/api";
import { describe, expect, it } from "vitest";
import { as, control, load, outcome, request, withMockServer } from "./testing";

withMockServer();

const { staff } = as("distributor");
const { buyer } = as("dara");
const serverTime = (answer: Response) => Date.parse(answer.headers.get("X-Server-Time") ?? "");

describe("X-Server-Time", () => {
  it("is on every answer, also on errors", async () => {
    await control("next", { status: 502 }, "time");
    const answers = {
      control: await request("/__mock", {}, "time"),
      failure: await request("/api/v1/staff/me", {}, "time"),
      signedOut: await request("/api/v1/staff/me", {}, "time"),
      session: await request("/api/v1/buyer/session", { method: "POST", body: '{"initData":"mock:dara"}' }, "time"),
      badBody: await request("/api/v1/buyer/session", { method: "POST", body: "{" }, "time"),
      photo: await request("/api/v1/mock-files/products/pumpkin.webp", {}, "time"),
      unknown: await request("/nothing/here", {}, "time"),
    };
    expect(Object.values(answers).map(({ status }) => status)).toEqual([200, 502, 401, 200, 400, 200, 404]);
    for (const answer of Object.values(answers)) expect(serverTime(answer)).not.toBeNaN();
    expect(await answers.unknown.json()).toEqual({ code: "NOT_FOUND", message: expect.any(String), requestId: expect.any(String) });
  });

  it("jumps to the time of the scenario", async () => {
    const start = serverTime(await load("day1"));
    const later = serverTime(await load("day2"));
    // From 11:40 to 12:30 the next day.
    expect(Math.round((later - start) / 60_000)).toBe(24 * 60 + 50);
    expect(serverTime(await request("/__mock"))).toBeGreaterThanOrEqual(later);
  });
});

describe("test controls", () => {
  it("make one request fail, then work again", async () => {
    await control("next", { status: 409, code: "CHANGED", details: { by: "Vichea" } });
    await expect(staff.getItems()).rejects.toMatchObject({ status: 409, code: "CHANGED", details: { by: "Vichea" } });
    expect(await outcome(staff.getItems())).toBe("ok");
  });

  it("can fail before signing in, and without a code", async () => {
    await control("next", { status: 401, code: "INVALID_TELEGRAM_DATA" });
    expect(await outcome(buyer.startSession({ initData: "mock:dara" }))).toBe("401 INVALID_TELEGRAM_DATA");
    await control("next", { status: 502 });
    expect(await outcome(buyer.getMe())).toBe("502 UNKNOWN");
  });

  it("do not let a photo use up the failure", async () => {
    await control("next", { status: 500 });
    expect((await request("/api/v1/mock-files/products/pumpkin.webp")).status).toBe(200);
    expect(await outcome(staff.getItems())).toBe("500 UNKNOWN");
  });

  it("can wait for one request, so a refresh in the background does not use up the failure", async () => {
    await control("next", { status: 409, code: "CHANGED", method: "PATCH", path: "/api/v1/staff/items/it_1" });
    expect(await outcome(staff.getItems())).toBe("ok");
    expect(await outcome(buyer.getMe())).toBe("ok");
    expect(await outcome(staff.updateItem("it_2", { hidden: true }))).toBe("ok");
    expect(await outcome(staff.updateItem("it_1", { hidden: true }))).toBe("409 CHANGED");
    expect(await outcome(staff.updateItem("it_1", { hidden: true }))).toBe("ok");
  });

  it("can wait for only a path, or only a method", async () => {
    await control("next", { status: 500, path: "/api/v1/staff/items" });
    expect(await outcome(staff.getMe())).toBe("ok");
    // What comes after the "?" does not count.
    expect(await outcome(staff.getItems({ includeHidden: true }))).toBe("500 UNKNOWN");
    await control("next", { status: 500, method: "PATCH" });
    expect(await outcome(staff.getItems())).toBe("ok");
    expect(await outcome(staff.updateItem("it_1", {}))).toBe("500 UNKNOWN");
  });

  it("slow every answer until the next reset", async () => {
    const time = async () => {
      const start = performance.now();
      await buyer.getMe();
      return performance.now() - start;
    };
    await control("delay", { ms: 80 });
    expect(await time()).toBeGreaterThan(75);
    expect(await time()).toBeGreaterThan(75);
    await load("day1");
    expect(await time()).toBeLessThan(75);
  });

  it.each([
    ["reset", { scenario: "day3" }],
    ["reset", {}],
    ["next", { status: 200 }],
    ["next", { status: 409, code: "CHANGD" }],
    // Each of these would never fail anything.
    ["next", { status: 500, path: "/staff/items" }],
    ["next", { status: 500, path: "/api/v1/staff/items?includeHidden=true" }],
    ["next", { status: 500, path: "/api/v1/mock-files/products/pumpkin.webp" }],
    ["next", { status: 500, method: "patch" }],
    ["delay", { ms: -1 }],
    ["delay", { ms: "slow" }],
  ])("explain a mistake: %s %j", async (path, body) => {
    const answer = await control(path, body);
    expect(answer.status).toBe(400);
    expect(await answer.json()).toMatchObject({ code: "INVALID_INPUT" });
  });
});

it("each mock-session has its own data, and requests without the cookie share one", async () => {
  await control("reset", { scenario: "empty" }, "one");
  await control("reset", { scenario: "day1" }, "two");
  await control("next", { status: 500 }, "one");
  const headers = { Authorization: "Bearer dara", "Content-Type": "application/json" };
  const orders = async (cookie: string) => (await request("/api/v1/buyer/orders", { headers }, cookie)).status;
  expect(await orders("two")).toBe(200);
  expect(await orders("one")).toBe(500);

  const phone = async (cookie: string) => (await (await request("/api/v1/buyer/me", { headers }, cookie)).json()).phone;
  await request("/api/v1/buyer/me", { method: "PATCH", headers, body: '{"phone":"+85599000000"}' }, "two");
  expect(await phone("two")).toBe("+85599000000");
  expect(await phone("one")).toBeNull();
  expect(await phone("")).toBe("+85512345678");
});

describe("photos", () => {
  const photo = new Blob([new Uint8Array([1, 2, 3])], { type: "image/png" });

  it("can be sent, used for an item and shown", async () => {
    const { uploadUrl, photoKey } = await staff.createUpload({ contentType: "image/png", size: photo.size });
    // An item cannot use a photo that never arrived.
    expect(await outcome(staff.updateItem("it_6", { photoKey }))).toBe("400 INVALID_INPUT");
    await uploadFile(uploadUrl, photo);
    const { photoUrl } = await staff.updateItem("it_6", { photoKey });
    // Another session can show it too, because an image request may come without the cookie.
    const shown = await request(photoUrl!, {}, "another");
    expect(shown.headers.get("Content-Type")).toBe("image/png");
    expect(new Uint8Array(await shown.arrayBuffer())).toEqual(new Uint8Array([1, 2, 3]));
    expect((await staff.updateItem("it_1", { photoKey: null })).photoUrl).toBeNull();
  });

  it("are refused when they are not what was asked for", async () => {
    expect(await outcome(staff.createUpload({ contentType: "image/svg+xml" as "image/png", size: 9 }))).toBe("400 INVALID_INPUT");
    expect(await outcome(staff.createUpload({ contentType: "image/png", size: 5 * 1024 * 1024 + 1 }))).toBe("400 INVALID_INPUT");
    expect(await outcome(staff.createUpload({ contentType: "image/png", size: 5 * 1024 * 1024 }))).toBe("ok");
    const { uploadUrl } = await staff.createUpload({ contentType: "image/png", size: 3 });
    expect(await outcome(uploadFile(uploadUrl, new Blob(["<html>"], { type: "text/html" })))).toBe("400 INVALID_INPUT");
    expect(await outcome(uploadFile("/api/v1/mock-files/photos/unknown", photo))).toBe("404 NOT_FOUND");
  });

  it("of the sample items all exist", async () => {
    for (const { photoUrl } of await staff.getItems()) {
      if (photoUrl) expect((await request(photoUrl)).status).toBe(200);
    }
    expect((await request("/api/v1/mock-files/products/..%2f..%2fpackage.json")).status).toBe(404);
  });
});

describe("lists", () => {
  it("give one page at a time, with no row twice", async () => {
    await load("day1-closed");
    const first = await staff.getSaleOrders("SO-0031");
    const second = await staff.getSaleOrders("SO-0031", { cursor: first.nextCursor, limit: 50 });
    expect([first.items.length, second.items.length, second.nextCursor]).toEqual([20, 32, null]);
    const numbers = [...first.items, ...second.items].map(({ orderNumber }) => orderNumber);
    expect(new Set(numbers).size).toBe(52);
    expect(numbers).toEqual([...numbers].sort().reverse());
    expect(await outcome(staff.getSaleOrders("SO-0031", { cursor: "9999" }))).toBe("400 INVALID_INPUT");
  });
});

describe("a wrong request", () => {
  const send = (path: string, body: unknown, headers = {}) =>
    request(`/api/v1${path}`, { method: "POST", body: JSON.stringify(body), headers: { Authorization: "Bearer dara", ...headers } });

  it("names the missing fields", async () => {
    const answer = await send("/buyer/orders", { phone: "" }, { "Idempotency-Key": "k" });
    expect(answer.status).toBe(400);
    expect(await answer.json()).toMatchObject({ details: { fields: ["dropoffPointId", "phone", "sales"] } });
  });

  it("cannot place an order without a key", async () => {
    expect(await (await send("/buyer/orders", {})).json()).toMatchObject({ details: { fields: ["Idempotency-Key"] } });
  });

  it("is refused in the wrong status", async () => {
    await load("day1");
    expect(await outcome(staff.getOrderTotals("SO-0033"))).toBe("409 INVALID_STATUS");
    expect(await outcome(staff.getSortingList("SO-0031", { pointId: "sen_sok" }))).toBe("409 INVALID_STATUS");
    expect(await outcome(staff.publishSale("SO-0031", { version: 2 }))).toBe("409 INVALID_STATUS");
    expect(await outcome(staff.deleteDraft("SO-0031"))).toBe("409 INVALID_STATUS");
    await load("day1-closed");
    expect(await outcome(buyer.getPickupCode("0147"))).toBe("409 NOT_READY");
  });
});

it("pressing Arrived twice is not an error", async () => {
  await load("day2");
  const { staff: dropoff } = as("dropoff-sen-sok");
  expect(await dropoff.arrive("SO-0032", "sen_sok", { receivedPacks: 1 })).toMatchObject({ status: "ready_for_pickup" });
});
