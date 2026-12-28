// @vitest-environment happy-dom
import { setLocale } from "@agri/shared";
import { onlineManager, QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { act } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { show, text, withPage } from "../test/render";
import { QueryState } from "./QueryState";

withPage();
beforeEach(() => setLocale("en"));
afterEach(() => onlineManager.setOnline(true));

const load = vi.fn(async () => "goods");

function Screen({ enabled = true }) {
  const query = useQuery({ queryKey: ["goods"], queryFn: load, enabled });
  return <QueryState query={query}>{(data) => data}</QueryState>;
}

const open = (screen = <Screen />) => show(<QueryClientProvider client={new QueryClient()}>{screen}</QueryClientProvider>);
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
