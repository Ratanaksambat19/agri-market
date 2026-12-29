// @vitest-environment happy-dom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, createElement as h, useEffect, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { BuyerMe, BuyerMeInput } from "@agri/api";
import { AccessProvider } from "@/access";
import { startSession, useBuyer, useDropoffPoints, useSaveBuyer, useSession, useStartSession } from "./session";

const dara: BuyerMe = { name: "Dara", username: "dara", photoUrl: null, phone: "011 111 111", defaultPointId: null, locale: "km", canMessage: true };

/** What the server has. */
let saved: BuyerMe;
let calls: string[];
/** What a request waits for, by method and path. */
let waits: Record<string, Promise<void>>;
/** What happens to one request instead of an answer. */
let fails: Record<string, () => Response>;

async function server(url: string, init: RequestInit): Promise<Response> {
  const call = `${init.method} ${url.replace("/api/v1/buyer", "")}`;
  const body = init.body ? JSON.parse(String(init.body)) : undefined;
  calls.push(call === "PATCH /me" ? `${call} ${init.body}` : call);
  if (call === "PATCH /me" && !fails[call]) saved = { ...saved, ...(body as BuyerMeInput) };
  // What it had when the request came in, as with a slow answer.
  const answers: Record<string, unknown> = {
    "POST /session": { token: "token", expiresAt: "2026-12-28T20:00:00Z", buyer: saved },
    "GET /dropoff-points": [],
  };
  const answer = answers[call] ?? saved;
  await waits[call];
  return fails[call]?.() ?? Response.json(answer);
}

const lost = () => { throw new TypeError("Failed to fetch"); };
function hold(call: string) {
  let release = () => {};
  waits[call] = new Promise((resolve) => { release = resolve; });
  return () => { delete waits[call]; release(); };
}

let root: Root;
const newClient = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });

/** The access of the real app, and one component. A new client is what a change of language gives. */
function show(Screen: () => ReactNode, client = newClient()) {
  function App() {
    const signedIn = useSession().status === "signed-in";
    return h(AccessProvider, { grant: { signedIn, permissions: {}, pointIds: [] }, children: h(Screen) });
  }
  act(() => root.render(h(QueryClientProvider, { client, key: Math.random(), children: h(App) })));
}
const settle = () => act(() => new Promise((resolve) => setTimeout(resolve, 20)));

/** What a screen has: the buyer, and a save for each field. */
let screen: { buyer: ReturnType<typeof useBuyer>; phone: ReturnType<typeof useSaveBuyer>; point: ReturnType<typeof useSaveBuyer> };
function Profile() {
  const parts = { buyer: useBuyer(), phone: useSaveBuyer(), point: useSaveBuyer() };
  // Read here, because React Query only draws again for what a component reads.
  const text = [parts.buyer.data?.phone, parts.buyer.error, parts.buyer.data?.defaultPointId, parts.phone.status, parts.point.status].join(" ");
  useEffect(() => { screen = parts; });
  return text;
}
const phone = () => screen.buyer.data?.phone;

beforeEach(async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  saved = dara;
  calls = [];
  waits = {};
  fails = {};
  vi.stubGlobal("fetch", server);
  root = createRoot(document.body.appendChild(document.createElement("div")));
  await startSession();
  calls = [];
});
afterEach(() => {
  act(() => root.unmount());
  document.body.replaceChildren();
  vi.unstubAllGlobals();
});

it("shows the buyer of the session at once, then what the server has now, and asks only once", async () => {
  // Changed on another phone, after this app opened.
  saved = { ...dara, phone: "022 222 222" };
  const client = newClient();
  show(Profile, client);
  expect(phone()).toBe("011 111 111");
  await settle();
  expect(phone()).toBe("022 222 222");
  show(Profile, client);
  await settle();
  expect(calls).toEqual(["GET /me"]);
});

it("keeps showing the buyer when loading fails", async () => {
  fails["GET /me"] = lost;
  show(Profile);
  await settle();
  expect(screen.buyer.error).not.toBeNull();
  expect(phone()).toBe("011 111 111");
});

it("sends only the field that was left, and shows the answer everywhere", async () => {
  show(() => { const { buyer } = useSession(); return [h(Profile, { key: 1 }), h("b", { key: 2 }, buyer?.phone)]; });
  await settle();
  calls = [];
  act(() => screen.phone.mutate({ phone: "012 345 678" }));
  await settle();
  expect(calls).toEqual(['PATCH /me {"phone":"012 345 678"}']);
  expect(phone()).toBe("012 345 678");
  expect(document.querySelector("b")?.textContent).toBe("012 345 678");
});

