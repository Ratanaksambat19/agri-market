// @vitest-environment happy-dom
import { act, useEffect } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { show, withPage } from "../test/render";
import { Sheet } from "./Sheet";
import { setBackButton } from "./sheetBack";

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

it("puts the focus on its title, and gives it back to the button", async () => {
  const opener = document.body.appendChild(document.createElement("button"));
  opener.focus();
  sheet(true);
  expect(document.activeElement?.textContent).toBe("Title");
  animations();
  sheet(false);
  await wait(0);
  expect(document.activeElement).toBe(opener);
});

it("stays open when a file field inside is cancelled, or a drag from inside ends outside", () => {
  const onClose = vi.fn();
  show(<Sheet open title="Title" onClose={onClose}><input type="file" /></Sheet>);
  const dialog = document.querySelector("dialog")!;
  document.querySelector("input")!.dispatchEvent(new Event("cancel", { bubbles: true }));
  dialog.querySelector("h2")!.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true }));
  dialog.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  expect(onClose).not.toHaveBeenCalled();
});

it("takes over the back button of an app like Telegram while it is open", () => {
  const onClose = vi.fn();
  const pressed: (() => void)[] = [];
  setBackButton((onBack) => {
    pressed.push(onBack);
    return () => void pressed.pop();
  });
  show(<Sheet open title="Title" onClose={onClose}>text</Sheet>);
  pressed[0]();
  expect(onClose).toHaveBeenCalledOnce();
  show(<Sheet open={false} title="Title" onClose={onClose}>text</Sheet>);
  expect(pressed).toHaveLength(0);
});

it("draws its children only while it is open or closing", async () => {
  const running = vi.fn();
  function Camera() {
    useEffect(() => {
      running(true);
      return () => running(false);
    }, []);
    return "camera";
  }
  const scan = (open: boolean) => show(<Sheet open={open} title="Scan" onClose={() => {}}><Camera /></Sheet>);
  scan(false);
  expect(running).not.toHaveBeenCalled();
  for (let time = 1; time <= 2; time++) {
    scan(true);
    expect(running).toHaveBeenLastCalledWith(true);
    animations({ finished: new Promise((resolve) => setTimeout(resolve, 250)), endTime: 250 });
    scan(false);
    await wait(200);
    expect(document.body.textContent).toBe("Scancamera");
    await wait(60);
    expect(running).toHaveBeenLastCalledWith(false);
    expect(document.body.textContent).toBe("");
  }
});

it("lets fingers through for a moment after it opens, each time", async () => {
  const letsThrough = () => "opening" in document.querySelector("dialog")!.dataset;
  sheet(true);
  await wait(300);
  expect(letsThrough()).toBe(true);
  await wait(100);
  expect(letsThrough()).toBe(false);
  animations({ finished: never, endTime: 250 });
  sheet(false);
  sheet(true);
  expect(letsThrough()).toBe(true);
  // A timer from the last time does not end it early.
  await wait(300);
  expect(letsThrough()).toBe(true);
});

it("does not look for the focus for ever when two sheets opened each other", async () => {
  const two = (open: "a" | "b" | null) =>
    show(["a", "b"].map((name) => <Sheet key={name} open={open === name} title={name} onClose={() => {}}>text</Sheet>));
  const opener = document.body.appendChild(document.createElement("button"));
  opener.focus();
  two("a");
  two("b");
  await wait(0);
  two("a");
  await wait(0);
  opener.remove();
  two(null);
  await wait(0);
  expect(document.querySelector("dialog[open]")).toBeNull();
});
