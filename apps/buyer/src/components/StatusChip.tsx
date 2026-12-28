import { Chip, type Tone } from "@agri/ui";
import type { OrderStatus } from "@/lib/api/types";
import { t } from "@/lib/i18n";

// The statuses before V3. FND-9 replaces this with StatusChip from @agri/ui.
const statusTone: Record<OrderStatus, Tone> = {
  pending_payment: "waiting",
  paid: "info",
  packing: "info",
  on_the_way: "waiting",
  ready_for_pickup: "ready",
  collected: "neutral",
  expired: "neutral",
  not_collected: "neutral",
};

export const StatusChip = ({ status }: { status: OrderStatus }) => (
  <Chip tone={statusTone[status]}>{t(`orderStatus.${status}`)}</Chip>
);
