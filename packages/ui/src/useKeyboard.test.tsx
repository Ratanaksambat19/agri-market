// @vitest-environment happy-dom
import { act } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { show, withPage } from "../test/render";
import { useKeyboard, watchKeyboard } from "./useKeyboard";

/** The phone's window, of which the keyboard covers a part. */
const viewport = Object.assign(new EventTarget(), { height: 844, offsetTop: 0, scale: 1 });
const size = { width: 390, height: 844 };

function change(next: Partial<typeof size>, visible: { height?: number; offsetTop?: number; scale?: number } = {}) {
  Object.assign(size, next);
  Object.assign(viewport, { height: size.height, offsetTop: 0, scale: 1 }, visible);
  act(() => {
    window.dispatchEvent(new Event("resize"));
    viewport.dispatchEvent(new Event("resize"));
  });
}

function Form() {
  return <><output>{JSON.stringify(useKeyboard())}</output><input /><textarea /><input type="checkbox" /><button>Save</button></>;
}
const keyboard = (): { open: boolean; height: number } => JSON.parse(document.querySelector("output")!.textContent);
const focus = (selector: string) => act(() => document.querySelector<HTMLElement>(selector)!.focus());
const css = (name: string) => document.documentElement.style.getPropertyValue(name);

withPage();
beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("visualViewport", viewport);
  vi.spyOn(window, "innerWidth", "get").mockImplementation(() => size.width);
  vi.spyOn(window, "innerHeight", "get").mockImplementation(() => size.height);
  change({ width: 390, height: 844 });
  show(<Form />);
  // A rotation in the test before this one.
  act(() => void vi.advanceTimersByTime(2000));
});
afterEach(() => {
  show(null);
  vi.useRealTimers();
  vi.restoreAllMocks();
});

it("is closed at first, and leaves the page alone", () => {
  expect(keyboard()).toEqual({ open: false, height: 0 });
  focus("input");
  expect(keyboard().open).toBe(false);
  expect(document.documentElement.getAttribute("style") || null).toBeNull();
  expect("keyboard" in document.documentElement.dataset).toBe(false);
});

it("lies over the page in Safari, which also moves the page up", () => {
  focus("input");
  change({}, { height: 508 });
  expect(keyboard()).toEqual({ open: true, height: 336 });
  expect([css("--visible-top"), css("--visible-height"), css("--visible-bottom")]).toEqual(["0px", "508px", "336px"]);
  change({}, { height: 508, offsetTop: 336 });
  expect(keyboard()).toEqual({ open: true, height: 336 });
  expect([css("--visible-top"), css("--visible-height"), css("--visible-bottom")]).toEqual(["336px", "508px", "0px"]);
  change({});
  expect(keyboard()).toEqual({ open: false, height: 0 });
  expect(css("--visible-top") + css("--visible-height") + css("--visible-bottom")).toBe("");
});

it("makes the whole window smaller in some browsers, and then covers nothing", () => {
  focus("textarea");
  change({ height: 508 });
  expect(keyboard()).toEqual({ open: true, height: 336 });
  expect([css("--visible-height"), css("--visible-bottom")]).toEqual(["508px", "0px"]);
});

it.each<[string, () => void]>([
  ["the address bar", () => change({ height: 760 })],
  ["the bar above a hardware keyboard", () => change({}, { height: 780 })],
  ["zooming in", () => change({}, { height: 422, scale: 2, offsetTop: 200 })],
  ["a rotated phone", () => change({ width: 844, height: 390 })],
  ["a rotated phone that first reports only its new width", () => {
    change({ width: 844 });
    change({ height: 390 });
    act(() => void vi.advanceTimersByTime(2000));
    change({});
  }],
])("does not take %s for a keyboard", (_what, happen) => {
  focus("input");
  happen();
  expect(keyboard()).toEqual({ open: false, height: 0 });
});

it("does not take a smaller window for a keyboard when no text field has the focus", () => {
  change({ height: 400 });
  expect(keyboard().open).toBe(false);
  change({ height: 844 });
  focus("[type=checkbox]");
  change({ height: 400 });
  expect(keyboard().open).toBe(false);
});

it("follows a keyboard that is open while the phone turns", () => {
  focus("input");
  change({}, { height: 508 });
  change({ width: 844, height: 390 }, { height: 190 });
  expect(keyboard()).toEqual({ open: true, height: 200 });
  expect(css("--visible-height")).toBe("190px");
});

it("stays open from one field to the next, and while a button is pressed", () => {
  const seen: boolean[] = [];
  const stop = watchKeyboard(() => seen.push(document.documentElement.dataset.keyboard === ""));
  focus("input");
  change({}, { height: 508 });
  focus("textarea");
  act(() => void vi.advanceTimersByTime(5000));
  focus("button");
  act(() => void vi.advanceTimersByTime(300));
  expect(keyboard().open).toBe(true);
  change({});
  expect(keyboard().open).toBe(false);
  expect(seen).toEqual([true, false]);
  stop();
});

it("gives up when the window stays small without a field, as when two apps share the screen", () => {
  focus("input");
  change({ height: 400 });
  focus("button");
  act(() => void vi.advanceTimersByTime(1000));
  expect(keyboard().open).toBe(false);
  focus("input");
  expect(keyboard().open).toBe(false);
});

it("leaves nothing behind when the last screen goes away", () => {
  focus("input");
  change({}, { height: 508 });
  show(null);
  expect("keyboard" in document.documentElement.dataset).toBe(false);
  expect(css("--visible-height")).toBe("");
});

it("works in a browser without a visual viewport", () => {
  show(null);
  vi.stubGlobal("visualViewport", null);
  show(<Form />);
  focus("input");
  size.height = 508;
  act(() => void window.dispatchEvent(new Event("resize")));
  expect(keyboard()).toEqual({ open: true, height: 336 });
});
