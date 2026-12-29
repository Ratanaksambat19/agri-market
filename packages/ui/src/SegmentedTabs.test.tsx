// @vitest-environment happy-dom
import { act } from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { beforeEach, expect, it, vi } from "vitest";
import { show, withPage } from "../test/render";
import { forgetTabs, SegmentedTabs, useTabParam } from "./SegmentedTabs";

const address = vi.hoisted(() => ({ path: "", search: "" }));
vi.mock("next/navigation", () => ({
  usePathname: () => address.path,
  useSearchParams: () => new URLSearchParams(address.search),
}));

withPage();
beforeEach(() => forgetTabs());

function Orders({ name = "tab" }) {
  const [tab, setTab] = useTabParam(name, ["item", "buyer"]);
  const tabs = ["item", "buyer"].map((value) => ({ value, label: value }));
  return <SegmentedTabs label="Orders" value={tab} onChange={setTab} tabs={tabs} />;
}

const chosen = (page: Element = document.body) => page.querySelector("[aria-selected=true]")?.textContent;

/** Opens a screen as a new one, like a link or the back button. */
function go(path: string, name?: string) {
  [address.path, address.search = ""] = path.split("?");
  show(<Orders key={Math.random()} name={name} />);
}

/** Next.js gives the new address to useSearchParams. */
function pick(tab: string) {
  vi.spyOn(window.history, "replaceState").mockImplementationOnce((_state, _title, url) => {
    address.search = String(url).slice(1);
  });
  act(() => [...document.querySelectorAll("button")].find(({ textContent }) => textContent === tab)!.click());
  show(<Orders />);
}

it("moves with the arrow keys, Home and End, also faster than the screen follows", () => {
  const onChange = vi.fn();
  const tabs = ["a", "b", "c"].map((value) => ({ value, label: value }));
  const press = (key: string) => {
    act(() => document.activeElement!.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true })));
    return [onChange.mock.lastCall?.[0], document.activeElement!.textContent];
  };
  // The value stays "a", like an address that has not changed yet.
  show(<SegmentedTabs label="Three" value="a" onChange={onChange} tabs={tabs} />);
  document.querySelector("button")!.focus();
  for (const [key, tab] of [["ArrowRight", "b"], ["ArrowRight", "c"], ["ArrowRight", "a"], ["ArrowLeft", "c"], ["Home", "a"], ["End", "c"]]) {
    expect(press(key)).toEqual([tab, tab]);
  }
  onChange.mockClear();
  press("ArrowDown");
  expect(onChange).not.toHaveBeenCalled();
});

it.each([["b", "b"], ["unknown", "a"]])("gives the Tab key one tab when the value is %s", (value, reached) => {
  const tabs = ["a", "b"].map((each) => ({ value: each, label: each }));
  show(<SegmentedTabs label="Two" value={value} onChange={() => {}} tabs={tabs} />);
  expect([...document.querySelectorAll("[role=tab][tabindex='0']")].map((tab) => tab.textContent)).toEqual([reached]);
});

it("shows the same tab after leaving and coming back without it in the address", () => {
  go("/sales/SO-0031/orders");
  expect(chosen()).toBe("item");
  pick("buyer");
  expect(chosen()).toBe("buyer");
  go("/orders/0147");
  go("/sales/SO-0031/orders");
  expect(chosen()).toBe("buyer");
  pick("item");
  go("/sales/SO-0031/orders");
  expect(chosen()).toBe("item");
});

it("remembers a tab from a link too, and the address always wins", () => {
  go("/sales/SO-0031/orders?tab=buyer");
  go("/sales/SO-0031/orders");
  expect(chosen()).toBe("buyer");
  go("/sales/SO-0031/orders?tab=item");
  expect(chosen()).toBe("item");
});

it("keeps each path and name apart, and ignores an unknown tab", () => {
  go("/sales/SO-0031/orders?tab=buyer");
  go("/sales/SO-0032/orders");
  expect(chosen()).toBe("item");
  go("/sales/SO-0031/orders", "other");
  expect(chosen()).toBe("item");
  go("/sales/SO-0031/orders?tab=nope");
  expect(chosen()).toBe("buyer");
});

it("forgets every tab for the next person", () => {
  go("/sales/SO-0031/orders?tab=buyer");
  forgetTabs();
  go("/sales/SO-0031/orders");
  expect(chosen()).toBe("item");
});

it("first draws what the server drew, then the remembered tab", async () => {
  go("/sales/SO-0031/orders?tab=buyer");
  address.search = "";
  const page = document.body.appendChild(document.createElement("div"));
  // The server remembers nothing.
  page.innerHTML = renderToString(<Orders />);
  expect(chosen(page)).toBe("item");
  const problem = vi.fn();
  const root = await act(async () => hydrateRoot(page, <Orders />, { onRecoverableError: problem }));
  expect(chosen(page)).toBe("buyer");
  expect(problem).not.toHaveBeenCalled();
  act(() => root.unmount());
});
