// @vitest-environment happy-dom
import { expect, it } from "vitest";
import { show, withPage } from "../test/render";
import { ProgressBar } from "./ProgressBar";

withPage();

it.each([
  [0, 41, 0],
  [31, 41, 75],
  [41, 41, 100],
  // Not done yet.
  [299, 300, 99],
  [50, 41, 100],
  [-1, 41, 0],
  [0, 0, 0],
  [5, 0, 0],
  [NaN, 41, 0],
])("%d of %d is %d%%", (value, max, percent) => {
  show(<ProgressBar value={value} max={max} label="Orders collected" />);
  const bar = document.querySelector("[role=progressbar]")!;
  expect(bar.getAttribute("aria-label")).toBe("Orders collected");
  expect(bar.getAttribute("aria-valuenow")).toBe(String(percent));
  expect(parseFloat((bar.firstElementChild as HTMLElement).style.width)).toBeCloseTo(percent, -0.5);
});
