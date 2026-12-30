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
import { useCreateItem, useItem, useItems, useSaveItem, useUploadPhoto } from "./items";

// The real hooks, cache and API client, with a server that only knows items.

const item = (id: string, more: Partial<Item> = {}): Item => ({
  id, code: `VEG-${id}`, nameKm: `Item ${id}`, nameEn: null, photoKey: null, photoUrl: null, pricePerKg: 3000, usualKg: 60, hidden: false, ...more,
});
const input = { nameKm: "Item 1", pricePerKg: 3500, usualKg: 60 };
const photo = new Blob(["photo"], { type: "image/jpeg" });

const UPLOAD = "POST /staff/uploads";
const ALL = "GET /staff/items";
const SHOWN = "GET /staff/items?hidden=false";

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
  if (request === UPLOAD) return Response.json({ photoUrl: "/photos/1", photoKey: "photo_1" }, { status: 201 });
  if (method === "GET") {
    // Newest first, two at a time.
    const { searchParams } = new URL(path, "http://localhost");
    const all = saved.filter(({ hidden }) => !searchParams.has("hidden") || !hidden).reverse();
    const start = searchParams.has("cursor") ? all.findIndex(({ id }) => id === searchParams.get("cursor")) + 1 : 0;
    const items = all.slice(start, start + 2);
    return Response.json({ items, nextCursor: start + 2 < all.length ? Number(items[1].id) : null });
  }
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

const names = (items?: Item[]) => items?.map(({ nameKm }) => nameKm);

it("shows a saved item in both lists at once, and asks for the lists again", async () => {
  const { now } = await open(() => ({ all: useItems({ includeHidden: true }), shown: useItems(), save: useSaveItem("1") }));
  // The refresh never answers, so what shows comes from the answer to saving.
  instead[ALL] = instead[SHOWN] = () => new Promise(() => {});
  requests = [];
  act(() => now().save.mutate({ ...input, nameKm: "New name", hidden: true }));
  await pass();
  expect(now().save.isSuccess).toBe(true);
  expect(names(now().all.data)).toEqual(["Item 2", "New name", "Item 3"]);
  expect(names(now().shown.data)).toEqual(["Item 2"]);
  expect(requests).toEqual(["PATCH /staff/items/1", ALL, SHOWN]);
});

it("shows a new item, also when an older answer comes late", async () => {
  const { now } = await open(() => ({ items: useItems(), save: useCreateItem() }));
  const old = answer(SHOWN, "");
  let arrive = () => {};
  instead[SHOWN] = () => new Promise((resolve) => (arrive = () => resolve(old)));
  await pass(LIVE);
  instead = {};
  act(() => now().save.mutate({ ...input, nameKm: "Cabbage" }));
  await pass();
  arrive();
  await pass();
  expect(names(now().items.data)).toEqual(["Cabbage", "Item 2", "Item 1"]);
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
  expect(now()).toMatchObject({ data: { nameKm: "Item 4" } });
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
  expect(now().items.data).toEqual([item("2"), item("1")]);
});

it("shows an item that was saved although the answer got lost", async () => {
  const { now } = await open(() => ({ items: useItems(), save: useCreateItem() }));
  instead["POST /staff/items"] = () => {
    answer("POST /staff/items", JSON.stringify({ ...input, nameKm: "Cabbage" }));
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
  await act(async () => expect(await now().mutateAsync(photo)).toEqual({ photoKey: "photo_1", photoUrl: "/photos/1" }));
  expect(requests).toEqual([UPLOAD]);
});

it("gives up on an upload that hangs, but not on a slow one", async () => {
  const { now } = await open(() => useUploadPhoto());
  instead[UPLOAD] = () => new Promise((resolve) => setTimeout(() => resolve(answer(UPLOAD, "")), 110_000));
  act(() => now().mutate(photo));
  await pass(111_000);
  expect(now().data).toMatchObject({ photoKey: "photo_1" });
  await pass(60_000);
  expect(signal?.aborted).toBe(false);

  instead[UPLOAD] = () => new Promise((_, reject) => signal!.addEventListener("abort", () => reject(signal!.reason)));
  act(() => now().mutate(photo));
  await pass(119_000);
  expect(now().isPending).toBe(true);
  await pass(2000);
  expect(now().error).toMatchObject({ name: "ApiError", status: 0, code: "NETWORK" });
  expect(signal?.aborted).toBe(true);
});

// "A failed upload does not leave a half-saved item", used the way the form uses it: first the photo, then the item.
it.each<[string, () => Response | Promise<Response>]>([
  ["the server refuses the photo", () => refuse(400, "INVALID_INPUT")],
  ["the photo does not arrive", lost],
  ["a proxy says that it is too large", () => new Response("<html>", { status: 413 })],
])("saves nothing when %s, and a second try saves everything", async (_, fail) => {
  const { now } = await open(() => ({ items: useItems(), upload: useUploadPhoto(), save: useCreateItem() }));
  const submit = async () => {
    const { photoKey } = await now().upload.mutateAsync(photo);
    await now().save.mutateAsync({ ...input, nameKm: "Cabbage", photoKey });
  };
  instead[UPLOAD] = fail;
  requests = [];
  await act(() => expect(submit()).rejects.toMatchObject({ name: "ApiError" }));
  await pass();
  expect(requests).not.toContain("POST /staff/items");
  expect(saved).toHaveLength(3);
  expect(names(now().items.data)).toEqual(["Item 2", "Item 1"]);

  instead = {};
  requests = [];
  await act(submit);
  expect(requests.slice(0, 2)).toEqual([UPLOAD, "POST /staff/items"]);
  expect(saved).toHaveLength(4);
  expect(saved[3]).toMatchObject({ nameKm: "Cabbage", photoKey: "photo_1" });
});

it("asks and sends nothing without the permission", async () => {
  const { now } = await open(() => ({ items: useItems(), create: useCreateItem(), upload: useUploadPhoto() }), ["SALES.VIEW"]);
  act(() => now().create.mutate(input));
  act(() => now().upload.mutate(photo));
  await pass();
  expect(now().create.error?.message).toBe("Not allowed: items.create");
  expect(now().upload.error?.message).toBe("Not allowed: items.uploadPhoto");
  expect(requests).toEqual([]);
});
