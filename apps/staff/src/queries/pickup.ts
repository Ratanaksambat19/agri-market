import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { newKey, type DeliverySummary, type Handover, type PaymentMethod } from "@agri/api";
import { useAccess, useActionMutation } from "@/access";
import { useApi } from "@/api";
import { keys, LIVE } from "./keys";

// DATA-5 finishes this file: refresh after a change, and make a new key after a success or AMOUNT_CHANGED.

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

/** GET /staff/points/:pointId/orders/:orderNumber/handover */
export function useHandover(pointId: string, orderNumber: string) {
  const api = useApi();
  const { can } = useAccess();
  return useQuery({
    queryKey: keys.handover(pointId, orderNumber),
    queryFn: ({ signal }) => api.getHandover(pointId, orderNumber, { signal }),
    enabled: can("pickup.scan", { pointId }),
  });
}

/** POST /staff/points/:pointId/orders/:orderNumber/handover, for the ready parts and the amount on screen */
export function useTakePayment(pointId: string, handover: Handover) {
  const api = useApi();
  // One key for the whole screen, so sending the same payment again counts once.
  const [key] = useState(newKey);
  const { orderNumber, amount, parts } = handover;
  // `parts` only holds what is ready. Without any, there is nothing to pay for.
  return useActionMutation("pickup.handover", { pointId, status: parts[0]?.status ?? "" }, {
    mutationFn: (method: PaymentMethod) =>
      api.handover(pointId, orderNumber, { method, partIds: parts.map(({ id }) => id), expectedAmount: amount }, key),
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

/** POST /staff/deliveries/:saleNumber/:pointId/finish */
export function useFinishPickup(delivery: DeliverySummary) {
  const api = useApi();
  const { saleNumber, point, status } = delivery;
  return useActionMutation("pickup.finish", { pointId: point.id, status }, {
    mutationFn: () => api.finishPickup(saleNumber, point.id),
  });
}
