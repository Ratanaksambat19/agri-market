// @vitest-environment happy-dom
import { QueryClientProvider } from "@tanstack/react-query";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Item, Permission } from "@agri/api";
import { AccessProvider } from "@/access";
import { ApiContext, connect } from "@/api";
import { signIn } from "@/auth";
import { LIVE } from "./keys";
import { useItem, useItems, useSaveItem, useUploadPhoto } from "./items";

// The real hooks, cache and API client, with a server that only knows items.

const item = (id: string, more: Partial<Item> = {}): Item => ({
  id, code: `VEG-${id}`, name: `Item ${id}`, photoUrl: null, pricePerKg: 3000, usualKg: 60, hidden: false, ...more,
});
const input = { name: "Item 1", pricePerKg: 3500, usualKg: 60 };
const photo = new Blob(["photo"], { type: "image/jpeg" });

let saved: Item[];
let requests: string[];
/** Of the last request, to see whether it was stopped. */
let signal: AbortSignal | null | undefined;
/** What a test wants to happen instead of the normal answer, by request. */
let instead: Record<string, () => Response | Promise<Response>>;
let root: Root;

const refuse = (status: number, code: string) => Response.json({ code, message: code, requestId: "req_1" }, { status });
const lost = () => Promise.reject(new TypeError("Failed to fetch"));

function answer(request: string, body: string): Response {
  const [method, path] = request.split(" ");
  if (request === "PUT /photos/1") return new Response(null, { status: 204 });
  if (request === "POST /staff/uploads") return Response.json({ uploadUrl: "/photos/1", photoKey: "photo_1" }, { status: 201 });
  if (method === "GET") return Response.json(saved.filter(({ hidden }) => path.endsWith("=true") || !hidden));
  const old = saved.find(({ id }) => path.endsWith(`/${id}`));
  const next = { ...(old ?? item(String(saved.length + 1))), ...JSON.parse(body) };
  saved = old ? saved.map((one) => (one === old ? next : one)) : [...saved, next];
  return Response.json(next);
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  saved = [item("1"), item("2"), item("3", { hidden: true })];
  requests = [];
  instead = {};
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    const request = `${init.method} ${url.replace("/api/v1", "")}`;
    requests.push(request);
    signal = init.signal;
    return instead[request]?.() ?? answer(request, String(init.body));
  });
  signIn("distributor");
  root = createRoot(document.body);
});
afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

/** Lets time pass, with everything that happens in it. */
const pass = (ms = 100) => act(() => vi.advanceTimersByTimeAsync(ms));

/** Draws a screen that uses the hooks. `now()` gives what they returned last. */
async function open<T>(useHooks: () => T, permissions: Permission[] = ["ITEMS.VIEW", "ITEMS.CREATE", "ITEMS.EDIT"]) {
  const { api, queryClient } = connect();
  const grant = { signedIn: true, permissions: Object.fromEntries(permissions.map((one) => [one, "ALL"])), pointIds: [] };
  const draws: T[] = [];
  const draw = (use: () => unknown) => {
    const Screen = () => {
      draws.push(use() as T);
      return null;
    };
    const inside = { grant, children: createElement(Screen) };
    act(() => root.render(
      createElement(QueryClientProvider, { client: queryClient },
        createElement(ApiContext, { value: api },
          createElement(AccessProvider, inside))),
    ));
  };
  draw(useHooks);
  await pass();
  return { now: () => draws[draws.length - 1], draw };
}

const names = (items?: Item[]) => items?.map(({ name }) => name);

it("shows a saved item in both lists at once, and asks for the lists again", async () => {
  const { now } = await open(() => ({ all: useItems({ includeHidden: true }), shown: useItems(), save: useSaveItem("1") }));
  // The refresh never answers, so what shows comes from the answer to saving.
  instead["GET /staff/items?includeHidden=true"] = instead["GET /staff/items?includeHidden=false"] = () => new Promise(() => {});
  requests = [];
  act(() => now().save.mutate({ ...input, name: "New name", hidden: true }));
  await pass();
  expect(now().save.isSuccess).toBe(true);
  expect(names(now().all.data)).toEqual(["New name", "Item 2", "Item 3"]);
  expect(names(now().shown.data)).toEqual(["Item 2"]);
  expect(requests).toEqual(["PATCH /staff/items/1", "GET /staff/items?includeHidden=true", "GET /staff/items?includeHidden=false"]);
});

it("shows a new item, also when an older answer comes late", async () => {
  const { now } = await open(() => ({ items: useItems(), save: useSaveItem() }));
  const old = Response.json(saved);
  let arrive = () => {};
  instead["GET /staff/items?includeHidden=false"] = () => new Promise((resolve) => (arrive = () => resolve(old)));
  await pass(LIVE);
  instead = {};
  act(() => now().save.mutate({ ...input, name: "Cabbage" }));
  await pass();
  arrive();
  await pass();
  expect(names(now().items.data)).toEqual(["Item 1", "Item 2", "Cabbage"]);
});

