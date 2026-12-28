import { queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef } from "react";
import { newKey, type BuyerOrder, type PlaceOrderInput } from "@agri/api";
import { useAccess, useActionMutation } from "@/access";
import { LIVE } from "./live";
import { api } from "./session";

export const ordersQuery = queryOptions({ queryKey: ["orders"], queryFn: api.getOrders });

/** B07 */
export function useOrders() {
  const { can } = useAccess();
  return useQuery({ ...ordersQuery, refetchInterval: LIVE, enabled: can("order.view") });
}

/** B08. Shows the order from the list at once, while the newest version loads. */
export function useOrder(number: string) {
  const client = useQueryClient();
  const { can } = useAccess();
  return useQuery<BuyerOrder>({
    queryKey: ["orders", number],
    queryFn: ({ signal }) => api.getOrder(number, { signal }),
    placeholderData: () => client.getQueryData(ordersQuery.queryKey)?.find((order) => order.number === number),
    refetchInterval: LIVE,
    enabled: can("order.view"),
  });
}

/** B06. The same order sent again keeps its key, so a lost answer or a double tap makes one order. */
export function usePlaceOrder() {
  const client = useQueryClient();
  const attempt = useRef<{ order: string; key: string } | null>(null);
  return useActionMutation("order.place", {}, {
    mutationFn: (input: PlaceOrderInput) => {
      const order = JSON.stringify(input);
      if (attempt.current?.order !== order) attempt.current = { order, key: newKey() };
      return api.placeOrder(input, attempt.current.key);
    },
    onSuccess: (order) => {
      attempt.current = null;
      client.setQueryData(["orders", order.number], order);
    },
    // Also after a failure: the kg left has changed, or was out of date.
    onSettled: () => {
      void client.invalidateQueries({ queryKey: ["orders"] });
      void client.invalidateQueries({ queryKey: ["sales"] });
    },
  });
}

/** B09 */
export function usePickupCode(order: BuyerOrder) {
  const { can } = useAccess();
  return useQuery({
    queryKey: ["orders", order.number, "pickup-code"],
    queryFn: ({ signal }) => api.getPickupCode(order.number, { signal }),
    enabled: can("order.pickupCode", { status: order.status }),
  });
}
