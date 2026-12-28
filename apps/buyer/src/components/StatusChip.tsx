import type { ReactNode } from "react";
import type { OrderStatus } from "@/lib/api/types";
import { t } from "@/lib/i18n";

const tones = {
  info: "bg-info-bg text-info",
  ready: "bg-ready-bg text-ready",
  waiting: "bg-waiting-bg text-waiting",
  neutral: "bg-neutral-bg text-neutral",
};

const statusTone: Record<OrderStatus, keyof typeof tones> = {
  pending_payment: "waiting",
  paid: "info",
  packing: "info",
  on_the_way: "waiting",
  ready_for_pickup: "ready",
  collected: "neutral",
  expired: "neutral",
  not_collected: "neutral",
};

export function Chip({ tone, children }: { tone: keyof typeof tones; children: ReactNode }) {
  return (
    <span className={`inline-block shrink-0 rounded-full px-2.5 py-0.5 text-[13px] leading-5 font-semibold ${tones[tone]}`}>
      {children}
    </span>
  );
}

export const StatusChip = ({ status }: { status: OrderStatus }) => (
  <Chip tone={statusTone[status]}>{t(`orderStatus.${status}`)}</Chip>
);
