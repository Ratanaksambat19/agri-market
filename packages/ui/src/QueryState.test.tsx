// @vitest-environment happy-dom
import { setLocale } from "@agri/shared";
import { onlineManager, QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { act } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { show, text, withPage } from "../test/render";
import { QueryState } from "./QueryState";

withPage();
let client: QueryClient;
beforeEach(() => {
  setLocale("en");
  client = new QueryClient();
});
afterEach(() => {
  onlineManager.setOnline(true);
  load.mockReset().mockImplementation(async () => "goods");
});

const load = vi.fn(async () => "goods");

function Screen({ enabled = true }) {
  const query = useQuery({ queryKey: ["goods"], queryFn: load, enabled });
  return <QueryState query={query}>{(data) => data}</QueryState>;
}

/** Like a screen for one sale. */
function Sale({ number = "1" }) {
  const query = useQuery({ queryKey: ["sale", number], queryFn: load, retry: false });
  const notFound = { title: "No such sale", text: "", link: { href: "/", label: "Back" } };
  return <QueryState query={query} notFound={notFound}>{(data) => data}</QueryState>;
}
/** What refetchInterval does every few seconds. */
const refresh = () => void client.refetchQueries({ queryKey: ["sale"] });
/** The next answer waits until the test gives it. */
function hold() {
  let fail: (error: Error) => void = () => {};
  let give: (data: string) => void = () => {};
  load.mockImplementationOnce(() => new Promise((resolve, reject) => { give = resolve; fail = reject; }));
  return { fail: (error = new Error()) => fail(error), give: (data: string) => give(data) };
}
const missing = () => Object.assign(new Error(), { code: "NOT_FOUND" });

const open = (screen = <Screen />) => show(<QueryClientProvider client={client}>{screen}</QueryClientProvider>);
/** Lets React Query finish. */
const settle = () => act(() => new Promise((resolve) => setTimeout(resolve, 20)));
const tryAgain = () => document.querySelector<HTMLButtonElement>("[role=alert] button");

it("offers Try again when the phone is offline, and loads by itself when the connection returns", async () => {
  onlineManager.setOnline(false);
  open();
  await settle();
  expect(tryAgain()?.textContent).toBe("Try again");
  // Still offline, so nothing changes.
  act(() => tryAgain()!.click());
  await settle();
  expect(tryAgain()).not.toBeNull();
  expect(load).not.toHaveBeenCalled();

  onlineManager.setOnline(true);
  await settle();
  expect(text()).toBe("goods");
  expect(load).toHaveBeenCalledOnce();
});

it("shows the skeleton while it loads", async () => {
  open();
  expect(text()).toBe("Loading");
  await settle();
  expect(text()).toBe("goods");
});

it("shows the skeleton for a query that waits for something else", async () => {
  open(<Screen enabled={false} />);
  await settle();
  expect(text()).toBe("Loading");
});

it("keeps the error and a free button while the list refreshes by itself", async () => {
  load.mockRejectedValueOnce(new Error());
  open(<Sale />);
  await settle();
  const button = tryAgain();
  expect(button?.textContent).toBe("Try again");

  const answer = hold();
  act(() => refresh());
  await settle();
  expect(load).toHaveBeenCalledTimes(2);
  // The same button, so a finger that is already on it still presses it.
  expect(tryAgain()).toBe(button);
  expect(button?.disabled).toBe(false);

  answer.give("goods");
  await settle();
  expect(text()).toBe("goods");
});

it("keeps saying that it does not exist while it refreshes", async () => {
  load.mockRejectedValueOnce(missing());
  open(<Sale />);
  await settle();
  expect(text()).toContain("No such sale");
  hold();
  act(() => refresh());
  await settle();
  expect(load).toHaveBeenCalledTimes(2);
  expect(text()).toContain("No such sale");
});

it("shows that Try again is working, until the answer", async () => {
  load.mockRejectedValueOnce(new Error());
  open(<Sale />);
  await settle();
  const answer = hold();
  act(() => tryAgain()!.click());
  await settle();
  expect(tryAgain()?.getAttribute("aria-busy")).toBe("true");
  answer.fail();
  await settle();
  expect(tryAgain()?.disabled).toBe(false);
});

it("a tap also works while the list refreshes by itself", async () => {
  load.mockRejectedValueOnce(new Error());
  open(<Sale />);
  await settle();
  const answer = hold();
  act(() => refresh());
  await settle();
  act(() => tryAgain()!.click());
  await settle();
  expect(tryAgain()?.getAttribute("aria-busy")).toBe("true");
  // It joins the request that is on its way.
  expect(load).toHaveBeenCalledTimes(2);
  answer.give("goods");
  await settle();
  expect(text()).toBe("goods");
});

it("does not lock the button when Try again is pressed offline", async () => {
  onlineManager.setOnline(false);
  open();
  await settle();
  act(() => tryAgain()!.click());
  await settle();
  expect(tryAgain()?.disabled).toBe(false);
});

it("starts with the skeleton again for another sale", async () => {
  load.mockRejectedValueOnce(missing());
  const sale = (number: string) => show(<QueryClientProvider client={client}><Sale number={number} /></QueryClientProvider>);
  sale("1");
  await settle();
  expect(text()).toContain("No such sale");
  hold();
  sale("2");
  await settle();
  expect(text()).toBe("Loading");
});
