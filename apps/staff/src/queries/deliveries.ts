import { useQuery } from "@tanstack/react-query";
import type { ArriveInput, DeliveryDetail } from "@agri/api";
import { useAccess, useActionMutation } from "@/access";
import { useApi } from "@/api";
import { keys, LIVE } from "./keys";

// DATA-4 finishes this file: refresh after arriving, and check again after a lost connection.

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

/** POST /staff/deliveries/:saleNumber/:pointId/arrive */
export function useArrive(delivery: DeliveryDetail) {
  const api = useApi();
  const { saleNumber, point, status } = delivery;
  return useActionMutation("delivery.arrive", { pointId: point.id, status }, {
    mutationFn: (input: ArriveInput) => api.arrive(saleNumber, point.id, input),
  });
}
