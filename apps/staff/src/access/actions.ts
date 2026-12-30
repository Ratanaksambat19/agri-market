import type { SaleStatus } from "@agri/api";
import type { ActionRule } from "@agri/access";

/** A closed sale shows the step of its deliveries (SRS 7.1). Every step counts as closed. */
const CLOSED = ["closed", "packing", "on_the_way", "arrived", "ready_for_pickup"] as const satisfies SaleStatus[];

/** What staff can do (SRS 5.1). Screens use these names, never a permission or a role. */
export const STAFF_ACTIONS = {
  "session.start": { id: "sign in", needs: "public" },
  "items.view": { id: "A01", needs: "ITEMS.VIEW" },
  "items.create": { id: "A02", needs: "ITEMS.CREATE" },
  "items.edit": { id: "A03", needs: "ITEMS.EDIT" },
  "items.uploadPhoto": { id: "A04", needs: ["ITEMS.CREATE", "ITEMS.EDIT"] },
  "sales.view": { id: "A05, A06", needs: "SALES.VIEW" },
  "sales.create": { id: "A07", needs: "SALES.CREATE" },
  "sales.edit": { id: "A08", needs: "SALES.EDIT", when: ["draft"] },
  "sales.delete": { id: "A09", needs: "SALES.EDIT", when: ["draft"] },
  "sales.publish": { id: "A10", needs: "SALES.PUBLISH", when: ["draft"] },
  "sales.setClosing": { id: "A11", needs: "SALES.SET_CLOSING", when: ["open"] },
  "orders.view": { id: "A12, A13", needs: "ORDERS.VIEW", when: ["open", ...CLOSED, "completed"] },
  "orders.sort": { id: "A14", needs: "ORDERS.VIEW", when: [...CLOSED, "completed"] },
  "orders.export": { id: "A15", needs: "ORDERS.EXPORT", when: ["open", ...CLOSED, "completed"] },
  "delivery.view": { id: "A16, A17", needs: "DELIVERY.VIEW", point: true },
  "delivery.arrive": { id: "A18", needs: "DELIVERY.ARRIVE", point: true, when: ["waiting_goods"] },
  "pickup.list": { id: "A19", needs: "DELIVERY.HANDOVER", point: true, when: ["ready_for_pickup"] },
  "pickup.scan": { id: "A20", needs: "DELIVERY.HANDOVER", point: true },
  "pickup.handover": { id: "A21, A22", needs: "DELIVERY.HANDOVER", point: true, when: ["ready_for_pickup"] },
  "pickup.finish": { id: "A23, A24", needs: "DELIVERY.HANDOVER", point: true, when: ["ready_for_pickup"] },
} as const satisfies Record<string, ActionRule>;
