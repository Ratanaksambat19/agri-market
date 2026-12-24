import { useEffect, useState } from "react";
import { safeStorage } from "./storage";

// The demo clock. Every date and countdown uses now(), never Date.now().
const KEY = "agri-demo-clock";
const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
// Cambodia is UTC+7 all year, with no daylight saving.
const PHNOM_PENH_OFFSET = 7 * 60 * MINUTE;
const STALE_AFTER = 3 * 60 * MINUTE;

interface ClockState {
  offset: number;
  resetAt: number;
}

/** Time on a Phnom Penh day: atTime(now, 1, 15) is 15:00 tomorrow. */
export function atTime(ms: number, dayOffset: number, hours = 0, minutes = 0): number {
  const dayStart = Math.floor((ms + PHNOM_PENH_OFFSET) / DAY) * DAY - PHNOM_PENH_OFFSET;
  return dayStart + dayOffset * DAY + (hours * 60 + minutes) * MINUTE;
}

/** Whole days from a to b, in Phnom Penh. */
export function daysBetween(a: number, b: number): number {
  return Math.round((atTime(b, 0) - atTime(a, 0)) / DAY);
}

function read(): ClockState | null {
  try {
    const value = JSON.parse(safeStorage.getItem(KEY) ?? "null") as ClockState | null;
    return typeof value?.offset === "number" && typeof value.resetAt === "number" ? value : null;
  } catch {
    return null;
  }
}

export function now(): number {
  return Date.now() + (read()?.offset ?? 0);
}

/** Sets the clock to 11:40 today. */
export function resetClock(): void {
  const real = Date.now();
  const state: ClockState = { offset: atTime(real, 0, 11, 40) - real, resetAt: real };
  safeStorage.setItem(KEY, JSON.stringify(state));
}

export function isClockStale(): boolean {
  const state = read();
  return !state || Math.abs(Date.now() - state.resetAt) > STALE_AFTER;
}

/** The time, rounded down to `step`. The screen is only drawn again when that changes. */
export function useNow(step = 1): number {
  const read = () => Math.floor(now() / step) * step;
  const [time, setTime] = useState(read);
  useEffect(() => {
    const timer = setInterval(() => setTime(Math.floor(now() / step) * step), 1000);
    return () => clearInterval(timer);
  }, [step]);
  return time;
}
