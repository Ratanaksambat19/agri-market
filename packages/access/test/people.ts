import type { Grant } from "../src";

// The test people of Appendix C, with the permissions of the role seed in SRS 4.3.
// A role is only a name for a set of permissions, so the package never sees one.

const DISTRIBUTOR: Grant["permissions"] = {
  "ITEMS.VIEW": "ALL",
  "ITEMS.CREATE": "ALL",
  "ITEMS.EDIT": "ALL",
  "SALES.VIEW": "ALL",
  "SALES.CREATE": "ALL",
  "SALES.EDIT": "ALL",
  "SALES.PUBLISH": "ALL",
  "SALES.SET_CLOSING": "ALL",
  "ORDERS.VIEW": "ALL",
  "ORDERS.EXPORT": "ALL",
  "DELIVERY.VIEW": "ALL",
  "DELIVERY.ARRIVE": "ASSIGNED_POINTS",
  "DELIVERY.HANDOVER": "ASSIGNED_POINTS",
};

const DROPOFF_STAFF: Grant["permissions"] = {
  "DELIVERY.VIEW": "ASSIGNED_POINTS",
  "DELIVERY.ARRIVE": "ASSIGNED_POINTS",
  "DELIVERY.HANDOVER": "ASSIGNED_POINTS",
};

const VIEWER: Grant["permissions"] = {
  "ITEMS.VIEW": "ALL",
  "SALES.VIEW": "ALL",
  "ORDERS.VIEW": "ALL",
  "DELIVERY.VIEW": "ALL",
};

export const STAFF = {
  distributor: { signedIn: true, permissions: DISTRIBUTOR, pointIds: [] },
  "distributor-sen-sok": { signedIn: true, permissions: DISTRIBUTOR, pointIds: ["sen_sok"] },
  "dropoff-sen-sok": { signedIn: true, permissions: DROPOFF_STAFF, pointIds: ["sen_sok"] },
  "dropoff-both": { signedIn: true, permissions: DROPOFF_STAFF, pointIds: ["sen_sok", "phnom_penh"] },
  viewer: { signedIn: true, permissions: VIEWER, pointIds: [] },
} as const satisfies Record<string, Grant>;

/** Buyers have no permissions. Only being signed in counts. */
export const BUYERS = {
  "signed out": { signedIn: false, permissions: {}, pointIds: [] },
  "signed in": { signedIn: true, permissions: {}, pointIds: [] },
} as const satisfies Record<string, Grant>;
