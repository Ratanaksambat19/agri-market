import type { IsoDate, IsoTime } from "@agri/api";

// The mock's own clock. This is the only file here that may read the real time.
const DAY = 24 * 60 * 60_000;
// Cambodia is UTC+7 all year, with no daylight saving.
const CAMBODIA = 7 * 60 * 60_000;

/** The real time, for things that are not sample data, such as how long a session was idle. */
export const realNow = () => Date.now();

export interface Clock {
  now(): number;
}

/** Starts at a time and then runs normally. */
export function startClock(at: number): Clock {
  const offset = at - realNow();
  return { now: () => realNow() + offset };
}

export const isoTime = (ms: number): IsoTime => new Date(ms).toISOString();

/** The date in Cambodia. */
export const isoDate = (ms: number): IsoDate => new Date(ms + CAMBODIA).toISOString().slice(0, 10);

export const addDays = (date: IsoDate, days: number): IsoDate =>
  new Date(Date.parse(date) + days * DAY).toISOString().slice(0, 10);

/** onDate("2026-12-28", "15:00") is that time in Cambodia. */
export const onDate = (date: IsoDate, time: string): number => Date.parse(`${date}T${time}:00+07:00`);
