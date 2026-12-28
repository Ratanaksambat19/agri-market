// @vitest-environment happy-dom
import { createClient, staffApi, type StaffMe } from "@agri/api";
import { setLocale } from "@agri/shared";
import { Button } from "@agri/ui";
import { onlineManager, QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { STAFF } from "../test/people";
import { STAFF_ACTIONS } from "../test/staffActions";
import { createAccess, type Grant } from ".";

const { AccessProvider, ActionButton, ActionLink, Can, RequireAccess, useActionMutation } = createAccess(STAFF_ACTIONS);

const NO_ACCESS = "You cannot open this page";
const waiting = { pointId: "sen_sok", status: "waiting_goods" };

let root: Root;
let queries: QueryClient;

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  setLocale("en");
  queries = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  root = createRoot(document.body.appendChild(document.createElement("div")));
});

afterEach(() => {
  act(() => root.unmount());
  queries.clear();
  onlineManager.setOnline(true);
  document.body.replaceChildren();
  vi.unstubAllGlobals();
});

const show = (children: ReactNode) =>
  act(() => root.render(<QueryClientProvider client={queries}>{children}</QueryClientProvider>));
const showAs = (grant: Grant | null, children: ReactNode) =>
  show(<AccessProvider grant={grant}>{children}</AccessProvider>);

const text = () => document.body.textContent;
const button = () => document.querySelector("button");
const tap = () => act(() => button()!.click());

/** Lets React and React Query finish, until the check passes. */
async function until(check: () => void) {
  for (let turn = 0; turn < 50; turn++) {
    await act(() => new Promise((resolve) => setTimeout(resolve)));
    try {
      return check();
    } catch {
      // Not yet.
    }
  }
  check();
}

describe("Can, ActionButton and ActionLink", () => {
  const all = (
    <>
      <Can action="items.create">secret</Can>
      <ActionButton action="items.create">add</ActionButton>
      <ActionLink action="items.create" href="/items/new">open</ActionLink>
    </>
  );

  it("draw what is allowed", () => {
    showAs(STAFF.distributor, all);
    expect(text()).toBe("secretaddopen");
    expect(document.querySelector("a")?.getAttribute("href")).toBe("/items/new");
    // These are for our check only, not for the page.
    expect(button()?.hasAttribute("action")).toBe(false);
  });

  it("draw nothing when it is refused, or not known yet", () => {
    showAs(STAFF.viewer, all);
    expect(text()).toBe("");
    expect(document.querySelector("button, a")).toBeNull();
    showAs(null, all);
    expect(text()).toBe("");
  });

  it("follow the point and the status", () => {
    const arrive = (pointId: string, status: string) => (
      <ActionButton action="delivery.arrive" pointId={pointId} status={status}>arrived</ActionButton>
    );
    showAs(STAFF["dropoff-sen-sok"], arrive("sen_sok", "waiting_goods"));
    expect(button()).not.toBeNull();
    showAs(STAFF["dropoff-sen-sok"], arrive("phnom_penh", "waiting_goods"));
    expect(button()).toBeNull();
    showAs(STAFF["dropoff-sen-sok"], arrive("sen_sok", "ready_for_pickup"));
    expect(button()).toBeNull();
  });

  it("Can shows its fallback instead", () => {
    showAs(STAFF.viewer, <Can action="items.create" fallback="look only">secret</Can>);
    expect(text()).toBe("look only");
  });

  it("say so when the provider is missing", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => show(<Can action="items.view">secret</Can>)).toThrow("AccessProvider");
  });
});

describe("RequireAccess", () => {
  const page = <RequireAccess action="items.view">items</RequireAccess>;

  it("shows the page, or says that it cannot be opened", () => {
    showAs(STAFF.distributor, page);
    expect(text()).toBe("items");
    showAs(STAFF["dropoff-both"], page);
    expect(document.querySelector("[role=alert] h2")?.textContent).toBe(NO_ACCESS);
    expect(text()).toBe(NO_ACCESS);
  });

  it("says it in Khmer", () => {
    setLocale("km");
    showAs(STAFF["dropoff-both"], page);
    expect(text()).toBe("អ្នកមិនអាចបើកទំព័រនេះបានទេ");
  });

  it("does not say it while the grant is loading", () => {
    const own = <RequireAccess action="items.view" fallback="own message">items</RequireAccess>;
    for (const each of [page, own]) {
      showAs(null, each);
      expect(document.querySelector("[role=status]")).not.toBeNull();
      expect(text()).toBe("Loading");
    }
    showAs(STAFF.distributor, own);
    expect(text()).toBe("items");
    showAs(STAFF["dropoff-both"], own);
    expect(text()).toBe("own message");
  });
});

