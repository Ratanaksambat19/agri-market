import type { ActionRule } from "@agri/access";

/** Section 4.4 of the task list. Buyers have no permission list: the server only returns their own data. */
export const BUYER_ACTIONS = {
  "session.start": { id: "B01", needs: "public" },
  "profile.edit": { id: "B02", needs: "signed-in" },
  "sales.view": { id: "B03, B04", needs: "signed-in" },
  "points.view": { id: "B05", needs: "signed-in" },
  "basket.edit": { id: "on the phone only", needs: "signed-in", when: ["open"] },
  "order.place": { id: "B06", needs: "signed-in" },
  "order.view": { id: "B07, B08", needs: "signed-in" },
  "order.pickupCode": { id: "B09", needs: "signed-in", when: ["partly_ready", "ready_for_pickup"] },
} as const satisfies Record<string, ActionRule>;
