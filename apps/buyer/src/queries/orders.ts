import { queryOptions, useQuery, useQueryClient, type QueryClient, type QueryState } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import type { BuyerOrder, PickupCode, PlaceOrderInput } from "@agri/api";
import { now, safeStorage } from "@agri/shared";
import { useAccess, useActionMutation } from "@/access";
import { BUYER_ACTIONS } from "@/access/actions";
import { LIVE } from "./live";
import { alreadyPlaced, finishKey, inTurn, placeOrder, type Result } from "./placeOrder";
import { api, useSession } from "./session";

// Orders and pickup codes stay in memory until the app closes. React Query's 5 minutes are too short:
// a buyer can open the code outside, lose the signal, and wait longer than that in the queue.
const KEEP = Infinity;

const orderKey = (number: string) => ["orders", number];

// ---------- Pickup codes ----------

// Codes are also on the phone, because Telegram may have closed the app before the buyer reaches the counter.
// Reopening it needs a connection for the session and the order, but then no longer for the code.
//
// A code may only be shown with an order that the server gave to the buyer who is signed in: see usePickupCode.
// The list of orders removes the codes of all others, such as paid orders, or those of somebody else on this phone.
const CODES = "agri-pickup-codes";

/** By order number. */
function savedCodes(): Partial<Record<string, PickupCode>> {
  try {
    return Object(JSON.parse(safeStorage.getItem(CODES) ?? "{}"));
  } catch {
    return {}; // Broken data. The server still has the codes.
  }
}

const saveCodes = (codes: ReturnType<typeof savedCodes>) => safeStorage.setItem(CODES, JSON.stringify(codes));

const codeQuery = (number: string) =>
  queryOptions({
    queryKey: [...orderKey(number), "pickup-code"],
    queryFn: async ({ signal }) => {
      const code = await api.getPickupCode(number, { signal });
      saveCodes({ ...savedCodes(), [number]: code });
      return code;
    },
    initialData: () => {
      const code = savedCodes()[number];
      return typeof code?.token === "string" ? code : undefined;
    },
    // Old, so opening the code still asks for the newest one.
    initialDataUpdatedAt: 0,
    gcTime: KEEP,
  });

const hasCode = ({ status }: BuyerOrder) =>
  (BUYER_ACTIONS["order.pickupCode"].when as readonly string[]).includes(status);

/** Gets the code of each order that is ready, long before the buyer opens it. */
function getCodesEarly(client: QueryClient, orders: BuyerOrder[]): void {
  for (const { number } of orders.filter(hasCode)) {
    // Never old here, so a list that refreshes does not ask for the same code again.
    void client.prefetchQuery({ ...codeQuery(number), staleTime: Infinity });
  }
}

function forgetCodes(client: QueryClient, isOver: (number: string) => boolean): void {
  const codes = savedCodes();
  const over = Object.keys(codes).filter(isOver);
  if (over.length === 0) return;
  for (const number of over) {
    delete codes[number];
    client.removeQueries({ queryKey: codeQuery(number).queryKey });
  }
  saveCodes(codes);
}

/** B09. Keeps the last code when a request fails, so it still shows without a signal. */
export function usePickupCode(order: BuyerOrder) {
  const { can } = useAccess();
  return useQuery({
    ...codeQuery(order.number),
    // The order refreshes all the time and the code does not. When more goods become ready, both must show one amount.
    select: (code) => ({ ...code, readyAmount: order.readyAmount }),
    enabled: can("order.pickupCode", { status: order.status }),
  });
}

// ---------- Orders ----------

/** An order that was opened has a copy of its own, with its own requests. By order number. */
const copies = (client: QueryClient) =>
  new Map(
    client
      .getQueryCache()
      .findAll({ queryKey: ["orders"], predicate: ({ queryKey }) => queryKey.length === 2 })
      .map(({ queryKey, state }) => [queryKey[1] as string, state as QueryState<BuyerOrder>]),
  );

