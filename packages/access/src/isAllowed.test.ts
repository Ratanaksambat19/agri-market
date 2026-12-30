import type { DeliveryStatus, OrderStatus, SaleStatus } from "@agri/api";
import { describe, expect, it } from "vitest";
import { BUYER_ACTIONS } from "../test/buyerActions";
import { BUYERS, STAFF } from "../test/people";
import { STAFF_ACTIONS } from "../test/staffActions";
import { isAllowed, type ActionRule, type Grant } from "./isAllowed";

// The expected answers are written by hand from sections 4.3 and 4.4 of the task list, and never worked out here.

const yes = { "no point": true, sen_sok: true, phnom_penh: true, new_point: true };
const no = { "no point": false, sen_sok: false, phnom_penh: false, new_point: false };
/** Only at Sen Sok. Without a point the question is "could they ever?", so that is a yes. */
const senSok = { "no point": true, sen_sok: true, phnom_penh: false, new_point: false };
/** At the two points of today, but not at one that is added later. */
const both = { "no point": true, sen_sok: true, phnom_penh: true, new_point: false };
type Answer = typeof yes;
const POINTS = Object.keys(yes) as (keyof Answer)[];

/** A closed sale has the step of its deliveries as its status. */
const CLOSED: SaleStatus[] = ["closed", "packing", "on_the_way", "arrived", "ready_for_pickup"];
const SALE: SaleStatus[] = ["draft", "open", ...CLOSED, "completed"];
const DELIVERY: DeliveryStatus[] = ["waiting_goods", "packing", "on_the_way", "arrived", "ready_for_pickup", "finished", "skipped"];
const ORDER: OrderStatus[] = ["ordered", "partly_ready", "ready_for_pickup", "paid", "past"];
const STATUSES = [...new Set([...SALE, ...DELIVERY, ...ORDER])];
const any: string[] = STATUSES;

type StaffRow = [action: keyof typeof STAFF_ACTIONS, status: string[], ...Answer[]];
const STAFF_TABLE: StaffRow[] = [
  // action              allowed status                       distributor  +sen sok  dropoff  both  viewer
  ["session.start",      any,                                  yes,         yes,      yes,     yes,  yes],
  ["items.view",         any,                                  yes,         yes,      no,      no,   yes],
  ["items.create",       any,                                  yes,         yes,      no,      no,   no],
  ["items.edit",         any,                                  yes,         yes,      no,      no,   no],
  ["items.uploadPhoto",  any,                                  yes,         yes,      no,      no,   no],
  ["sales.view",         any,                                  yes,         yes,      no,      no,   yes],
  ["sales.create",       any,                                  yes,         yes,      no,      no,   no],
  ["sales.edit",         ["draft"],                            yes,         yes,      no,      no,   no],
  ["sales.delete",       ["draft"],                            yes,         yes,      no,      no,   no],
  ["sales.publish",      ["draft"],                            yes,         yes,      no,      no,   no],
  ["sales.setClosing",   ["open"],                             yes,         yes,      no,      no,   no],
  ["orders.view",        ["open", ...CLOSED, "completed"],     yes,         yes,      no,      no,   yes],
  ["orders.sort",        [...CLOSED, "completed"],             yes,         yes,      no,      no,   yes],
  ["orders.export",      ["open", ...CLOSED, "completed"],     yes,         yes,      no,      no,   no],
  ["delivery.view",      any,                                  yes,         yes,      senSok,  both, yes],
  ["delivery.arrive",    ["waiting_goods"],                    no,          senSok,   senSok,  both, no],
  ["pickup.list",        ["ready_for_pickup"],                 no,          senSok,   senSok,  both, no],
  ["pickup.scan",        any,                                  no,          senSok,   senSok,  both, no],
  ["pickup.handover",    ["ready_for_pickup"],                 no,          senSok,   senSok,  both, no],
  ["pickup.finish",      ["ready_for_pickup"],                 no,          senSok,   senSok,  both, no],
];

