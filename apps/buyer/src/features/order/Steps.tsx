"use client";

import type { BuyerOrder } from "@agri/api";
import { formatDate, formatTime, toMs } from "@agri/shared";
import { Card, CheckIcon } from "@agri/ui";
import { t } from "@/lib/i18n";
import { useBuyer } from "@/queries/session";

const when = (time: string) => t("order.when", { day: formatDate(time), time: formatTime(time) });
const latest = (times: (string | null)[]) =>
  times.filter((time) => time !== null).sort((a, b) => toMs(b) - toMs(a)).at(0);

/** How far the order is. Each sale arrives and is paid on its own, so a step can be half done. */
export function Steps({ order: { placedAt, parts } }: { order: BuyerOrder }) {
  const { data: buyer } = useBuyer();
  const all = parts.length;
  const arrived = parts.filter(({ status }) => status !== "ordered");
  const paid = parts.filter(({ status }) => status === "paid");
  const isOver = parts.every(({ status }) => status === "paid" || status === "not_collected");

  function readyText(): string {
    if (arrived.length === 0) return t(buyer?.canMessage ? "order.botMessages" : "order.checkHere");
    if (arrived.length < all) return t("order.someReady", { count: arrived.length, all });
    const time = latest(arrived.map(({ readyAt }) => readyAt));
    return time ? when(time) : t("order.done");
  }

  function paidText(): string {
    if (paid.length === 0) return t(isOver ? "order.notCollected" : "order.payOnPickup");
    if (paid.length < all) return t("order.somePaid", { count: paid.length, all });
    const time = latest(paid.map(({ paidAt }) => paidAt));
    if (!time) return t("order.done");
    const methods = new Set(paid.map(({ paymentMethod }) => paymentMethod));
    // Goods that were picked up on two visits can be paid in two ways.
    const method = [methods.has("CASH") && t("order.cash"), methods.has("KHQR") && "KHQR"].filter(Boolean).join(" + ");
    return method ? t("order.paidWith", { when: when(time), method }) : when(time);
  }

  return (
    <Card className="p-3.5">
      <ol aria-label={t("order.progress")} className="flex flex-col gap-3">
        <Step done title={t("order.stepOrdered")} text={when(placedAt)} />
        <Step done={arrived.length > 0} title={t("order.stepReady")} text={readyText()} />
        {/* Money is only marked as done when all of it is. */}
        <Step done={paid.length === all} title={t("order.stepPaid")} text={paidText()} />
      </ol>
    </Card>
  );
}

function Step({ done, title, text }: { done: boolean; title: string; text: string }) {
  return (
    <li className="flex items-start gap-3">
      <span
        role="img"
        aria-label={t(done ? "order.done" : "order.notDone")}
        className={`flex size-6.5 shrink-0 items-center justify-center rounded-full ${done ? "bg-primary text-white" : "border-2 border-control"}`}
      >
        {done && <CheckIcon className="size-3.5" />}
      </span>
      <div className="min-w-0 break-words">
        <p className={done ? "font-semibold" : "font-medium text-muted"}>{title}</p>
        <p className="text-sm/normal text-muted">{text}</p>
      </div>
    </li>
  );
}
