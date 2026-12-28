import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { atTime, daysBetween, lastTick, now, onTick, setServerTime, toMs } from "./clock";

const phone = Date.UTC(2026, 11, 28, 8);

beforeEach(() => {
  vi.useFakeTimers({ now: phone });
  setServerTime(new Date(phone).toISOString());
});
afterEach(() => vi.useRealTimers());

it("follows the server's clock on a phone with the wrong time", () => {
  expect(now()).toBe(phone);
  setServerTime("2026-12-28T08:05:00Z");
  expect(now()).toBe(phone + 5 * 60_000);
  vi.advanceTimersByTime(1500);
  expect(now()).toBe(phone + 5 * 60_000 + 1500);
});

it("ignores a server time it cannot read", () => {
  setServerTime("2026-12-28T08:05:00Z");
  setServerTime("soon");
  expect(now()).toBe(phone + 5 * 60_000);
});

it("reads the API's dates as Phnom Penh days", () => {
  expect(toMs("2026-12-28")).toBe(Date.UTC(2026, 11, 27, 17));
  expect(atTime("2026-12-28", 1, 15)).toBe(Date.UTC(2026, 11, 29, 8));
  // 18:30 UTC is already the next day in Phnom Penh.
  expect(daysBetween("2026-12-27T18:30:00Z", "2026-12-28")).toBe(0);
  expect(daysBetween("2026-12-28", "2026-12-29")).toBe(1);
});

it("runs one timer, and only while somebody listens", () => {
  const first = vi.fn();
  const second = vi.fn();
  expect(vi.getTimerCount()).toBe(0);
  const stopFirst = onTick(first);
  const stopSecond = onTick(second);
  expect(vi.getTimerCount()).toBe(1);
  vi.advanceTimersByTime(2000);
  expect(first).toHaveBeenCalledTimes(2);
  stopFirst();
  vi.advanceTimersByTime(1000);
  expect(first).toHaveBeenCalledTimes(2);
  expect(second).toHaveBeenCalledTimes(3);
  stopSecond();
  expect(vi.getTimerCount()).toBe(0);
  // Starts again for the next screen.
  onTick(first)();
  expect(vi.getTimerCount()).toBe(0);
});

it("keeps the same time between ticks, but never an old one", () => {
  const stop = onTick(() => {});
  const time = lastTick();
  vi.advanceTimersByTime(400);
  expect(lastTick()).toBe(time);
  vi.advanceTimersByTime(600);
  expect(lastTick()).toBe(time + 1000);
  stop();
  vi.advanceTimersByTime(60_000);
  expect(lastTick()).toBe(time + 61_000);
});

it("tells listeners at once when the server's time arrives", () => {
  const listener = vi.fn();
  const stop = onTick(listener);
  setServerTime("2026-12-28T09:00:00Z");
  expect(listener).toHaveBeenCalledOnce();
  expect(lastTick()).toBe(Date.UTC(2026, 11, 28, 9));
  stop();
});
