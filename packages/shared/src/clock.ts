// The server's clock. Every date and countdown uses now(), never Date.now(),
// so closing times are right on a phone with the wrong time.
const SECOND = 1000;
const MINUTE = 60 * SECOND;
const DAY = 24 * 60 * MINUTE;
// Cambodia is UTC+7 all year, with no daylight saving.
const PHNOM_PENH_OFFSET = 7 * 60 * MINUTE;

/** Epoch milliseconds, or the API's text: "2026-12-28T08:00:00Z", or the Cambodia date "2026-12-28". */
export type Time = number | string;

/** Epoch milliseconds. A date without a time is the start of that day in Phnom Penh. */
export function toMs(time: Time): number {
  if (typeof time === "number") return time;
  return Date.parse(/^\d{4}-\d\d-\d\d$/.test(time) ? `${time}T00:00:00+07:00` : time);
}

/** Time on a Phnom Penh day: atTime(now, 1, 15) is 15:00 tomorrow. */
export function atTime(time: Time, dayOffset: number, hours = 0, minutes = 0): number {
  const dayStart = Math.floor((toMs(time) + PHNOM_PENH_OFFSET) / DAY) * DAY - PHNOM_PENH_OFFSET;
  return dayStart + dayOffset * DAY + (hours * 60 + minutes) * MINUTE;
}

/** Whole days from a to b, in Phnom Penh. */
export function daysBetween(a: Time, b: Time): number {
  return Math.round((atTime(b, 0) - atTime(a, 0)) / DAY);
}

/** Server time minus phone time. */
let offset = 0;

export const now = () => Date.now() + offset;

/** The API client calls this with the time from every answer: X-Server-Time, or the Date header. */
export function setServerTime(iso: string): void {
  const server = Date.parse(iso);
  if (Number.isNaN(server)) return; // A broken header must not break every date.
  offset = server - Date.now();
  tick();
}

// One timer for all of useNow(). It only runs while a screen listens.
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | undefined;
let ticked = 0;

function tick(): void {
  ticked = now();
  listeners.forEach((listener) => listener());
}

/** Calls the listener every second, and when the server's time arrives. Returns a function that stops it. */
export function onTick(listener: () => void): () => void {
  listeners.add(listener);
  timer ??= setInterval(tick, SECOND);
  return () => {
    listeners.delete(listener);
    if (listeners.size > 0) return;
    clearInterval(timer);
    timer = undefined;
  };
}

/** The time of the last tick. React needs a value that stays the same between ticks. */
export function lastTick(): number {
  // No timer ran before the first screen listened, or while the phone was asleep.
  if (Math.abs(now() - ticked) > SECOND) ticked = now();
  return ticked;
}
