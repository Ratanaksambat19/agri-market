import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createClient } from "./client";
import { ApiError } from "./error";
import { newKey } from "./newKey";

const TIME = "2026-12-28T08:00:00Z";

const getToken = vi.fn<() => string | null | Promise<string | null>>();
const onSignedOut = vi.fn<(error: ApiError) => void>();
const onForbidden = vi.fn<(error: ApiError) => void>();
const onServerTime = vi.fn<(iso: string) => void>();
const api = createClient({ getToken, getLocale: () => "km", onSignedOut, onForbidden, onServerTime });

const fetchMock = vi.fn<typeof fetch>();
const answer = (body: BodyInit | null, init?: ResponseInit) => fetchMock.mockResolvedValue(new Response(body, init));
const answerError = (status: number, code: string) =>
  answer(JSON.stringify({ code, message: "No", requestId: "req_1" }), { status, headers: { "X-Server-Time": TIME } });

/** An answer that stops half way, because the connection was lost. */
const cutOff = (status: number) =>
  new Response(new ReadableStream({ start: (stream) => stream.error(new TypeError("terminated")) }), { status });

/** Never answers, but stops when told to. */
const hang = () =>
  fetchMock.mockImplementation(
    (_, init) => new Promise((_resolve, reject) => {
      init?.signal?.addEventListener("abort", () => reject(init.signal?.reason));
    }),
  );

const sent = () => {
  const [url, init] = fetchMock.mock.lastCall!;
  return { url: String(url), init, headers: new Headers(init?.headers) };
};

