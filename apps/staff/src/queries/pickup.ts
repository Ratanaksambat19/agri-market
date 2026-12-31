import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, newKey, type DeliveryDetail, type Handover, type HandoverResult, type PaymentMethod, type PickupRow, type PickupSummary, type StaffApi, type StaffMe } from "@agri/api";
import { useAccess, useActionMutation } from "@/access";
import { useApi } from "@/api";
import { useSession } from "@/auth";
import { allPages } from "./allPages";
import type { DeliveryRow } from "./deliveries";
import { keys, LIVE } from "./keys";

async function loadPickupList(api: StaffApi, saleNumber: string, pointId: string, signal: AbortSignal): Promise<PickupRow[]> {
  const pages = await allPages((cursor) => api.getPickupList(saleNumber, pointId, { cursor }, { signal }));
  return pages.flatMap(({ orders }) => orders);
}

/** GET /staff/deliveries/:saleNumber/:pointId/orders. Loads all of them, because the screen searches in them and counts them. */
export function usePickupList(delivery: DeliveryRow) {
  const api = useApi();
  const { can } = useAccess();
  const { saleNumber, point, status } = delivery;
  return useQuery({
    queryKey: keys.pickupList(saleNumber, point.id),
    queryFn: ({ signal }) => loadPickupList(api, saleNumber, point.id, signal),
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
 * It says the same after this person's own payment, also when the answer to it got lost. If other goods of the order are
 * still to come, the server only says NOT_READY, and then the buyer would be sent away without the goods. The details are
 * like the server's, with `moreToCome: true` in that case.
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
        if (!isRefusal(error) || error.code === "ALREADY_PAID") throw error;
        const id = paymentId(visit, pointId, orderNumber);
        const moreToCome = error.code === "NOT_READY";
        const sent = unconfirmed.get(id);
        const mine = (moreToCome && confirmed.get(id)) || (sent && (await findSaved(sent)));
        if (!mine) throw error;
        const paidBy = client.getQueryData<StaffMe>(keys.me)?.name;
        throw new ApiError(409, "ALREADY_PAID", { details: { paidAt: mine.paidAt, paidBy, moreToCome } });
      }
    },
    enabled: can("pickup.scan", { pointId }),
    // Forgotten when the screen closes. Opening a paid order again must not show the old amount, not even for a moment.
    gcTime: 0,
  });
}

/** The same request, only to look at the goods in the list. Has its own key, so the handover never starts with an old amount. */
export function useOrderGoods(pointId: string, orderNumber: string) {
  const api = useApi();
  const { can } = useAccess();
  return useQuery({
    queryKey: keys.orderGoods(pointId, orderNumber),
    queryFn: ({ signal }) => api.getHandover(pointId, orderNumber, { signal }),
    enabled: can("pickup.scan", { pointId }),
  });
}

type Send = (key: string, signal?: AbortSignal) => Promise<HandoverResult>;

/** A payment that was sent, but the server has not said yes or no. */
interface Payment {
  key: string;
  /** The amount and the parts. */
  what: string;
  /** While a request is on its way. */
  answer: Promise<HandoverResult> | null;
  /** Every method that was sent with this key. One of them may have been saved. */
  tries: Map<PaymentMethod, Send>;
  /** Whether the server shows every one of the parts as paid. It does not say by whom. */
  isPaid: (signal: AbortSignal) => Promise<boolean>;
}

// Not in React, so closing the screen and opening it again forgets nothing.
const unconfirmed = new Map<string, Payment>();
/** The last payment of an order that the server confirmed. */
const confirmed = new Map<string, HandoverResult>();
const paymentId = (visit: number, pointId: string, orderNumber: string) => [visit, pointId, orderNumber].join(" ");

/** A buyer is waiting, so do not look for longer than this. */
const FIND_OUT_LIMIT = 10_000;

