import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useEffectEvent, useRef } from "react";
import type { DeliveryDetail } from "@agri/api";
import { showToast } from "@agri/ui";
import { useAccess } from "@/access";
import { t } from "@/lib/i18n";
import { keys } from "@/queries/keys";
import { useMe } from "@/queries/me";

interface Result {
  /** Null when nobody knows. */
  arrivedBy: string | null;
  receivedPacks: number | null;
  buyers: number;
}

/**
 * Says once how it ended: this person's count was saved, an earlier one was, or someone else was first.
 *
 * The answer to Arrived is not the only way to learn it. The delivery loads again by itself, and then the pickup list takes
 * over: when a colleague was first, or when the answer got lost but the count was saved.
 */
export function useTellResult({ saleNumber, point }: DeliveryDetail) {
  const client = useQueryClient();
  const me = useMe().data?.name;
  const canArrive = useAccess().can("delivery.arrive", { pointId: point.id });
  /** The last count that was sent. */
  const sent = useRef<number | null>(null);
  const told = useRef(false);

  function tell({ arrivedBy, receivedPacks, buyers }: Result) {
    if (told.current) return;
    if (arrivedBy !== null && arrivedBy !== me) showToast(t("arrive.alreadyBy", { name: arrivedBy }), "warning");
    // Pressed on another phone. Nothing here to answer.
    else if (sent.current === null) return;
    else if (receivedPacks !== null && receivedPacks !== sent.current) {
      showToast(t("arrive.savedBefore", { count: receivedPacks }), "warning");
    } else showToast(t("arrive.messaged", { count: buyers }));
    told.current = true;
  }

  const leave = useEffectEvent(() => {
    const now = client.getQueryData<DeliveryDetail>(keys.delivery(saleNumber, point.id));
    // Without a time of arrival the goods still wait, and the person just went to another screen.
    if (canArrive && now?.arrivedAt) tell(now);
  });
  useEffect(() => () => leave(), []);

  return {
    tell,
    sending: (receivedPacks: number) => {
      sent.current = receivedPacks;
    },
  };
}
