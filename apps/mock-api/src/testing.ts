import { buyerApi, createClient, staffApi, type ApiError, type BuyerMe } from "@agri/api";
import { afterEach, beforeEach, vi } from "vitest";
import { app } from "./app";
import type { Scenario } from "./fixtures";

// Lets a test use the real API client with the real server, without a network.

let session = "";
let count = 0;

/** Call once in a test file. Every test then has its own mock-session. */
export function withMockServer() {
  beforeEach(() => {
    session = `test-${++count}`;
    vi.stubGlobal("fetch", (url: string, init?: RequestInit) => request(url, init));
  });
  afterEach(() => vi.unstubAllGlobals());
}

/** Sends a request with the session's cookie, like a browser. */
export async function request(url: string, init: RequestInit = {}, cookie = session): Promise<Response> {
  const headers = new Headers(init.headers);
  headers.set("Cookie", `mock-session=${cookie}`);
  return app.request(url, { ...init, headers });
}

export const control = (path: string, body: unknown, cookie?: string) =>
  request(`/__mock/${path}`, { method: "POST", body: JSON.stringify(body) }, cookie);

export const load = (scenario: Scenario) => control("reset", { scenario });

/** Both APIs, signed in with this token. */
export function as(token: string | null, locale: BuyerMe["locale"] = "en") {
  const client = createClient({
    getToken: () => token,
    getLocale: () => locale,
    onSignedOut: () => {},
    onForbidden: () => {},
  });
  return { staff: staffApi(client), buyer: buyerApi(client) };
}

/** "ok", or the status and code of the error, such as "403 FORBIDDEN". */
export const outcome = (call: Promise<unknown>) =>
  call.then(
    () => "ok",
    (error: ApiError) => `${error.status} ${error.code}`,
  );
