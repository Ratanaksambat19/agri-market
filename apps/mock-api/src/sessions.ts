import type { ErrorCode } from "@agri/api";
import { realNow } from "./clock";
import { createState, type Scenario } from "./fixtures";
import type { State } from "./state";

/** Data for one mock-session cookie. Everyone without the cookie shares one session. */
export interface Session {
  scenario: Scenario;
  state: State;
  /** The next API request fails this way, once. */
  fail: { status: number; code?: ErrorCode; details?: unknown } | null;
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
