import type { Permission } from "@agri/api";
import { createMiddleware } from "hono/factory";
import { Failure } from "./errors";
import type { Env } from "./request";
import { findPoint, type State, type StoredBuyer, type StoredStaff } from "./state";

// Who may do what (SRS 4). Never look at the role's name here. Only its permissions count.

const NOT_SIGNED_IN = "NOT_SIGNED_IN";

const token = (header: string | undefined) => /^Bearer (\S+)$/i.exec(header ?? "")?.[1] ?? "";

/** Check 1, for every staff endpoint. A buyer's token does not work here. */
export const signedInStaff = createMiddleware<Env>(async (c, next) => {
  const { staff } = c.var.state;
  const id = token(c.req.header("Authorization"));
  if (!Object.hasOwn(staff, id)) throw new Failure(NOT_SIGNED_IN);
  if (!staff[id].active) throw new Failure("ACCOUNT_NOT_SET_UP");
  c.set("staff", staff[id]);
  await next();
});

const MINUTE = 60_000;
/** For each buyer, over all buyer endpoints together (SRS 9.1). */
const REQUESTS_A_MINUTE = 60;

/** The times of each buyer's requests in the last minute. A reset makes new buyers, so it starts again too. */
const requests = new WeakMap<StoredBuyer, number[]>();

function limitRequests(state: State, buyer: StoredBuyer): void {
  const now = state.clock.now();
  const recent = (requests.get(buyer) ?? []).filter((at) => at > now - MINUTE);
  if (recent.length >= REQUESTS_A_MINUTE) throw new Failure("TOO_MANY_REQUESTS");
  requests.set(buyer, [...recent, now]);
}

/** For every buyer endpoint except starting a session. A staff token does not work here. */
export const signedInBuyer = createMiddleware<Env>(async (c, next) => {
  const id = token(c.req.header("Authorization"));
  const buyer = c.var.state.buyers.find((one) => one.id === id);
  if (!buyer) throw new Failure(NOT_SIGNED_IN);
  limitRequests(c.var.state, buyer);
  c.set("buyer", buyer);
  await next();
});

const scopeOf = (state: State, staff: StoredStaff, permission: Permission) =>
  state.roles[staff.role].permissions[permission];

/** The same rule as access.service.ts in the SRS. */
export function can(state: State, staff: StoredStaff, permission: Permission, pointId?: string): boolean {
  const scope = scopeOf(state, staff, permission);
  if (!scope) return false;
  if (scope === "ALL") return true;
  return pointId !== undefined && staff.pointIds.includes(pointId);
}

/**
 * Checks 2 and 3. Put it on every staff endpoint except /staff/me. With more than one permission, any of them is enough.
 * `point: true` also checks the :pointId in the address.
 */
export function requires(needs: Permission | Permission[], { point = false }: { point?: boolean } = {}) {
  const permissions = [needs].flat();
  return createMiddleware<Env>(async (c, next) => {
    const { state, staff } = c.var;
    const held = permissions.filter((permission) => scopeOf(state, staff, permission));
    if (held.length === 0) throw new Failure("FORBIDDEN");
    if (point) {
      const pointId = c.req.param("pointId") ?? "";
      if (!held.some((permission) => can(state, staff, permission, pointId))) throw new Failure("WRONG_POINT");
      findPoint(state, pointId);
    }
    await next();
  });
}
