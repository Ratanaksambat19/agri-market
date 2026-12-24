"use client";

import { NO_SLIDE } from "@/components/ScreenTransition";
import { useParams, useRouter } from "next/navigation";
import { useEffect } from "react";
import { ButtonLink } from "@/components/Button";
import { Card, Row } from "@/components/Card";
import { CheckIcon, PinIcon } from "@/components/icons";
import { QueryState } from "@/components/QueryState";
import { Screen } from "@/components/Screen";
import { StatusChip } from "@/components/StatusChip";
import { useBuyer, useOrder } from "@/lib/api/hooks";
import type { Order, OrderStatus } from "@/lib/api/types";
import { atTime, useNow } from "@/lib/clock";
import { copy } from "@/lib/copy";
import { formatKg, formatLongDay, formatRelativeDay, formatRiel, formatTime } from "@/lib/format";

export function OrderScreen() {
  const { number } = useParams<{ number: string }>();
  const router = useRouter();
  const query = useOrder(number);
  const order = query.data;
  const unpaid = order?.status === "pending_payment" || order?.status === "expired";
  const justPaid = order?.status === "paid";

  useEffect(() => {
    if (unpaid) router.replace(`/orders/${number}/pay`, NO_SLIDE);
  }, [unpaid, number, router]);

  return (
    <Screen
      title={justPaid ? copy.order.confirmed : copy.order.details}
      subtitle={order?.saleName ?? copy.miniService}
      back={justPaid ? "/sales" : "/orders"}
      backIcon={justPaid ? "close" : "back"}
      bottom={
        order && !unpaid && (
          <>
            {order.status === "ready_for_pickup" && (
              <ButtonLink href={`/orders/${number}/pickup`}>{copy.order.showCode}</ButtonLink>
            )}
            <ButtonLink href="/orders" variant={order.status === "ready_for_pickup" ? "secondary" : "primary"}>
              {copy.order.viewOrders}
            </ButtonLink>
          </>
        )
      }
    >
      <QueryState query={query} notFoundTitle={copy.error.orderNotFound} skeleton={["h-40", "h-18", "h-60"]}>
        {(data) => (
          <>
            {justPaid ? (
              <div role="status" className="mt-3.5 flex flex-col items-center text-center">
                <span className="flex size-16 items-center justify-center rounded-full bg-ready text-white">
                  <CheckIcon className="size-8" />
                </span>
                <h2 className="mt-2.5 text-2xl leading-8 font-bold">{copy.order.received}</h2>
                <p className="mt-2 text-muted">
                  {copy.order.summary(data.number, formatKg(data.totalKg), formatRiel(data.total))}
                </p>
              </div>
            ) : (
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-2xl leading-8 font-bold">{copy.order.heading(data.number)}</h2>
                  <p className="text-muted">
                    {copy.order.amounts(formatKg(data.totalKg), formatRiel(data.total))}
                  </p>
                </div>
                <span className="mt-1"><StatusChip status={data.status} /></span>
              </div>
            )}
            <Card className={`flex items-center gap-3.5 p-3.5 ${justPaid ? "mt-6.5" : "mt-4"}`}>
              <PinIcon className="size-[22px] text-primary" />
              <div>
                <p className="font-semibold">{data.dropoffPoint.name}</p>
                <p className="text-[15px] leading-5 text-muted">{formatLongDay(data.pickupDate)}</p>
              </div>
            </Card>
            <Progress order={data} />
            <h2 className="mt-4 mb-2 text-[17px] font-semibold">{copy.order.items}</h2>
            <Card className="flex flex-col gap-1.5 p-3.5">
              {data.items.map((item) => (
                <Row
                  key={item.productId}
                  label={copy.basket.line(item.name, formatKg(item.kg))}
                  value={formatRiel(item.kg * item.pricePerKg)}
                />
              ))}
            </Card>
          </>
        )}
      </QueryState>
    </Screen>
  );
}

const steps = ["paid", "packing", "on_the_way", "ready_for_pickup"] as const satisfies OrderStatus[];

function Progress({ order }: { order: Order }) {
  const now = useNow();
  const canMessage = useBuyer().data?.canMessage ?? true;
  const index = steps.findIndex((step) => step === order.status);
  // Collected and not collected come after every step.
  const reached = index === -1 ? steps.length - 1 : index;

  // The demo controls do not move the clock, so next-day steps show sample times.
  const pickupDay = formatRelativeDay(order.pickupDate, now);
  const at = (hours: number) => formatTime(atTime(order.pickupDate, 0, hours));
  const times = {
    paid:
      order.paidAt === null
        ? ""
        : copy.time.dayAndTime(formatRelativeDay(order.paidAt, now), formatTime(order.paidAt)),
    packing: (reached >= 1 ? copy.time.dayAndTime : copy.time.dayFromTime)(pickupDay, at(10)),
    on_the_way: copy.time.dayAndTime(pickupDay, at(11)),
    ready_for_pickup:
      reached >= 3
        ? copy.time.dayAndTime(pickupDay, at(14))
        : canMessage ? copy.order.botMessages : copy.order.checkHere,
  };

  return (
    <Card className="mt-3 p-3.5">
      <ol aria-label={copy.order.progress} aria-live="polite" className="flex flex-col gap-3">
        {steps.map((step, position) => {
          const done = position <= reached;
          return (
            <li key={step} className="flex items-start gap-3" aria-current={step === order.status ? "step" : undefined}>
              <span
                className={`flex size-[26px] shrink-0 items-center justify-center rounded-full ${done ? "bg-primary text-white" : "border-2 border-control"}`}
              >
                {done && <CheckIcon className="size-3.5" />}
              </span>
              <div>
                <p className={done ? "leading-6 font-semibold" : "leading-6 font-medium text-muted"}>
                  {copy.status[step]}
                  <span className="sr-only"> ({done ? copy.order.done : copy.order.notDone})</span>
                </p>
                <p className="text-sm leading-[19px] text-muted">{times[step]}</p>
              </div>
            </li>
          );
        })}
      </ol>
    </Card>
  );
}
