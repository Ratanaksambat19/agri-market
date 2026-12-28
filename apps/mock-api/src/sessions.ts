import type { ErrorCode } from "@agri/api";
import { realNow } from "./clock";
import { createState, type Scenario } from "./fixtures";
import type { State } from "./state";

/** One API request fails this way. With a path or a method, it is the next request that has them. */
export interface PlannedFailure {
  status: number;
  code?: ErrorCode;
  details?: unknown;
  /** The whole address without the "?" part, such as "/api/v1/staff/items". */
  path?: string;
  method?: string;
}

/** Data for one mock-session cookie. Everyone without the cookie shares one session. */
export interface Session {
  scenario: Scenario;
  state: State;
  fail: PlannedFailure | null;
  delay: number;
  usedAt: number;
}

/** A session nobody used for this long starts again, so its sales are never from days ago. */
const IDLE = 3 * 60 * 60_000;

const sessions = new Map<string, Session>();

export function getSession(id: string): Session {
  const now = realNow();
  for (const [key, { usedAt }] of sessions) {
    if (now - usedAt > IDLE) sessions.delete(key);
  }
  const session = sessions.get(id) ?? resetSession(id, "day1");
  session.usedAt = now;
  return session;
}

export function resetSession(id: string, scenario: Scenario): Session {
  const session: Session = { scenario, state: createState(scenario), fail: null, delay: 0, usedAt: realNow() };
  sessions.set(id, session);
  return session;
}
