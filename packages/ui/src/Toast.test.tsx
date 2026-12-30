// @vitest-environment happy-dom
import { act } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { show, withPage } from "../test/render";
import { showToast, Toast } from "./Toast";

withPage();
beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

const box = () => document.querySelector("[role=status]")!;
/** Lets the observer report. */
const settle = () => act(() => vi.advanceTimersByTimeAsync(1));
/** The later one is on top, and here it is the first in the page. */
function dialogs() {
  const [second, first] = [0, 1].map(() => document.body.appendChild(document.createElement("dialog")));
  return { first, second };
}

it("shows for four seconds, from the last text", async () => {
  show(<Toast />);
  act(() => showToast("one"));
  await act(() => vi.advanceTimersByTimeAsync(3000));
  act(() => showToast("two"));
  await act(() => vi.advanceTimersByTimeAsync(3000));
  expect(box().textContent).toBe("two");
  await act(() => vi.advanceTimersByTimeAsync(1100));
  expect(box().textContent).toBe("");
});

it("is in the open sheet that is on top, and always the same box", async () => {
  show(<Toast />);
  act(() => showToast("saved"));
  const same = box();
  expect(same.parentElement).toBe(document.body);
  const { first, second } = dialogs();
  first.showModal();
  await settle();
  expect(same.parentElement).toBe(first);
  second.showModal();
  await settle();
  expect(same.parentElement).toBe(second);
  // It slides away.
  second.dataset.closing = "";
  await settle();
  expect(same.parentElement).toBe(first);
  // Its whole screen goes away.
  first.remove();
  await settle();
  expect(same.parentElement).toBe(document.body);
  expect(same.textContent).toBe("saved");
});

it("goes away with the app", () => {
  show(<Toast />);
  show(null);
  expect(box()).toBeNull();
});
