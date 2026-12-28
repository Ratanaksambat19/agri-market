import { Hono } from "hono";
import { getCookie } from "hono/cookie";
import { isoTime } from "../clock";
import { Failure, isErrorCode } from "../errors";
import { SCENARIOS, type Scenario } from "../fixtures";
import { readBody } from "../request";
import { getSession, resetSession, type PlannedFailure } from "../sessions";

// Test controls. They are never in a production build of an app, see "Test controls" in the README.
// MOCK-6 adds the demo pages and the controls for the demo panel.

export const COOKIE = "mock-session";
const MAX_DELAY = 60_000;
/** The requests that /__mock/next can fail. A path without its start, or with a "?", would never match one. */
const API_PATH = /^\/api\/v1\/(staff|buyer)\/[^?#]+$/;
const METHODS: unknown[] = ["GET", "POST", "PATCH", "DELETE"];

const isApiPath = (value: unknown): value is string => typeof value === "string" && API_PATH.test(value);
const isMethod = (value: unknown): value is string => METHODS.includes(value);
const isScenario = (value: string): value is Scenario => Object.hasOwn(SCENARIOS, value);

export const control = new Hono()
  /** Says what is loaded. The browser tests also use it to see that the server has started. */
  .get("/", (c) => {
    const { scenario, state } = getSession(getCookie(c, COOKIE) ?? "");
    return c.json({ scenario, time: isoTime(state.clock.now()) });
  })
  .post("/reset", async (c) => {
    const { scenario } = await readBody<{ scenario: string }>(c, ["scenario"]);
    if (!isScenario(scenario)) throw new Failure("INVALID_INPUT", { fields: ["scenario"], scenarios: Object.keys(SCENARIOS) });
    const { state } = resetSession(getCookie(c, COOKIE) ?? "", scenario);
    return c.json({ scenario, time: isoTime(state.clock.now()) });
  })
  .post("/next", async (c) => {
    const { status, code, details, path, method } = await readBody<Record<keyof PlannedFailure, unknown> & { status: number }>(c, ["status"]);
    if (!Number.isInteger(status) || status < 400 || status > 599) throw new Failure("INVALID_INPUT", { fields: ["status"] });
    // Without a code it looks like a broken proxy, which the client calls UNKNOWN.
    if (code !== undefined && !isErrorCode(code)) throw new Failure("INVALID_INPUT", { fields: ["code"] });
    if (path !== undefined && !isApiPath(path)) throw new Failure("INVALID_INPUT", { fields: ["path"] });
    if (method !== undefined && !isMethod(method)) throw new Failure("INVALID_INPUT", { fields: ["method"] });
    getSession(getCookie(c, COOKIE) ?? "").fail = { status, code, details, path, method };
    return c.body(null, 204);
  })
  .post("/delay", async (c) => {
    const { ms } = await readBody<{ ms: number }>(c, ["ms"]);
    if (!(ms >= 0 && ms <= MAX_DELAY)) throw new Failure("INVALID_INPUT", { fields: ["ms"] });
    getSession(getCookie(c, COOKIE) ?? "").delay = ms;
    return c.body(null, 204);
  });