type BuyerRow = [action: keyof typeof BUYER_ACTIONS, status: string[], ...Answer[]];
const BUYER_TABLE: BuyerRow[] = [
  // action              allowed status                       signed out  signed in
  ["session.start",      any,                                  yes,        yes],
  ["profile.edit",       any,                                  no,         yes],
  ["sales.view",         any,                                  no,         yes],
  ["points.view",        any,                                  no,         yes],
  ["basket.edit",        ["open"],                             no,         yes],
  ["order.place",        any,                                  no,         yes],
  ["order.view",         any,                                  no,         yes],
  ["order.pickupCode",   ["partly_ready", "ready_for_pickup"], no,         yes],
];

/** Asks for every point, without a status and then with each one. */
function check(people: Record<string, Grant>, rule: ActionRule, allowedStatus: string[], expected: Answer[]) {
  const grants = Object.entries(people);
  expect(expected).toHaveLength(grants.length);
  grants.forEach(([person, grant], column) => {
    for (const point of POINTS) {
      const pointId = point === "no point" ? undefined : point;
      const answer = expected[column][point];
      expect(isAllowed(grant, rule, { pointId }), `${person}, ${point}`).toBe(answer);
      for (const status of STATUSES) {
        const inStatus = allowedStatus.includes(status) ? answer : false;
        expect(isAllowed(grant, rule, { pointId, status }), `${person}, ${point}, ${status}`).toBe(inStatus);
      }
    }
    expect(isAllowed(grant, rule), `${person}, ever`).toBe(expected[column]["no point"]);
  });
}

describe("staff actions", () => {
  it("are all in the table", () => {
    expect(STAFF_TABLE).toHaveLength(20);
    expect(STAFF_TABLE.map(([action]) => action)).toEqual(Object.keys(STAFF_ACTIONS));
  });

  it.each(STAFF_TABLE)("%s", (action, status, ...expected) => check(STAFF, STAFF_ACTIONS[action], status, expected));

  it.each(STAFF_TABLE.filter(([action]) => action !== "session.start"))("%s is refused when signed out", (action) => {
    const signedOut = { ...STAFF["dropoff-both"], permissions: STAFF["distributor-sen-sok"].permissions, signedIn: false };
    expect(isAllowed(signedOut, STAFF_ACTIONS[action])).toBe(false);
  });
});

describe("buyer actions", () => {
  it("are all in the table", () => {
    expect(BUYER_TABLE).toHaveLength(8);
    expect(BUYER_TABLE.map(([action]) => action)).toEqual(Object.keys(BUYER_ACTIONS));
  });

  it.each(BUYER_TABLE)("%s", (action, status, ...expected) => check(BUYERS, BUYER_ACTIONS[action], status, expected));
});

describe("permissions", () => {
  const signedIn = { signedIn: true, pointIds: [] };

  it("this app does not know allow nothing, and do not disturb the others", () => {
    // The backend may add permissions before the app is updated.
    const permissions = { "REPORTS.VIEW": "ALL", "ITEMS.VIEW": "ALL" } as Grant["permissions"];
    const allowed = Object.entries(STAFF_ACTIONS).filter(([, rule]) => isAllowed({ ...signedIn, permissions }, rule));
    expect(allowed.map(([action]) => action)).toEqual(["session.start", "items.view"]);
  });

  it("for the full delivery steps are in no action", () => {
    const permissions = {
      "DELIVERY.RECEIVE": "ALL",
      "DELIVERY.PACK": "ALL",
      "DELIVERY.DISPATCH": "ALL",
      "DELIVERY.READY": "ALL",
    } as const;
    const rules = Object.entries(STAFF_ACTIONS).filter(([action]) => action !== "session.start");
    for (const [, rule] of rules) expect(isAllowed({ ...signedIn, permissions }, rule)).toBe(false);
  });

  it("are not needed to sign in", () => {
    expect(isAllowed({ signedIn: false, permissions: {}, pointIds: [] }, STAFF_ACTIONS["session.start"])).toBe(true);
  });

  it.each(["ITEMS.CREATE", "ITEMS.EDIT"] as const)("%s alone is enough to upload a photo", (permission) => {
    const grant = { ...signedIn, permissions: { [permission]: "ALL" } };
    expect(isAllowed(grant, STAFF_ACTIONS["items.uploadPhoto"])).toBe(true);
  });
});
