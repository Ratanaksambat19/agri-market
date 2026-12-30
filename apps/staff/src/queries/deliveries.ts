import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, type ArriveInput, type ArriveResult, type DeliveryDetail, type SaleDeliveries } from "@agri/api";
import { useAccess, useActionMutation } from "@/access";
import { useApi } from "@/api";
import { allPages } from "./allPages";
import { keys, LIVE } from "./keys";

/** One sale at one drop-off point. */
export type DeliveryRow = Omit<DeliveryDetail, "items">;

const toRows = (pages: { sales: SaleDeliveries[] }[]): DeliveryRow[] =>
  pages.flatMap(({ sales }) => sales.flatMap(({ deliveries, ...sale }) => deliveries.map((delivery) => ({ ...sale, ...delivery }))));

/** The earliest pickup day first. Then the finished ones, newest first. */
function inOrder(rows: DeliveryRow[]): DeliveryRow[] {
  // The points of one sale stay in the order of the server.
  const byDay = (a: DeliveryRow, b: DeliveryRow) => a.pickupDate.localeCompare(b.pickupDate) || a.saleNumber.localeCompare(b.saleNumber);
  const isFinished = ({ status }: DeliveryRow) => status === "finished";
  // A point without orders has nothing to deliver.
  const some = rows.filter(({ status }) => status !== "skipped").sort(byDay);
  return [...some.filter((row) => !isFinished(row)), ...some.filter(isFinished).sort((a, b) => byDay(b, a))];
}

/**
 * GET /staff/deliveries, one row for each sale at each point that this person may see.
 * It has everything that is not finished, but only the newest page of what is.
 */
export function useDeliveries() {
  const api = useApi();
  const { can } = useAccess();
  return useQuery({
    queryKey: keys.deliveries,
    queryFn: async ({ signal }) => {
      const [open, finished] = await Promise.all([
        allPages((cursor) => api.getDeliveries({ finished: false, cursor }, { signal })),
        api.getDeliveries({ finished: true }, { signal }),
      ]);
      // A point that finishes between the two answers is in both. The second one has it as it is now.
      const rows = new Map(toRows([...open, finished]).map((row) => [`${row.saleNumber} ${row.point.id}`, row]));
      return inOrder([...rows.values()]);
    },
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

/** Enough to learn who confirmed. The goods are saved by then, so the person does not wait any longer. */
const NAME_LIMIT = 5000;

export interface Arrived extends ArriveResult {
  receivedPacks: number;
  /** Who confirmed first. Null when that could not be loaded. */
  arrivedBy: string | null;
  /**
   * False when an earlier count was saved, and not the one that was just sent. It can also be this person's own first count,
   * when its answer got lost: say "12 packs were saved before", because the correction to 121 was not.
   */
  savedAsSent: boolean;
}

/**
 * POST /staff/deliveries/:saleNumber/:pointId/arrive. It is safe to send again: the first count stays.
 *
 * When `arrivedBy` is not the name in useMe, someone else was first. Then `receivedPacks` is their count, and this person's
 * count was not saved: say "Already confirmed by Chenda", not "29 buyers were messaged". Null means that nobody knows.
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
    mutationFn: async (input: ArriveInput): Promise<Arrived> => {
      // Not through the cache. That could give the answer to an older request, from before the goods arrived.
      const load = (signal?: AbortSignal) => api.getDelivery(saleNumber, point.id, { signal }).catch(() => null);
      let result: ArriveResult;
      try {
        result = await api.arrive(saleNumber, point.id, input);
      } catch (error) {
        if (!mayHaveWorked(error)) throw error;
        const now = await load();
        if (now?.status !== "ready_for_pickup") throw error;
        const { status, expectedPacks, receivedPacks, buyers, arrivedBy } = now;
        const saved = receivedPacks ?? input.receivedPacks;
        return {
          status, expectedPacks, receivedPacks: saved, buyersNotified: buyers, arrivedBy, savedAsSent: saved === input.receivedPacks,
        };
      }
      // The answer is the same for the first person and for the second. Only the delivery has the name.
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), NAME_LIMIT);
      const now = await load(controller.signal);
      clearTimeout(timer);
      const receivedPacks = result.receivedPacks ?? input.receivedPacks;
      return { ...result, receivedPacks, arrivedBy: now?.arrivedBy ?? null, savedAsSent: receivedPacks === input.receivedPacks };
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
