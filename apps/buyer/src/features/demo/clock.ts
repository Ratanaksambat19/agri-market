import { atTime, now, safeStorage, setServerTime } from "@agri/shared";

// The demo clock. There is no server, so the demo plays its part and says what time it is.
const KEY = "agri-demo-clock";
const STALE_AFTER = 3 * 60 * 60_000;

interface ClockState {
  offset: number;
  resetAt: number;
}

let offset = 0;
/** The phone's own time, without the part the demo added. */
const phoneTime = () => now() - offset;

function moveClock(next: number): void {
  const time = phoneTime();
  offset = next;
  setServerTime(new Date(time + next).toISOString());
}

function read(): ClockState | null {
  try {
    const value = JSON.parse(safeStorage.getItem(KEY) ?? "null") as ClockState | null;
    return typeof value?.offset === "number" && typeof value.resetAt === "number" ? value : null;
  } catch {
    return null;
  }
}

/** Goes on with the time of the last reset, also when it happens in another tab. */
export function startClock(): void {
  moveClock(read()?.offset ?? 0);
  window.addEventListener("storage", (event) => {
    if (event.key === KEY) moveClock(read()?.offset ?? 0);
  });
}

/** Sets the clock to 11:40 today. */
export function resetClock(): void {
  const real = phoneTime();
  const state: ClockState = { offset: atTime(real, 0, 11, 40) - real, resetAt: real };
  safeStorage.setItem(KEY, JSON.stringify(state));
  moveClock(state.offset);
}

export function isClockStale(): boolean {
  const state = read();
  return !state || Math.abs(phoneTime() - state.resetAt) > STALE_AFTER;
}