it("opens an item from the list without a request, and with the values that were just saved", async () => {
  const { now, draw } = await open(() => ({ items: useItems({ includeHidden: true }), save: useSaveItem("1"), item: undefined as unknown }));
  act(() => now().save.mutate(input));
  await pass();
  requests = [];
  draw(() => ({ item: useItem("1") }));
  expect(now().item).toMatchObject({ data: { pricePerKg: 3500 } });
  await pass();
  expect(requests).toEqual([]);
});

it("asks again for an item that is not in the list yet", async () => {
  const { now, draw } = await open(() => useItems({ includeHidden: true }) as unknown);
  saved = [...saved, item("4")];
  draw(() => useItem("4"));
  await pass();
  expect(now()).toMatchObject({ data: { name: "Item 4" } });
});

it("says when an item does not exist", async () => {
  const { now } = await open(() => useItem("9"));
  expect(now().error).toMatchObject({ status: 404, code: "NOT_FOUND" });
});

it("keeps the list when saving is refused, and passes the error on", async () => {
  const { now } = await open(() => ({ items: useItems(), save: useSaveItem("1") }));
  instead["PATCH /staff/items/1"] = () => refuse(400, "INVALID_INPUT");
  act(() => now().save.mutate(input));
  await pass();
  expect(now().save.error).toMatchObject({ code: "INVALID_INPUT" });
  expect(now().items.data).toEqual([item("1"), item("2")]);
});

it("shows an item that was saved although the answer got lost", async () => {
  const { now } = await open(() => ({ items: useItems(), save: useSaveItem() }));
  instead["POST /staff/items"] = () => {
    answer("POST /staff/items", JSON.stringify({ ...input, name: "Cabbage" }));
    return lost();
  };
  act(() => now().save.mutate(input));
  await pass();
  expect(now().save.error).toMatchObject({ code: "NETWORK" });
  expect(names(now().items.data)).toContain("Cabbage");
  // Sending it again by itself would make the item twice.
  await pass(LIVE - 1000);
  expect(requests.filter((request) => request === "POST /staff/items")).toHaveLength(1);
});

it("sends a photo, and gives its key", async () => {
  const { now } = await open(() => useUploadPhoto(), ["ITEMS.EDIT"]);
  await act(async () => expect(await now().mutateAsync(photo)).toEqual({ photoKey: "photo_1" }));
  expect(requests).toEqual(["POST /staff/uploads", "PUT /photos/1"]);
});

it("gives up on an upload that hangs, but not on a slow one", async () => {
  const { now } = await open(() => useUploadPhoto());
  instead["PUT /photos/1"] = () => new Promise((resolve) => setTimeout(() => resolve(new Response(null, { status: 204 })), 110_000));
  act(() => now().mutate(photo));
  await pass(111_000);
  expect(now().data).toEqual({ photoKey: "photo_1" });
  await pass(60_000);
  expect(signal?.aborted).toBe(false);

  instead["PUT /photos/1"] = () => new Promise(() => {});
  act(() => now().mutate(photo));
  await pass(119_000);
  expect(now().isPending).toBe(true);
  await pass(2000);
  expect(now().error).toMatchObject({ name: "ApiError", status: 0, code: "NETWORK" });
  expect(signal?.aborted).toBe(true);
});

// "A failed upload does not leave a half-saved item", used the way the form uses it: first the photo, then the item.
it.each<[string, string, () => Response | Promise<Response>]>([
  ["there is no link", "POST /staff/uploads", () => refuse(400, "INVALID_INPUT")],
  ["the photo does not arrive", "PUT /photos/1", lost],
  ["the storage refuses the photo", "PUT /photos/1", () => new Response("<Error/>", { status: 403 })],
])("saves nothing when %s, and a second try saves everything", async (_, request, fail) => {
  const { now } = await open(() => ({ items: useItems(), upload: useUploadPhoto(), save: useSaveItem() }));
  const submit = async () => {
    const { photoKey } = await now().upload.mutateAsync(photo);
    await now().save.mutateAsync({ ...input, name: "Cabbage", photoKey });
  };
  instead[request] = fail;
  requests = [];
  await act(() => expect(submit()).rejects.toMatchObject({ name: "ApiError" }));
  await pass();
  expect(requests).not.toContain("POST /staff/items");
  expect(saved).toHaveLength(3);
  expect(names(now().items.data)).toEqual(["Item 1", "Item 2"]);

  instead = {};
  requests = [];
  await act(submit);
  expect(requests.slice(0, 3)).toEqual(["POST /staff/uploads", "PUT /photos/1", "POST /staff/items"]);
  expect(saved).toHaveLength(4);
  expect(saved[3]).toMatchObject({ name: "Cabbage", photoKey: "photo_1" });
});

it("asks and sends nothing without the permission", async () => {
  const { now } = await open(() => ({ items: useItems(), create: useSaveItem(), upload: useUploadPhoto() }), ["SALES.VIEW"]);
  act(() => now().create.mutate(input));
  act(() => now().upload.mutate(photo));
  await pass();
  expect(now().create.error?.message).toBe("Not allowed: items.create");
  expect(now().upload.error?.message).toBe("Not allowed: items.uploadPhoto");
  expect(requests).toEqual([]);
});