describe("useActionMutation", () => {
  /** Plain Button, so the tap arrives even when the action is refused. */
  function Arrive({ send, pointId = "sen_sok", status = "waiting_goods" }: { send: () => Promise<unknown>; pointId?: string; status?: string }) {
    const arrive = useActionMutation("delivery.arrive", { pointId, status }, { mutationFn: send });
    return <Button onClick={() => arrive.mutate()}>{arrive.error?.message ?? arrive.status}</Button>;
  }

  it("sends what is allowed", async () => {
    const send = vi.fn(async () => {});
    showAs(STAFF["dropoff-sen-sok"], <Arrive send={send} />);
    tap();
    await until(() => expect(text()).toBe("success"));
    expect(send).toHaveBeenCalledOnce();
  });

  it.each<[string, Grant | null, object]>([
    ["the permission is missing", STAFF.viewer, {}],
    ["it is another point", STAFF["dropoff-sen-sok"], { pointId: "phnom_penh" }],
    ["the person has no point", STAFF.distributor, {}],
    ["the status is wrong", STAFF["dropoff-sen-sok"], { status: "finished" }],
    ["the person is signed out", { ...STAFF["dropoff-sen-sok"], signedIn: false }, {}],
    ["the grant is still loading", null, {}],
  ])("sends nothing on a tap when %s", async (_why, grant, props) => {
    const send = vi.fn(async () => {});
    showAs(grant, <Arrive send={send} {...props} />);
    tap();
    await until(() => expect(text()).toBe("Not allowed: delivery.arrive"));
    expect(send).not.toHaveBeenCalled();
  });

  it("uses the newest grant", async () => {
    const send = vi.fn(async () => {});
    showAs(STAFF["dropoff-sen-sok"], <Arrive send={send} />);
    showAs(STAFF.viewer, <Arrive send={send} />);
    tap();
    await until(() => expect(text()).toBe("Not allowed: delivery.arrive"));
    expect(send).not.toHaveBeenCalled();
  });

  // A payment that waits for the connection would go out minutes later, when nobody expects it.
  it("fails at once on an offline phone, and sends nothing later", async () => {
    onlineManager.setOnline(false);
    const send = vi.fn(async () => {
      throw new Error("NETWORK");
    });
    // Not even an app that asks for waiting gets it.
    queries.setDefaultOptions({ mutations: { networkMode: "online" } });
    const waits = { networkMode: "online" } as object;
    function Pay() {
      const pay = useActionMutation("delivery.arrive", waiting, { ...waits, mutationFn: send });
      return <Button onClick={() => pay.mutate()}>{pay.error?.message ?? (pay.isPaused ? "waiting" : pay.status)}</Button>;
    }
    showAs(STAFF["dropoff-sen-sok"], <Pay />);
    tap();
    await until(() => expect(text()).toBe("NETWORK"));
    onlineManager.setOnline(true);
    await act(() => new Promise((resolve) => setTimeout(resolve, 20)));
    expect(send).toHaveBeenCalledOnce();
  });

  it("a button that is sending cannot be tapped again", async () => {
    let finish = () => {};
    const send = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)));
    function Screen() {
      const arrive = useActionMutation("delivery.arrive", waiting, { mutationFn: send });
      return <ActionButton action="delivery.arrive" {...waiting} loading={arrive.isPending} onClick={() => arrive.mutate()}>arrived</ActionButton>;
    }
    showAs(STAFF["dropoff-sen-sok"], <Screen />);
    tap();
    await until(() => expect(button()?.disabled).toBe(true));
    tap();
    tap();
    await until(() => expect(send).toHaveBeenCalledOnce());
    finish();
    await until(() => expect(button()?.disabled).toBe(false));
    expect(send).toHaveBeenCalledOnce();
    tap();
    await until(() => expect(send).toHaveBeenCalledTimes(2));
    finish();
  });
});

describe("after a 403", () => {
  // The same parts as in a real app: the client, /staff/me, and a screen.
  const me = ({ permissions, pointIds }: Grant): StaffMe => ({
    name: "Sophea",
    username: "sophea",
    role: { key: "any", name: "Any" },
    points: pointIds.map((id) => ({ id, name: id })),
    permissions,
  });

  it("the app loads the grant again, and the button goes away", async () => {
    let onServer: Grant = STAFF["dropoff-sen-sok"];
    const requests: string[] = [];
    vi.stubGlobal("fetch", async (url: string, { method }: RequestInit) => {
      requests.push(`${method} ${url}`);
      if (method === "GET") return Response.json(me(onServer));
      return Response.json({ code: "FORBIDDEN", message: "", requestId: "1" }, { status: 403 });
    });
    const api = staffApi(
      createClient({
        getToken: () => "token",
        getLocale: () => "en",
        onSignedOut: () => {},
        onForbidden: () => void queries.invalidateQueries({ queryKey: ["me"] }),
      }),
    );

    function Screen() {
      const arrive = useActionMutation("delivery.arrive", waiting, {
        mutationFn: () => api.arrive("SO-0031", "sen_sok", { receivedPacks: 1 }),
      });
      return (
        <RequireAccess action="delivery.view" pointId="sen_sok">
          {arrive.error?.message}
          <ActionButton action="delivery.arrive" {...waiting} onClick={() => arrive.mutate()}>arrived</ActionButton>
        </RequireAccess>
      );
    }
    const seen: (string | null)[] = [];
    function App() {
      const { data } = useQuery({ queryKey: ["me"], queryFn: api.getMe });
      const grant = data ? { signedIn: true, permissions: data.permissions, pointIds: data.points.map(({ id }) => id) } : null;
      return <AccessProvider grant={grant}><Screen /></AccessProvider>;
    }
    new MutationObserver(() => seen.push(text())).observe(document.body, { childList: true, subtree: true, characterData: true });

    show(<App />);
    expect(text()).toBe("Loading");
    await until(() => expect(text()).toBe("arrived"));

    onServer = STAFF.viewer;
    tap();
    await until(() => expect(button()).toBeNull());
    expect(requests).toEqual([
      "GET /api/v1/staff/me",
      "POST /api/v1/staff/deliveries/SO-0031/sen_sok/arrive",
      "GET /api/v1/staff/me",
    ]);
    // The viewer may still see the page, so neither message flashed on the way.
    expect(seen.length).toBeGreaterThan(0);
    expect(seen.some((each) => each?.includes(NO_ACCESS))).toBe(false);
    expect(seen.lastIndexOf("Loading")).toBeLessThan(seen.indexOf("arrived"));
  });
});