it("sends nothing when the field did not change", async () => {
  show(Profile);
  await settle();
  calls = [];
  act(() => screen.phone.mutate({ phone: "011 111 111" }));
  await settle();
  expect(calls).toEqual([]);
  expect(screen.phone.status).toBe("success");
});

it("sends two quick saves one after another, so both stay", async () => {
  show(Profile);
  await settle();
  calls = [];
  const release = hold("PATCH /me");
  act(() => screen.phone.mutate({ phone: "012 345 678" }));
  act(() => screen.point.mutate({ defaultPointId: "sen_sok" }));
  await settle();
  expect(calls).toHaveLength(1);
  release();
  await settle();
  expect(calls).toEqual(['PATCH /me {"phone":"012 345 678"}', 'PATCH /me {"defaultPointId":"sen_sok"}']);
  expect(screen.buyer.data).toMatchObject({ phone: "012 345 678", defaultPointId: "sen_sok" });
});

it("saves the last value when one field is saved, changed and put back quickly", async () => {
  show(Profile);
  await settle();
  const release = hold("PATCH /me");
  act(() => screen.phone.mutate({ phone: "012 345 678" }));
  act(() => screen.phone.mutate({ phone: "011 111 111" }));
  await settle();
  release();
  await settle();
  expect(saved.phone).toBe("011 111 111");
  expect(phone()).toBe("011 111 111");
});

it("keeps the old value after an error, tells the right field, and still sends the next save", async () => {
  show(Profile);
  await settle();
  const release = hold("PATCH /me");
  fails["PATCH /me"] = () => {
    delete fails["PATCH /me"];
    return Response.json({ code: "INVALID_INPUT", message: "", requestId: "1" }, { status: 400 });
  };
  act(() => screen.phone.mutate({ phone: "12" }));
  act(() => screen.point.mutate({ defaultPointId: "sen_sok" }));
  release();
  await settle();
  expect(screen.phone.error).toMatchObject({ code: "INVALID_INPUT" });
  expect(screen.point.status).toBe("success");
  expect(screen.buyer.data).toMatchObject({ phone: "011 111 111", defaultPointId: "sen_sok" });
});

it("asks what the server has after a save without an answer, and does not take the old value for saved", async () => {
  show(Profile);
  await settle();
  // The server saves it, but the answer is lost, and so is the question after it.
  fails["PATCH /me"] = () => { saved = { ...saved, phone: "012 345 678" }; return lost(); };
  fails["GET /me"] = lost;
  act(() => screen.phone.mutate({ phone: "012 345 678" }));
  await settle();
  expect(screen.phone.error).toMatchObject({ code: "NETWORK" });
  expect(phone()).toBe("011 111 111");
  // The buyer puts the old number back. This must reach the server, though it looks the same here.
  fails = {};
  act(() => screen.phone.mutate({ phone: "011 111 111" }));
  await settle();
  expect(saved.phone).toBe("011 111 111");

  fails["PATCH /me"] = () => { saved = { ...saved, phone: "012 345 678" }; return lost(); };
  act(() => screen.phone.mutate({ phone: "012 345 678" }));
  await settle();
  expect(phone()).toBe("012 345 678");
});

it("keeps a save that is on its way when the language changes", async () => {
  show(Profile);
  await settle();
  const release = hold("PATCH /me");
  act(() => screen.phone.mutate({ phone: "012 345 678" }));
  await settle();
  show(Profile); // With a new QueryClient, as AppGate does.
  await settle();
  release();
  await settle();
  expect(phone()).toBe("012 345 678");
});

it("can save right after the session has started", async () => {
  fails["POST /session"] = () => Response.json({ code: "INVALID_TELEGRAM_DATA", message: "", requestId: "1" }, { status: 401 });
  await expect(startSession()).rejects.toMatchObject({ status: 401 });
  fails = {};
  calls = [];
  // The welcome screen: start, then save whether messages are allowed.
  let start = () => {};
  show(() => {
    const session = useStartSession();
    const save = useSaveBuyer();
    start = () => session.mutate(undefined, { onSuccess: () => save.mutate({ canMessage: false }) });
    return null;
  });
  act(() => start());
  await settle();
  expect(calls).toEqual(["POST /session", 'PATCH /me {"canMessage":false}']);
});

it("loads nothing when nobody is signed in", async () => {
  fails["POST /session"] = () => Response.json({ code: "INVALID_TELEGRAM_DATA", message: "", requestId: "1" }, { status: 401 });
  await expect(startSession()).rejects.toMatchObject({ status: 401 });
  calls = [];
  show(() => { useDropoffPoints(); return Profile(); });
  act(() => screen.phone.mutate({ phone: "012 345 678" }));
  await settle();
  expect(calls).toEqual([]);
  expect(screen.phone.error?.message).toBe("Not allowed: profile.edit");
});
