import type { ErrorBody, SignInInput, StaffMe, StaffSession } from "@agri/api";
import { Hono, type Context } from "hono";
import { getCookie } from "hono/cookie";
import { createMiddleware } from "hono/factory";
import { setTimeout as wait } from "node:timers/promises";
import { signedInBuyer, signedInStaff } from "./auth";
import { isoTime } from "./clock";
import { Failure } from "./errors";
import { photoFiles } from "./photos";
import { readBody, type Env } from "./request";
import { buyer, buyerSession } from "./routes/buyer";
import { buyerOrders } from "./routes/buyer-orders";
import { control, COOKIE } from "./routes/control";
import { deliveries } from "./routes/deliveries";
import { exportFiles, exports } from "./routes/exports";
import { items } from "./routes/items";
import { pickup } from "./routes/pickup";
import { closeDueSales, sales } from "./routes/sales";
import { getSession } from "./sessions";
import { pointRef } from "./views/sales";

// Puts the server together. The answers are in routes/, one file for each area.

const session = (c: Context) => getSession(getCookie(c, COOKIE) ?? "");
const requestId = () => `req_${crypto.randomUUID().slice(0, 8)}`;

function failureAnswer({ code, message, details, status }: Failure): Response {
  const body: ErrorBody = { code, message, details, requestId: requestId() };
  return Response.json(body, { status });
}

/** Every answer has the mock's time, also an error. After a reset it is the new time. */
const serverTime = createMiddleware(async (c, next) => {
  await next();
  c.header("X-Server-Time", isoTime(session(c).state.clock.now()));
});

const withState = createMiddleware<Env>(async (c, next) => {
  const { state } = session(c);
  const locale = /^\s*en\b/i.test(c.req.header("Accept-Language") ?? "") ? "en" : "km";
  c.set("state", state);
  c.set("text", (value) => value[locale]);
  closeDueSales(state);
  await next();
});

/** What /__mock/next and /__mock/delay asked for. Photos and files are left out, so an <img> never uses up a failure. */
const testControls = createMiddleware(async (c, next) => {
  const current = session(c);
  const { fail, delay } = current;
  const fits = fail && (fail.path ?? c.req.path) === c.req.path && (fail.method ?? c.req.method) === c.req.method;
  if (fits) {
    current.fail = null;
    const { status, code, details } = fail;
    c.res = Response.json({ code, details, message: "Asked for with /__mock/next", requestId: requestId() }, { status });
  } else {
    await next();
  }
  if (delay > 0) await wait(delay);
});

const TWELVE_HOURS = 12 * 60 * 60_000;
/** For every test person. It opens nothing but this mock. */
export const MOCK_PASSWORD = "mock";

const staff = new Hono<Env>()
  // Before the check, because this one signs the person in. The link of a file needs no token either.
  .post("/session", testControls, async (c) => {
    const { state } = c.var;
    const { username, password } = await readBody<SignInInput>(c, ["username", "password"]);
    const person = Object.entries(state.staff).find(([, one]) => one.username === username.trim().toLowerCase());
    if (!person || password !== MOCK_PASSWORD) throw new Failure("NOT_SIGNED_IN");
    const session: StaffSession = { token: person[0], expiresAt: isoTime(state.clock.now() + TWELVE_HOURS) };
    return c.json(session);
  })
  .route("/", exportFiles)
  .use(testControls, signedInStaff)
  .get("/me", (c) => {
    const { state, staff, text } = c.var;
    const role = state.roles[staff.role];
    const me: StaffMe = {
      name: staff.name,
      username: staff.username,
      role: { key: staff.role, name: text(role.name) },
      points: staff.pointIds.map((id) => pointRef(c.var, id)),
      permissions: role.permissions,
    };
    return c.json(me);
  })
  .route("/", items)
  .route("/", sales)
  .route("/", exports)
  .route("/", deliveries)
  .route("/", pickup);

const buyers = new Hono<Env>()
  .use(testControls)
  // Before the check, because this one signs the buyer in.
  .route("/", buyerSession)
  .use(signedInBuyer)
  .route("/", buyer)
  .route("/", buyerOrders);

export const app = new Hono<Env>()
  .use(serverTime)
  .route("/__mock", control)
  .use("/api/v1/*", withState)
  .route("/api/v1/staff", staff)
  .route("/api/v1/buyer", buyers)
  .route("/api/v1/mock-files", photoFiles)
  // Returned, not thrown. For an unknown path, an error thrown here would skip serverTime.
  .notFound(() => failureAnswer(new Failure("NOT_FOUND")))
  .onError((error, c) => {
    if (error instanceof Failure) return failureAnswer(error);
    // A mistake in the mock itself. It has no code, so the client calls it UNKNOWN.
    console.error(`${c.req.method} ${c.req.path}`, error);
    return Response.json({ message: String(error), requestId: requestId() }, { status: 500 });
  });