/** The server looked at the payment and said no. A 401, 403 or 429 comes before that, so an earlier try may still count. */
const isRefusal = (error: unknown): error is ApiError =>
  // UNKNOWN is a page from a proxy, not an answer from the server.
  error instanceof ApiError && [400, 404, 409].includes(error.status) && error.code !== "UNKNOWN";

const isAlreadyPaid = (error: unknown) => error instanceof ApiError && error.code === "ALREADY_PAID";

/**
 * Finds out what happened to a payment without an answer. Null when it was not saved.
 * Fails with ALREADY_PAID when someone else took the money, and with another error when nobody can tell.
 *
 * First it only reads. When every part is paid, sending the payment again cannot take money any more. Then the key tells
 * whose payment it was: the server gives the answer that got lost, or it refuses because someone else took the money.
 */
async function findOut({ key, tries, isPaid }: Payment): Promise<HandoverResult | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FIND_OUT_LIMIT);
  try {
    if (!(await isPaid(controller.signal))) return null;
    for (const send of tries.values()) {
      try {
        return await send(key, controller.signal);
      } catch (error) {
        // A server may refuse a key that comes back with another method. Then the payment is one of the other tries.
        if (isAlreadyPaid(error) || !isAboutKey(error)) throw error;
      }
    }
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** The same, for when there is nothing to do with "nobody can tell". */
const findSaved = (payment: Payment) =>
  findOut(payment).catch((error: unknown) => {
    if (isAlreadyPaid(error)) throw error;
    return null;
  });

/** What the server says about the payment itself. Any other refusal can be about a key that it knows with another method. */
const ABOUT_PAYMENT = ["AMOUNT_CHANGED", "ALREADY_PAID", "NOT_READY", "PICKUP_FINISHED", "WRONG_POINT", "INVALID_STATUS"];
const isAboutKey = (error: unknown) =>
  error instanceof ApiError && [400, 409, 422].includes(error.status) && !ABOUT_PAYMENT.includes(error.code);

/**
 * Sends a payment so that it can never count twice.
 * - A second tap waits for the answer to the first one, and sends nothing.
 * - After a lost answer, it finds out whether the payment was saved. If nobody can tell, the next try has the same key.
 * - If the amount or the parts are different by then, nothing new is sent. The person first has to see the new amount,
 *   because the old key would confirm the old amount, and a new key could take money nobody asked for.
 */
async function payOnce(
  id: string,
  { what, method, send, isPaid }: Pick<Payment, "what" | "isPaid"> & { method: PaymentMethod; send: Send },
): Promise<HandoverResult> {
  const earlier = unconfirmed.get(id);
  if (earlier && earlier.what !== what) throw await settleEarlier(id, earlier);

  const payment = earlier ?? { key: newKey(), what, answer: null, tries: new Map(), isPaid };
  unconfirmed.set(id, payment);
  payment.answer ??= sendAndCheck(payment, method, send).then(
    (result) => {
      forget(id, payment);
      confirmed.set(id, result);
      return result;
    },
    (error: unknown) => {
      payment.answer = null;
      if (isRefusal(error)) forget(id, payment);
      throw error;
    },
  );
  return payment.answer;
}

/** The next payment gets a new key. Unless there is a newer one here already, which must keep its own. */
function forget(id: string, payment: Payment): void {
  if (unconfirmed.get(id) === payment) unconfirmed.delete(id);
}

/** The screen shows another amount than the payment without an answer. Gives the error that tells the person about both. */
async function settleEarlier(id: string, earlier: Payment): Promise<ApiError> {
  let saved: HandoverResult | null = null;
  try {
    saved = await findOut(earlier);
  } catch (error) {
    // Do not forget money that may have been taken. But a list that is refused stays refused, so that must not block the order.
    if (!isRefusal(error)) return new ApiError(0, "NETWORK", { cause: error });
  }
  forget(id, earlier);
  if (saved) confirmed.set(id, saved);
  return new ApiError(409, "AMOUNT_CHANGED", { details: saved ? { saved } : undefined });
}

async function sendAndCheck(payment: Payment, method: PaymentMethod, send: Send): Promise<HandoverResult> {
  // With another method than before, first look whether that one was saved.
  const isOther = [...payment.tries.keys()].some((one) => one !== method);
  const saved = isOther && (await findSaved(payment));
  if (saved) return saved;

  payment.tries.set(method, send);
  try {
    return await send(payment.key);
  } catch (error) {
    // The server knows the key with the other method. That is no "no" to this payment, so the key and the earlier try stay.
    if (isOther && isAboutKey(error)) throw new ApiError(0, "NETWORK", { cause: error });
    const mayHaveWorked = error instanceof ApiError && (error.status === 0 || error.status >= 500);
    const result = mayHaveWorked ? await findSaved(payment) : null;
    if (!result) throw error;
    return result;
  }
}

/**
 * POST /staff/points/:pointId/orders/:orderNumber/handover, for the ready parts and the amount on screen.
 *
 * - After a lost answer it finds out by itself whether the payment was saved. The answer has what was saved,
 *   so show `method` and `amount` from the answer.
 * - NETWORK or UNKNOWN: nobody can tell yet. "Try again" is safe, also with another method. Whoever does not want to wait
 *   goes to the pickup list, which shows the order as paid if it was saved.
 * - AMOUNT_CHANGED: `handover` is already the new one. Clear the chosen method. If `details.saved` is there, an earlier payment
 *   without an answer was saved after all: say how much was taken already, and that the new amount comes on top of it.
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
        method,
        send: (key, signal) => api.handover(pointId, orderNumber, { method, partIds, expectedAmount: amount }, key, { signal }),
        // An order has one part for each sale, so the row of the order in a sale's list is that part.
        isPaid: async (signal) => {
          const lists = await Promise.all(parts.map(({ saleNumber }) => loadPickupList(api, saleNumber, pointId, signal)));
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

/** The server gives what is left. All the packs of the delivery that are not left were handed over. */
const withTotals = (summary: PickupSummary, expectedPacks: number) => ({
  ...summary,
  orders: summary.ordersCollected + summary.ordersLeft.length,
  packsHandedOver: expectedPacks - summary.ordersLeft.reduce((total, { packs }) => total + packs, 0),
});

/** GET /staff/deliveries/:saleNumber/:pointId/summary */
export function usePickupSummary(delivery: DeliveryRow) {
  const api = useApi();
  const { can } = useAccess();
  const { saleNumber, point, status } = delivery;
  return useQuery({
    queryKey: keys.pickupSummary(saleNumber, point.id),
    queryFn: ({ signal }) => api.getPickupSummary(saleNumber, point.id, { signal }),
    select: (summary) => withTotals(summary, delivery.expectedPacks),
    enabled: can("pickup.finish", { pointId: point.id, status }),
  });
}

/**
 * POST /staff/deliveries/:saleNumber/:pointId/finish. After a success the page shows the finished delivery,
 * so show the message from the callbacks of mutate(). Those still come when this screen is about to go.
 */
export function useFinishPickup(delivery: DeliveryRow) {
  const api = useApi();
  const client = useQueryClient();
  const { saleNumber, point, status } = delivery;
  const queryKey = keys.delivery(saleNumber, point.id);
  return useActionMutation("pickup.finish", { pointId: point.id, status }, {
    mutationFn: () => api.finishPickup(saleNumber, point.id),
    onSuccess: ({ status }) => {
      // An answer that is still on its way has the old status.
      void client.cancelQueries({ queryKey });
      client.setQueryData<DeliveryDetail>(queryKey, (known) => known && { ...known, status });
    },
    // Also after an error. It may have worked, or someone else finished it.
    onSettled: () => {
      const changed = [queryKey, keys.deliveries, keys.sales, keys.sale(saleNumber), keys.saleOrders(saleNumber)];
      for (const each of changed) void client.invalidateQueries({ queryKey: each });
    },
  });
}