beforeEach(() => {
  vi.resetAllMocks();
  getToken.mockReturnValue("token-1");
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("what is sent", () => {
  it("can ask for another language than the screen has", async () => {
    answer("[]");
    await api.json("GET", "/staff/items", { locale: "en" });
    expect(sent().headers.get("Accept-Language")).toBe("en");
  });

  it("has the token and the language", async () => {
    answer("[]");
    await api.json("GET", "/buyer/sales");
    expect(sent().headers.get("Authorization")).toBe("Bearer token-1");
    expect(sent().headers.get("Accept-Language")).toBe("km");
    expect(sent().headers.has("Content-Type")).toBe(false);
  });

  it("waits for a new token", async () => {
    answer("[]");
    getToken.mockResolvedValue("token-2");
    await api.json("GET", "/buyer/sales");
    expect(sent().headers.get("Authorization")).toBe("Bearer token-2");
  });

  it("has no Authorization when signed out", async () => {
    answer("{}");
    getToken.mockReturnValue(null);
    await api.json("POST", "/buyer/session", { body: { initData: "x" } });
    expect(sent().headers.has("Authorization")).toBe(false);
    expect(sent().headers.get("Content-Type")).toBe("application/json");
  });

  it("keeps Khmer text and special characters whole", async () => {
    answer("{}");
    await api.json("GET", "/staff/items/:id", { params: { id: "ត្រកួន/a?b#c" }, query: { search: "ត្រកួន & ល្ពៅ" } });
    const url = new URL(sent().url, "http://localhost");
    expect(url.pathname).toBe(`/api/v1/staff/items/${encodeURIComponent("ត្រកួន/a?b#c")}`);
    expect(url.searchParams.get("search")).toBe("ត្រកួន & ល្ពៅ");
  });

  // "/staff/sales/.." would reach "/staff", and DELETE with "" would reach the whole list.
  it.each(["", ".", ".."])("never calls another endpoint for the id %j", async (number) => {
    await expect(api.nothing("DELETE", "/staff/sales/:number", { params: { number } })).rejects.toMatchObject({
      status: 404,
      code: "NOT_FOUND",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("can go to another address", async () => {
    answer("[]");
    const other = createClient({ getToken, getLocale: () => "en", onSignedOut, onForbidden, baseUrl: "http://127.0.0.1:4000/api/v1" });
    await other.json("GET", "/staff/items");
    expect(sent().url).toBe("http://127.0.0.1:4000/api/v1/staff/items");
  });
});

describe("success", () => {
  it("returns the body and passes on the server's time", async () => {
    answer('{"id":"it_1"}', { headers: { "X-Server-Time": TIME } });
    expect(await api.json("GET", "/staff/items")).toEqual({ id: "it_1" });
    expect(onServerTime).toHaveBeenCalledExactlyOnceWith(TIME);
  });

  it("uses the ordinary Date header when the server has no time of its own", async () => {
    answer("{}", { headers: { Date: "Mon, 28 Dec 2026 08:00:00 GMT" } });
    await api.json("GET", "/staff/items");
    expect(onServerTime).toHaveBeenCalledExactlyOnceWith("Mon, 28 Dec 2026 08:00:00 GMT");
  });

  it("does not touch the clock when there is no time", async () => {
    answer("{}");
    await api.json("GET", "/staff/items");
    expect(onServerTime).not.toHaveBeenCalled();
  });

  it.each([
    ["204", null, 204],
    ["200 with no body", "", 200],
    ["200 with a body nobody needs", "{}", 200],
  ])("accepts %s when nothing is expected", async (_, body, status) => {
    answer(body, { status });
    expect(await api.nothing("DELETE", "/staff/sales/:number", { params: { number: "SO-0031" } })).toBeUndefined();
  });

  it.each([
    ["Khmer", `attachment; filename="orders.xlsx"; filename*=UTF-8''${encodeURIComponent("បញ្ជី 1.xlsx")}`, "បញ្ជី 1.xlsx"],
    ["quoted", 'attachment; filename="orders 1.xlsx"', "orders 1.xlsx"],
    ["plain", "attachment; filename=orders.pdf", "orders.pdf"],
    ["badly encoded", "attachment; filename=orders.pdf; filename*=UTF-8''%E1%", "orders.pdf"],
    ["missing", "attachment", null],
  ])("returns a file with a %s name", async (_, disposition, name) => {
    answer("file", { headers: { "Content-Type": "application/pdf", "Content-Disposition": disposition } });
    const file = await api.file("/files/1");
    expect(file.name).toBe(name);
    expect(await file.blob.text()).toBe("file");
  });
});

describe("errors from the server", () => {
  it("keeps everything in the error body", async () => {
    const details = { changes: [{ reason: "SALE_CLOSED", saleNumber: "SO-0032" }] };
    answer(JSON.stringify({ code: "BASKET_CHANGED", message: "Changed", details, requestId: "req_8f2c" }), { status: 409 });
    const error = await api.json("POST", "/buyer/orders").catch((reason: unknown) => reason);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 409, code: "BASKET_CHANGED", message: "Changed", details, requestId: "req_8f2c" });
    expect(onSignedOut).not.toHaveBeenCalled();
    expect(onForbidden).not.toHaveBeenCalled();
  });

  it("on 401 calls onSignedOut, and still throws", async () => {
    answerError(401, "NOT_SIGNED_IN");
    await expect(api.json("GET", "/buyer/me")).rejects.toMatchObject({ status: 401, code: "NOT_SIGNED_IN" });
    expect(onSignedOut).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ code: "NOT_SIGNED_IN" }));
    expect(onForbidden).not.toHaveBeenCalled();
    expect(onServerTime).toHaveBeenCalledExactlyOnceWith(TIME);
  });

  it("on 403 calls onForbidden, and still throws", async () => {
    answerError(403, "WRONG_POINT");
    await expect(api.json("GET", "/staff/deliveries")).rejects.toMatchObject({ status: 403, code: "WRONG_POINT" });
    expect(onForbidden).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ code: "WRONG_POINT" }));
    expect(onSignedOut).not.toHaveBeenCalled();
  });

  it.each([
    ["an HTML page", "<html>Bad gateway</html>"],
    ["nothing", ""],
    ["null", "null"],
    ["another shape", '{"statusCode":502,"message":["a","b"]}'],
  ])("keeps the status when the body is %s", async (_, body) => {
    answer(body, { status: 502 });
    await expect(api.json("GET", "/buyer/sales")).rejects.toMatchObject({
      name: "ApiError",
      status: 502,
      code: "UNKNOWN",
      message: "UNKNOWN",
      requestId: null,
    });
  });

  it("still signs out when the body of a 401 is cut off", async () => {
    fetchMock.mockResolvedValue(cutOff(401));
    await expect(api.json("GET", "/buyer/me")).rejects.toMatchObject({ status: 401, code: "UNKNOWN" });
    expect(onSignedOut).toHaveBeenCalledOnce();
  });
});

