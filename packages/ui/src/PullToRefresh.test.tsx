// @vitest-environment happy-dom
import { setLocale } from "@agri/shared";
import { act } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { show, withPage } from "../test/render";
import { PullToRefresh } from "./PullToRefresh";

const refresh = vi.fn<() => Promise<unknown>>();

withPage();
beforeEach(() => {
  setLocale("en");
  vi.useFakeTimers();
  refresh.mockReset().mockResolvedValue(undefined);
  show(<main><PullToRefresh onRefresh={refresh}><p>text</p><input /><dialog>sheet</dialog></PullToRefresh></main>);
  // The page has been still for a while.
  act(() => void vi.advanceTimersByTime(1000));
});
afterEach(() => vi.useRealTimers());

type Finger = [x: number, y: number];
const area = () => document.querySelector("main")!;
const content = () => area().firstElementChild as HTMLElement;

/** True when the browser may still scroll. */
function touch(type: string, fingers: Finger[], on: Element = document.querySelector("p")!, cancelable = true) {
  const event = Object.assign(new Event(type, { bubbles: true, cancelable }), {
    touches: fingers.map(([clientX, clientY]) => ({ clientX, clientY })),
  });
  let goes = true;
  act(() => void (goes = on.dispatchEvent(event)));
  return goes;
}
/** Down from the middle of the screen, in small steps. */
function drag(dx: number, dy: number, on?: Element) {
  touch("touchstart", [[180, 300]], on);
  for (let step = 1; step <= 10; step++) touch("touchmove", [[180 + (dx * step) / 10, 300 + (dy * step) / 10]], on);
}
function pull(dx: number, dy: number, on?: Element) {
  drag(dx, dy, on);
  touch("touchend", [], on);
}
const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const loading = () => document.querySelector("[role=status]")!.textContent === "Loading";
const down = () => Number(/translateY\((.+)px\)/.exec(content().style.transform)?.[1] ?? 0);

it("refreshes when it is let go past 64 px, and not before", async () => {
  pull(0, 60);
  expect(refresh).not.toHaveBeenCalled();
  expect(down()).toBe(0);
  drag(0, 70);
  expect(refresh).not.toHaveBeenCalled();
  expect(down()).toBeGreaterThan(30);
  touch("touchend", []);
  expect(refresh).toHaveBeenCalledOnce();
  expect(loading()).toBe(true);
  // Even when the answer is there at once.
  await wait(450);
  expect(loading()).toBe(true);
  await wait(100);
  expect(loading()).toBe(false);
  expect(down()).toBe(0);
});

it("gets heavier the further it is pulled", () => {
  const places = [50, 100, 150, 400].map((dy) => {
    drag(0, dy);
    const place = down();
    touch("touchcancel", []);
    return place;
  });
  const [a, b, c, d] = places;
  expect(b - a).toBeLessThan(a);
  expect(c - b).toBeLessThan(b - a);
  expect(d).toBeLessThan(110);
});

it("does nothing while it loads, and works again after a refresh that failed", async () => {
  let fail: (error: Error) => void = () => {};
  refresh.mockImplementationOnce(() => new Promise((_resolve, reject) => (fail = reject)));
  pull(0, 100);
  await wait(5000);
  expect(loading()).toBe(true);
  pull(0, 100);
  expect(refresh).toHaveBeenCalledOnce();
  fail(new Error("No connection"));
  await wait(0);
  expect(loading()).toBe(false);
  pull(0, 100);
  expect(refresh).toHaveBeenCalledTimes(2);
});

it("lets go of a refresh that never ends", async () => {
  refresh.mockImplementationOnce(() => new Promise(() => {}));
  pull(0, 100);
  await wait(30_000);
  expect(loading()).toBe(true);
  await wait(5000);
  expect(loading()).toBe(false);
  pull(0, 100);
  expect(refresh).toHaveBeenCalledTimes(2);
});

it("also takes an onRefresh that fails before it returns a promise", async () => {
  refresh.mockImplementationOnce(() => {
    throw new Error("broken");
  });
  pull(0, 100);
  await wait(600);
  expect(loading()).toBe(false);
});

it.each<[string, () => void]>([
  ["a finger that moves up", () => pull(0, -100)],
  ["a swipe back", () => pull(150, 30)],
  ["a slanted move", () => pull(80, 100)],
  ["a pull that turns to the side", () => {
    drag(0, 70);
    touch("touchmove", [[280, 370]]);
    touch("touchend", []);
  }],
  ["a pull that goes back up", () => {
    drag(0, 100);
    touch("touchmove", [[180, 320]]);
    touch("touchend", []);
  }],
  ["a touch that the phone takes away", () => {
    drag(0, 100);
    touch("touchcancel", []);
  }],
  ["two fingers", () => {
    touch("touchstart", [[100, 300], [200, 300]]);
    touch("touchmove", [[100, 400], [200, 400]]);
    touch("touchend", []);
  }],
  ["a second finger during the pull", () => {
    drag(0, 100);
    touch("touchstart", [[180, 400], [250, 300]]);
    touch("touchmove", [[180, 450], [250, 350]]);
    touch("touchend", [[180, 450]]);
    touch("touchmove", [[180, 500]]);
    touch("touchend", []);
  }],
  ["a drag in a field", () => pull(0, 100, document.querySelector("input")!)],
  ["a drag in a sheet", () => pull(0, 100, document.querySelector("dialog")!)],
  ["a page that is not at the top", () => {
    area().scrollTop = 5;
    pull(0, 100);
  }],
  ["a page that arrived at the top just now", () => {
    area().dispatchEvent(new Event("scroll"));
    vi.advanceTimersByTime(300);
    pull(0, 100);
  }],
  ["a scroll that already goes on", () => {
    touch("touchstart", [[180, 300]]);
    touch("touchmove", [[180, 400]], undefined, false);
    touch("touchend", []);
  }],
])("does nothing for %s", async (_what, happen) => {
  happen();
  await wait(0);
  expect(refresh).not.toHaveBeenCalled();
  expect(content().style.transform).toBe("");
});

it("keeps the phone from bouncing the page, but lets it scroll", () => {
  touch("touchstart", [[180, 300]]);
  // iPhones ask only once, at the first small move.
  expect(touch("touchmove", [[180, 302]])).toBe(false);
  expect(touch("touchmove", [[180, 340]])).toBe(false);
  touch("touchend", []);
  touch("touchstart", [[180, 300]]);
  expect(touch("touchmove", [[180, 298]])).toBe(true);
  expect(touch("touchmove", [[180, 200]])).toBe(true);
});

it("keeps the lines in place for someone who scrolled on while it loaded", async () => {
  pull(0, 100);
  area().scrollTop = 500;
  await wait(600);
  expect(area().scrollTop).toBe(456);
  expect(content().style.transform).toBe("");
});
