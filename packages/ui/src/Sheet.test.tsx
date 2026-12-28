// @vitest-environment happy-dom
import { act } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { show, withPage } from "../test/render";
import { Sheet } from "./Sheet";

withPage();
beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

const never = new Promise<never>(() => {});
const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

/** happy-dom has no animations, so these stand in for the ones inside the dialog. */
function animations(...list: { finished: Promise<unknown>; endTime: number }[]) {
  const running = list.map(({ finished, endTime }) => ({ finished, effect: { getComputedTiming: () => ({ endTime }) } }));
  document.querySelector("dialog")!.getAnimations = () => running as unknown as Animation[];
}

const isOpen = () => document.querySelector("dialog")!.open;
const sheet = (open: boolean) => show(<Sheet open={open} title="Title" onClose={() => {}}>text</Sheet>);

it("closes after its own animation, and does not wait for one without an end", async () => {
  sheet(true);
  expect(isOpen()).toBe(true);
  const slide = new Promise((resolve) => setTimeout(resolve, 250));
  // A Spinner or a Skeleton inside the sheet.
  animations({ finished: slide, endTime: 250 }, { finished: never, endTime: Infinity });
  sheet(false);
  await wait(200);
  expect(isOpen()).toBe(true);
  await wait(60);
  expect(isOpen()).toBe(false);
});

it.each([
  ["there is no animation, as with reduced motion", () => []],
  ["it was cancelled", () => [{ finished: Promise.reject(new Error("cancelled")), endTime: 250 }]],
])("closes at once when %s", async (_why, list) => {
  sheet(true);
  animations(...list());
  sheet(false);
  await wait(0);
  expect(isOpen()).toBe(false);
});

it("closes in the end when an animation is paused", async () => {
  sheet(true);
  animations({ finished: never, endTime: 250 });
  sheet(false);
  await wait(1000);
  expect(isOpen()).toBe(false);
});

it("stays open when it is opened again while it closes", async () => {
  sheet(true);
  animations({ finished: never, endTime: 250 });
  sheet(false);
  await wait(500);
  sheet(true);
  await wait(400);
  // The time limit starts again with each closing.
  sheet(false);
  await wait(300);
  expect(isOpen()).toBe(true);
  sheet(true);
  await wait(5000);
  expect(isOpen()).toBe(true);
});
