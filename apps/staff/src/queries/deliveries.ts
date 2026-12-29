import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, type ArriveInput, type ArriveResult, type DeliveryDetail } from "@agri/api";
import { useAccess, useActionMutation } from "@/access";
import { useApi } from "@/api";
import { keys, LIVE } from "./keys";

/** GET /staff/deliveries. The server only gives the points this person may see. */
export function useDeliveries() {
  const api = useApi();
  const { can } = useAccess();
  return useQuery({
    queryKey: keys.deliveries,
    queryFn: ({ signal }) => api.getDeliveries({ signal }),
    enabled: can("delivery.view"),
    refetchInterval: LIVE,
  });
}

/** GET /staff/deliveries/:saleNumber/:pointId */
export function useDelivery(saleNumber: string, pointId: string) {
  const api = useApi();
  const { can } = useAccess();
  return useQuery({
    queryKey: keys.delivery(saleNumber, pointId),
    queryFn: ({ signal }) => api.getDelivery(saleNumber, pointId, { signal }),
    enabled: can("delivery.view", { pointId }),
    refetchInterval: LIVE,
  });
}

/**
 * POST /staff/deliveries/:saleNumber/:pointId/arrive. It is safe to send again: the first count stays.
 *
 * It only fails with NETWORK when the goods are still waiting, or when that could not be found out.
 * After a success the page becomes the pickup list, so show the message from the callbacks of mutate().
 */
export function useArrive(delivery: DeliveryDetail) {
  const api = useApi();
  const client = useQueryClient();
  const { saleNumber, point, status } = delivery;
  // Someone else may have pressed Arrived a moment ago. For the server that is not an error, so it is not one here.
  const allowedStatus = status === "ready_for_pickup" ? "waiting_goods" : status;
  return useActionMutation("delivery.arrive", { pointId: point.id, status: allowedStatus }, {
    mutationFn: async (input: ArriveInput): Promise<ArriveResult> => {
      try {
        return await api.arrive(saleNumber, point.id, input);
      } catch (error) {
        if (!mayHaveWorked(error)) throw error;
        // Not through the cache. That could give the answer to an older request, from before the goods arrived.
        const now = await api.getDelivery(saleNumber, point.id).catch(() => null);
        if (now?.status !== "ready_for_pickup") throw error;
        const { expectedPacks, receivedPacks, orders } = now;
        return { status: now.status, expectedPacks, receivedPacks: receivedPacks ?? input.receivedPacks, buyersNotified: orders };
      }
    },
    // Also after an error, which often means that the delivery is not what the screen shows.
    onSettled: () => {
      const changed = [
        keys.deliveries,
        keys.delivery(saleNumber, point.id),
        keys.pickupList(saleNumber, point.id),
        keys.pickupSummary(saleNumber, point.id),
        // One order can have goods from more than one sale, so this is every order at the point.
        keys.handover(point.id),
        keys.sales,
        keys.sale(saleNumber),
        keys.saleOrders(saleNumber),
      ];
      for (const queryKey of changed) void client.invalidateQueries({ queryKey });
    },
  });
}

/** No answer, or a broken server in between. The change may have been made. */
const mayHaveWorked = (error: unknown) => error instanceof ApiError && (error.status === 0 || error.status >= 500);
