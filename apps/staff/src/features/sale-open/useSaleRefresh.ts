import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useEffectEvent } from "react";
import type { SaleDetail } from "@agri/api";
import { toMs, useNow } from "@agri/shared";
import { keys } from "@/queries/keys";

const MINUTE = 60_000;
/** How long to wait before asking again, in ms. The server can need a moment to close a sale. */
const AGAIN = 3000;

/**
 * Loads the sale again when its closing time passes, until the server says that it is closed. SaleRoute then shows the
 * closed screen. Not with a second useSale, which would ask for the sale twice every time.
 */
export function useSaleRefresh({ number, closesAt }: SaleDetail) {
  const client = useQueryClient();
  // A new request does not stop one that is still on its way, or a slow connection would never get an answer.
  const refresh = () => client.refetchQueries({ queryKey: keys.sale(number) }, { cancelRefetch: false });
  const again = useEffectEvent(() => void refresh());
  // The screen is drawn again once a minute, and closing times are whole minutes.
  const now = useNow(MINUTE);
  const isOver = now >= toMs(closesAt);

  useEffect(() => {
    if (!isOver) return;
    again();
    const timer = setInterval(again, AGAIN);
    return () => clearInterval(timer);
  }, [isOver]);

  return { now, isOver, refresh };
}