describe("a bad connection", () => {
  const lost = { name: "ApiError", status: 0, code: "NETWORK" };

  it("fails with status 0", async () => {
    const cause = new TypeError("Failed to fetch");
    fetchMock.mockRejectedValue(cause);
    await expect(api.json("GET", "/buyer/sales")).rejects.toMatchObject({ ...lost, cause });
  });

  it("fails with status 0 when the answer is cut off", async () => {
    fetchMock.mockResolvedValue(cutOff(200));
    await expect(api.json("GET", "/buyer/sales")).rejects.toMatchObject(lost);
  });

  it("fails with status 0 when the token cannot be renewed", async () => {
    getToken.mockRejectedValue(new TypeError("Failed to fetch"));
    await expect(api.json("GET", "/buyer/sales")).rejects.toMatchObject(lost);
  });

  it("does not take a Wi-Fi sign-in page for a success", async () => {
    fetchMock.mockImplementation(
      async () => new Response("<html>Sign in</html>", { headers: { "Content-Type": "text/html; charset=utf-8" } }),
    );
    await expect(api.json("GET", "/buyer/sales")).rejects.toMatchObject(lost);
    await expect(api.nothing("DELETE", "/staff/sales/:number", { params: { number: "1" } })).rejects.toMatchObject(lost);
    await expect(api.file("/files/1")).rejects.toMatchObject(lost);
  });

  it("does not take an empty answer for data", async () => {
    answer(null, { status: 204 });
    await expect(api.json("POST", "/buyer/orders")).rejects.toMatchObject(lost);
  });

  it("gives up after 30 seconds", async () => {
    vi.useFakeTimers();
    hang();
    const failed = expect(api.json("GET", "/buyer/sales")).rejects.toMatchObject(lost);
    await vi.advanceTimersByTimeAsync(29_999);
    expect(sent().init?.signal?.aborted).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    await failed;
    expect(vi.getTimerCount()).toBe(0);
  });

  it("passes on a cancelled request as it is, not as a lost connection", async () => {
    hang();
    const controller = new AbortController();
    const waiting = api.json("GET", "/buyer/sales", { signal: controller.signal });
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalled());
    controller.abort();
    await expect(waiting).rejects.toMatchObject({ name: "AbortError" });
  });
});

describe("a form with a file", () => {
  const photo = new Blob(["photo"], { type: "image/jpeg" });
  const form = () => {
    const body = new FormData();
    body.append("file", photo);
    return body;
  };

  it("goes as it is, and the browser describes it", async () => {
    getToken.mockReturnValue("abc");
    answer('{"photoKey":"p1"}');
    const body = form();
    expect(await api.json("POST", "/staff/uploads", { body })).toEqual({ photoKey: "p1" });
    expect(sent().init?.body).toBe(body);
    expect(sent().headers.has("Content-Type")).toBe(false);
    expect(sent().headers.get("Authorization")).toBe("Bearer abc");
  });

  it("can have more time than 30 seconds", async () => {
    vi.useFakeTimers();
    hang();
    const failed = vi.fn();
    void api.json("POST", "/staff/uploads", { body: form(), timeout: 120_000 }).catch(failed);
    await vi.advanceTimersByTimeAsync(119_000);
    expect(failed).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1_000);
    expect(failed.mock.lastCall?.[0]).toMatchObject({ status: 0, code: "NETWORK" });
  });
});

describe("newKey", () => {
  it("makes a different UUID every time, without crypto.randomUUID", () => {
    vi.stubGlobal("crypto", { getRandomValues: crypto.getRandomValues.bind(crypto) });
    const keys = Array.from({ length: 100 }, newKey);
    for (const key of keys) expect(key).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(new Set(keys).size).toBe(100);
  });
});
