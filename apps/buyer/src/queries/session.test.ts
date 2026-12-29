import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { BuyerMe, ErrorCode } from "@agri/api";

const dara: BuyerMe = { name: "Dara", username: "dara", photoUrl: null, phone: null, defaultPointId: null, locale: "km", canMessage: true };

const answer = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const refuse = (code: ErrorCode) => answer({ code, message: code, requestId: "req_1" }, 401);

/** A server that knows one token at a time. */
let validToken = "";
/** Answers for POST /buyer/session. The default gives a new token. */
let sessionAnswer: () => Response;
let calls: string[] = [];

async function server(url: string, init: RequestInit): Promise<Response> {
  const path = url.replace("/api/v1/buyer", "");
  calls.push(path);
  await Promise.resolve();
  if (path === "/session") return sessionAnswer();
  const token = new Headers(init.headers).get("Authorization");
  return token === `Bearer ${validToken}` ? answer([]) : refuse("NOT_SIGNED_IN");
}

const started = () => calls.filter((path) => path === "/session").length;

// The token lives in the module, so each test needs a new copy.
async function open() {
  vi.resetModules();
  return import("./session");
}

beforeEach(() => {
  calls = [];
  validToken = "";
  sessionAnswer = () => {
    validToken = `token-${started()}`;
    return answer({ token: validToken, expiresAt: "2026-12-28T20:00:00Z", buyer: dara });
  };
  vi.stubGlobal("fetch", server);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it("starts one new session when five requests fail together, and repeats each once", async () => {
  const { api, startSession } = await open();
  await startSession();
  validToken = "";
  calls = [];
  const five = [api.getSales(), api.getOrders(), api.getMe(), api.getDropoffPoints(), api.getSale("SO-0031")];
  await expect(Promise.all(five)).resolves.toHaveLength(5);
  expect(started()).toBe(1);
  expect(calls).toHaveLength(5 + 1 + 5);
});

it("uses the new session when a slow request fails after the others", async () => {
  const { api, startSession } = await open();
  await startSession();
  let release = () => {};
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    if (url.endsWith("/orders")) await new Promise<void>((resolve) => { release = resolve; });
    return server(url, init);
  });
  const slow = api.getOrders();
  await Promise.resolve();
  validToken = "";
  calls = [];
  await api.getSales();
  vi.stubGlobal("fetch", server);
  release();
  await slow;
  expect(started()).toBe(1);
});

it("gives up after the second 401", async () => {
  const { api, startSession } = await open();
  await startSession();
  sessionAnswer = () => answer({ token: "also-refused", expiresAt: "2026-12-28T20:00:00Z", buyer: dara });
  validToken = "";
  calls = [];
  await expect(api.getSales()).rejects.toMatchObject({ code: "NOT_SIGNED_IN" });
  expect(calls).toEqual(["/sales", "/session", "/sales"]);
});

it("signs out when Telegram's data is refused, and does not send it again", async () => {
  const { api, startSession } = await open();
  await startSession();
  sessionAnswer = () => refuse("INVALID_TELEGRAM_DATA");
  validToken = "";
  calls = [];
  await expect(api.getSales()).rejects.toMatchObject({ code: "INVALID_TELEGRAM_DATA" });
  expect(calls).toEqual(["/sales", "/session"]);
});

it.each([
  ["outside Telegram, without the demo", "", undefined],
  // Telegram gives none when the app is opened from a keyboard button.
  ["in Telegram without data", "true", { Telegram: { WebApp: { platform: "ios", initData: "" } } }],
])("sends nothing %s, and answers as the server does to bad data", async (_where, demo, window) => {
  vi.stubEnv("NEXT_PUBLIC_DEMO", demo);
  vi.stubGlobal("window", window);
  const { startSession } = await open();
  await expect(startSession()).rejects.toMatchObject({ status: 401, code: "INVALID_TELEGRAM_DATA" });
  expect(calls).toEqual([]);
});

it("keeps the buyer signed in when a new session gets no answer", async () => {
  const { api, startSession } = await open();
  await startSession();
  const working = sessionAnswer;
  sessionAnswer = () => { throw new TypeError("Failed to fetch"); };
  validToken = "";
  await expect(api.getSales()).rejects.toMatchObject({ code: "NETWORK" });
  sessionAnswer = working;
  await expect(api.getSales()).resolves.toEqual([]);
});
