import type { DeliveryStatus, OrderStatus, PartStatus, ShownStatus } from "@agri/api";
import { t } from "@agri/shared";
import { Chip, type Tone } from "./Chip";

// The only place that gives a status a colour. TypeScript reports a status without one.
const tones = {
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
} satisfies {
  sale: Record<ShownStatus, Tone>;
  delivery: Record<DeliveryStatus, Tone>;
  order: Record<OrderStatus | PartStatus, Tone>;
};

export function StatusChip({ kind, status }: { kind: keyof typeof tones; status: string }) {
  const tone = (tones[kind] as Partial<Record<string, Tone>>)[status] ?? "neutral";
  return <Chip tone={tone}>{t(`status.${kind}.${status}` as "status.sale.open")}</Chip>;
}
