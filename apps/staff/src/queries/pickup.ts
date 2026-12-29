import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, newKey, type DeliverySummary, type Handover, type HandoverResult, type PaymentMethod, type StaffMe } from "@agri/api";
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
 *
 * It says the same when this person's own payment was saved but its answer got lost. If other goods of the order are still
 * to come, the server only says NOT_READY, and then the buyer would be sent away without the goods.
 */
export function useHandover(pointId: string, orderNumber: string) {
  const api = useApi();
  const client = useQueryClient();
  const visit = useSession((state) => state.visit);
  const { can } = useAccess();
  return useQuery({
    queryKey: keys.handover(pointId, orderNumber),
    queryFn: async ({ signal }) => {
      try {
        return await api.getHandover(pointId, orderNumber, { signal });
      } catch (error) {
        const mine = unconfirmed.get(paymentId(visit, pointId, orderNumber));
        if (!mine || !isRefusal(error) || (error as ApiError).code === "ALREADY_PAID") throw error;
        const result = await findOut(mine);
        if (!result) throw error;
        // With the same details as the server gives.
        const paidBy = client.getQueryData<StaffMe>(keys.me)?.name;
        throw new ApiError(409, "ALREADY_PAID", { details: { paidAt: result.paidAt, paidBy } });
      }
    },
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
  /** Sends the payment. The method can be another one in a later try, but it only counts if nothing was saved before. */
  send: (key: string, signal?: AbortSignal) => Promise<HandoverResult>;
  /** Whether the server shows every one of the parts as paid. It does not say by whom. */
  isPaid: (signal: AbortSignal) => Promise<boolean>;
}

/** Not in React, so closing the screen and opening it again keeps the key. */
const unconfirmed = new Map<string, Payment>();
const paymentId = (visit: number, pointId: string, orderNumber: string) => [visit, pointId, orderNumber].join(" ");

/** A buyer is waiting, so do not look for longer than this. */
const FIND_OUT_LIMIT = 10_000;

/**
 * Whether a payment was saved although its answer got lost. Null when it was not, or when nobody can tell.
 *
 * First it only reads. When every part is paid, sending the payment again cannot take money any more. Then the key tells
 * whose payment it was: the server gives the answer that got lost, or it refuses because someone else took the money.
 */
async function findOut(payment: Payment): Promise<HandoverResult | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FIND_OUT_LIMIT);
  try {
    if (!(await payment.isPaid(controller.signal).catch(() => false))) return null;
    return await payment.send(payment.key, controller.signal);
  } catch (error) {
    if (isRefusal(error)) throw error;
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Sends a payment so that it can never count twice.
 * - A second tap waits for the answer to the first one, and sends nothing.
 * - After a lost answer, it finds out whether the payment was saved. If nobody can tell, the next try has the same key. If the first one did arrive, the server gives its answer again.
 * - If the amount or the parts are different by then, nothing is sent. The person first has to see the new amount,
 *   because the old key would confirm the old amount, and a new key could take money nobody asked for.
 */
async function payOnce(id: string, { what, send, isPaid }: Pick<Payment, "what" | "send" | "isPaid">): Promise<HandoverResult> {
  const earlier = unconfirmed.get(id);
  if (earlier && earlier.what !== what) {
    unconfirmed.delete(id);
    throw new ApiError(409, "AMOUNT_CHANGED");
  }
  const payment = earlier ?? { key: newKey(), what, answer: null, send, isPaid };
  unconfirmed.set(id, payment);
  // The next payment gets a new key. Unless there is a newer one here already, which must keep its own.
  const forget = () => void (unconfirmed.get(id) === payment && unconfirmed.delete(id));
  payment.answer ??= sendAndCheck({ ...payment, send }).then(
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

async function sendAndCheck(payment: Payment): Promise<HandoverResult> {
  try {
    return await payment.send(payment.key);
  } catch (error) {
    const mayHaveWorked = error instanceof ApiError && (error.status === 0 || error.status >= 500);
    const result = mayHaveWorked ? await findOut(payment) : null;
    if (!result) throw error;
    return result;
  }
}

/** The server looked at the payment and said no. A 401, 403 or 429 comes before that, so an earlier try may still count. */
const isRefusal = (error: unknown) => error instanceof ApiError && [400, 404, 409].includes(error.status);

/**
 * POST /staff/points/:pointId/orders/:orderNumber/handover, for the ready parts and the amount on screen.
 *
 * - After a lost answer it finds out by itself whether the payment was saved. The answer has what was saved,
 *   so show `method` and `amount` from the answer.
 * - NETWORK or UNKNOWN: nobody can tell yet. "Try again" is safe, also with another method. Whoever does not want to wait
 *   goes to the pickup list, which shows the order as paid if it was saved.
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
      payOnce(paymentId(visit, pointId, orderNumber), {
        what: [amount, ...[...partIds].sort()].join(" "),
        send: (key, signal) => api.handover(pointId, orderNumber, { method, partIds, expectedAmount: amount }, key, { signal }),
        // An order has one part for each sale, so the row of the order in a sale's list is that part.
        isPaid: async (signal) => {
          const lists = await Promise.all(parts.map(({ saleNumber }) => api.getPickupList(saleNumber, pointId, { signal })));
          return parts.every((part, index) => {
            const row = lists[index].find((one) => one.orderNumber === orderNumber);
            return row?.status === "paid" && row.amount === part.amount;
          });
        },
      }),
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
