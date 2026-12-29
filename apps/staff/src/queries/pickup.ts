import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, newKey, type DeliverySummary, type Handover, type HandoverResult, type PaymentMethod } from "@agri/api";
import { useAccess, useActionMutation } from "@/access";
import { useApi } from "@/api";
import { useSession } from "@/auth";
import { keys, LIVE } from "./keys";

/** GET /staff/deliveries/:saleNumber/:pointId/orders */
export function usePickupList(delivery: DeliverySummary) {
  const api = useApi();
  const { can } = useAccess();
  const { saleNumber, point, status } = delivery;
  return useQuery({
    queryKey: keys.pickupList(saleNumber, point.id),
    queryFn: ({ signal }) => api.getPickupList(saleNumber, point.id, { signal }),
    enabled: can("pickup.list", { pointId: point.id, status }),
    refetchInterval: LIVE,
  });
}

/** POST /staff/points/:pointId/scan, with the text of the buyer's code */
export function useScan(pointId: string) {
  const api = useApi();
  return useActionMutation("pickup.scan", { pointId }, {
    mutationFn: (token: string) => api.scan(pointId, { token }),
  });
}

/**
 * GET /staff/points/:pointId/orders/:orderNumber/handover. When someone else takes the payment while the screen is open,
 * `data` stays and `error` says ALREADY_PAID.
 */
export function useHandover(pointId: string, orderNumber: string) {
  const api = useApi();
  const { can } = useAccess();
  return useQuery({
    queryKey: keys.handover(pointId, orderNumber),
    queryFn: ({ signal }) => api.getHandover(pointId, orderNumber, { signal }),
    enabled: can("pickup.scan", { pointId }),
    // Forgotten when the screen closes. Opening a paid order again must not show the old amount, not even for a moment.
    gcTime: 0,
  });
}

/** A payment that was sent, but the server has not said yes or no. */
interface Payment {
  key: string;
  /** The amount and the parts. */
  what: string;
  /** While a request is on its way. */
  answer: Promise<HandoverResult> | null;
}

/** Not in React, so closing the screen and opening it again keeps the key. By visit, point and order. */
const unconfirmed = new Map<string, Payment>();

/**
 * Sends a payment so that it can never count twice.
 * - A second tap waits for the answer to the first one, and sends nothing.
 * - After a lost connection, the next try has the same key. If the first one did arrive, the server gives its answer again.
 * - If the amount or the parts are different by then, nothing is sent. The person first has to see the new amount,
 *   because the old key would confirm the old amount, and a new key could take money nobody asked for.
 */
async function payOnce(id: string, what: string, send: (key: string) => Promise<HandoverResult>): Promise<HandoverResult> {
  const earlier = unconfirmed.get(id);
  if (earlier && earlier.what !== what) {
    unconfirmed.delete(id);
    throw new ApiError(409, "AMOUNT_CHANGED");
  }
  const payment = earlier ?? { key: newKey(), what, answer: null };
  unconfirmed.set(id, payment);
  // The next payment gets a new key. Unless there is a newer one here already, which must keep its own.
  const forget = () => void (unconfirmed.get(id) === payment && unconfirmed.delete(id));
  payment.answer ??= send(payment.key).then(
    (result) => {
      forget();
      return result;
    },
    (error: unknown) => {
      payment.answer = null;
      if (isRefusal(error)) forget();
      throw error;
    },
  );
  return payment.answer;
}

/** The server looked at the payment and said no. A 401, 403 or 429 comes before that, so an earlier try may still count. */
const isRefusal = (error: unknown) => error instanceof ApiError && [400, 404, 409].includes(error.status);

/**
 * POST /staff/points/:pointId/orders/:orderNumber/handover, for the ready parts and the amount on screen.
 *
 * - NETWORK or UNKNOWN: it may have worked. "Try again" is safe, also with another method.
 *   The answer then has the method that was saved, so show `method` and `amount` from the answer.
 * - AMOUNT_CHANGED: `handover` is already the new one. Clear the chosen method.
 */
export function useTakePayment(pointId: string, handover: Handover) {
  const api = useApi();
  const client = useQueryClient();
  const visit = useSession((state) => state.visit);
  const { orderNumber, amount, parts } = handover;
  const partIds = parts.map(({ id }) => id);
  // `parts` only holds what is ready. Without any, there is nothing to pay for.
  return useActionMutation("pickup.handover", { pointId, status: parts[0]?.status ?? "" }, {
    // Only a person sends a payment again, whatever the defaults of the app say.
    retry: false,
    mutationFn: (method: PaymentMethod) =>
      payOnce([visit, pointId, orderNumber].join(" "), [amount, ...[...partIds].sort()].join(" "), (key) =>
        api.handover(pointId, orderNumber, { method, partIds, expectedAmount: amount }, key)),
    onError: async (error) => {
      if (!(error instanceof ApiError && error.code === "AMOUNT_CHANGED")) return;
      // The button stays busy until the new amount is here.
      await client.refetchQueries({ queryKey: keys.handover(pointId, orderNumber) });
    },
    // Also after an error, because it may have worked, or someone else took the payment.
    onSettled: () => {
      // Also when the list is not on screen, so it is right when the person comes back to it.
      void client.invalidateQueries({ queryKey: keys.pickupList(), refetchType: "all" });
      const changed = [keys.pickupSummary(), keys.deliveries, keys.delivery(), keys.sales, keys.sale(), keys.saleOrders()];
      for (const queryKey of changed) void client.invalidateQueries({ queryKey });
    },
  });
}

/** GET /staff/deliveries/:saleNumber/:pointId/summary */
export function usePickupSummary(delivery: DeliverySummary) {
  const api = useApi();
  const { can } = useAccess();
  const { saleNumber, point, status } = delivery;
  return useQuery({
    queryKey: keys.pickupSummary(saleNumber, point.id),
    queryFn: ({ signal }) => api.getPickupSummary(saleNumber, point.id, { signal }),
    enabled: can("pickup.finish", { pointId: point.id, status }),
  });
}

/**
 * POST /staff/deliveries/:saleNumber/:pointId/finish. After a success the page shows the finished delivery,
 * so show the message from the callbacks of mutate(). Those still come when this screen is about to go.
 */
export function useFinishPickup(delivery: DeliverySummary) {
  const api = useApi();
  const client = useQueryClient();
  const { saleNumber, point, status } = delivery;
  const queryKey = keys.delivery(saleNumber, point.id);
  return useActionMutation("pickup.finish", { pointId: point.id, status }, {
    mutationFn: () => api.finishPickup(saleNumber, point.id),
    onSuccess: (finished) => {
      // An answer that is still on its way has the old status.
      void client.cancelQueries({ queryKey });
      client.setQueryData(queryKey, finished);
    },
    // It may have worked, or someone else finished it.
    onError: () => void client.invalidateQueries({ queryKey }),
    onSettled: () => {
      const changed = [keys.deliveries, keys.sales, keys.sale(saleNumber), keys.saleOrders(saleNumber)];
      for (const each of changed) void client.invalidateQueries({ queryKey: each });
    },
  });
}
