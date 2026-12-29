import type { DeliveryStatus, OrderStatus, PartStatus, SaleStatus, ShownStatus } from "@agri/api";
import { t } from "@agri/shared";
import { Chip, type Tone } from "./Chip";

/** Every status that the API can send. */
interface Statuses {
  sale: SaleStatus | ShownStatus;
  delivery: DeliveryStatus;
  /** An order, and the part of it from one sale. */
  order: OrderStatus | PartStatus;
}
type Kind = keyof Statuses;
export type StatusTones = { [K in Kind]: Record<Statuses[K], Tone> };

/**
 * The only place that gives a status a colour. TypeScript reports a new one that is missing here.
 * "ready": someone can act now. "waiting": nothing to do until something arrives. "info": in between. "neutral": not started, or over.
 */
export const statusTones: StatusTones = {
  sale: {
    draft: "neutral",
    open: "ready",
    closed: "neutral",
    packing: "info",
    on_the_way: "waiting",
    arrived: "info",
    ready_for_pickup: "ready",
    completed: "neutral",
  },
  delivery: {
    waiting_goods: "waiting",
    packing: "info",
    on_the_way: "waiting",
    arrived: "info",
    ready_for_pickup: "ready",
    finished: "neutral",
    skipped: "neutral",
  },
  order: {
    ordered: "info",
    partly_ready: "ready",
    ready_for_pickup: "ready",
    paid: "neutral",
    not_collected: "neutral",
    past: "neutral",
  },
};

type TextKey = { [K in Kind]: `status.${K}.${Statuses[K]}` }[Kind];
/** `t` does not accept this while one of them has no text in the shared language files. */
const text = (key: TextKey) => t(key);

/** The name of a status always stands in the chip, so nothing depends on its colour alone. */
export function StatusChip({ kind, status }: { kind: Kind; status: string }) {
  const tones: Partial<Record<string, Tone>> = statusTones[kind];
  // An app from before a new status shows it as the server wrote it.
  if (!Object.hasOwn(tones, status)) return <Chip tone="neutral">{status}</Chip>;
  return <Chip tone={tones[status]!}>{text(`status.${kind}.${status}` as TextKey)}</Chip>;
}