export const ordersQuery = queryOptions({
  queryKey: ["orders"],
  queryFn: async ({ client, signal }) => {
    const before = copies(client);
    const answer = await api.getOrders({ signal });
    const after = copies(client);
    // On a slow connection a copy can be newer than this list. Then "paid" must not become "ready" again.
    const orders = answer.map((order) => {
      const copy = after.get(order.number);
      const isNewer = copy !== undefined && copy.dataUpdateCount > (before.get(order.number)?.dataUpdateCount ?? 0);
      return (isNewer && copy.data) || order;
    });
    const ready = orders.filter(hasCode).map(({ number }) => number);
    forgetCodes(client, (number) => !ready.includes(number));
    getCodesEarly(client, orders);
    // The other way round the copy must not be older than the list, above all offline.
    for (const order of orders) client.setQueryData<BuyerOrder>(orderKey(order.number), (copy) => copy && order);
    return orders;
  },
  gcTime: KEEP,
});

/** B07 */
export function useOrders() {
  const { can } = useAccess();
  return useQuery({ ...ordersQuery, refetchInterval: LIVE, enabled: can("order.view") });
}

/**
 * B08. Shows the order from the list at once, while the newest version loads. That copy also stays when loading fails:
 * on a weak signal the pickup screen has nothing else.
 */
export function useOrder(number: string) {
  const client = useQueryClient();
  const { can } = useAccess();
  return useQuery<BuyerOrder>({
    queryKey: orderKey(number),
    queryFn: async ({ signal }) => {
      const order = await api.getOrder(number, { signal });
      if (hasCode(order)) getCodesEarly(client, [order]);
      else forgetCodes(client, (one) => one === number);
      return order;
    },
    initialData: () => client.getQueryData(ordersQuery.queryKey)?.find((order) => order.number === number),
    // As old as the list, so the newest version is asked for at once.
    initialDataUpdatedAt: () => client.getQueryState(ordersQuery.queryKey)?.dataUpdatedAt,
    refetchInterval: LIVE,
    gcTime: KEEP,
    enabled: can("order.view"),
  });
}

// ---------- Placing an order ----------

/**
 * B06. Makes one order, and never a second one by mistake: not after a lost answer, a double tap, leaving the screen
 * or a reload. After a lost answer it sends the same again by itself, so this can take a while. NETWORK means that
 * nobody knows yet whether there is an order. Pressing Order again is always safe, also with a changed basket.
 *
 * That press can give the order of an earlier one. The result then has `placedEarlier: true`, and `notAsSent` names
 * what the buyer changed since, which is not in that order. Open the order, and say so, such as "You already placed
 * this order at 14:05" with `placedAt`. When only `notAsSent` is filled, it is not certain that the change was sent.
 *
 * After a success this form makes no other order. After it has gone away, the next press makes a new one.
 */
export function usePlaceOrder() {
  const client = useQueryClient();
  const { buyer } = useSession();
  // A buyer has no id here. A username starts with "@", so it is never another buyer's name.
  const who = buyer?.username ? `@${buyer.username}` : (buyer?.name ?? "");
  const isOnScreen = useRef(false);
  const done = useRef<{ who: string; result: Result } | null>(null);
  useEffect(() => {
    isOnScreen.current = true;
    return () => {
      // Only now. Until the form goes away the basket is still full, and its button can be pressed again.
      // A success that came after the form went away is not here. The buyer has not seen it, so the next press gives it.
      if (done.current) finishKey(done.current.who, done.current.result.key);
      isOnScreen.current = false;
      done.current = null;
    };
  }, []);
  return useActionMutation("order.place", {}, {
    mutationFn: (input: PlaceOrderInput) => {
      const press = { input, at: now() };
      return inTurn(async () => {
        if (done.current?.who === who) return alreadyPlaced(client, who, done.current.result, input);
        const result = await placeOrder(client, who, press);
        if (isOnScreen.current) done.current = { who, result };
        return result.order;
      });
    },
    onSuccess: (order) => {
      client.setQueryData(orderKey(order.number), order);
      client.setQueryData(ordersQuery.queryKey, (orders) => orders && [order, ...orders.filter(({ number }) => number !== order.number)]);
    },
    // Also after a failure: the kg left has changed, or was out of date.
    onSettled: () => {
      void client.invalidateQueries({ queryKey: ["orders"] });
      void client.invalidateQueries({ queryKey: ["sales"] });
    },
  });
}
