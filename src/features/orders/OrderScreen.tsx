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
import { t } from "@/lib/i18n";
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
      title={justPaid ? t("order.confirmed") : t("order.details")}
      subtitle={order?.saleName ?? t("miniService")}
      back={justPaid ? "/sales" : "/orders"}
      backIcon={justPaid ? "close" : "back"}
      bottom={
        order && !unpaid && (
          <>
            {order.status === "ready_for_pickup" && (
              <ButtonLink href={`/orders/${number}/pickup`}>{t("order.showCode")}</ButtonLink>
            )}
            <ButtonLink href="/orders" variant={order.status === "ready_for_pickup" ? "secondary" : "primary"}>
              {t("order.viewOrders")}
            </ButtonLink>
          </>
        )
      }
    >
      <QueryState query={query} notFoundTitle={t("error.orderNotFound")} skeleton={["h-40", "h-18", "h-60"]}>
        {(data) => (
          <>
            {justPaid ? (
              <div role="status" className="mt-3.5 flex flex-col items-center text-center">
                <span className="flex size-16 items-center justify-center rounded-full bg-ready text-white">
                  <CheckIcon className="size-8" />
                </span>
                <h2 className="mt-2.5 text-2xl leading-8 font-bold">{t("order.received")}</h2>
                <p className="mt-2 text-muted">
                  {t("order.summary", { number: data.number, kg: formatKg(data.totalKg), total: formatRiel(data.total) })}
                </p>
              </div>
            ) : (
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-2xl leading-8 font-bold">{t("order.heading", { number: data.number })}</h2>
                  <p className="text-muted">
                    {t("order.amounts", { kg: formatKg(data.totalKg), total: formatRiel(data.total) })}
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
            <h2 className="mt-4 mb-2 text-[17px] font-semibold">{t("order.items")}</h2>
            <Card className="flex flex-col gap-1.5 p-3.5">
              {data.items.map((item) => (
                <Row
                  key={item.productId}
                  label={t("basket.line", { product: item.name, kg: formatKg(item.kg) })}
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
  const now = useNow(60_000);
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
        : t("time.dayAndTime", { day: formatRelativeDay(order.paidAt, now), time: formatTime(order.paidAt) }),
    packing: t(reached >= 1 ? "time.dayAndTime" : "time.dayFromTime", { day: pickupDay, time: at(10) }),
    on_the_way: t("time.dayAndTime", { day: pickupDay, time: at(11) }),
    ready_for_pickup:
      reached >= 3
        ? t("time.dayAndTime", { day: pickupDay, time: at(14) })
        : canMessage ? t("order.botMessages") : t("order.checkHere"),
  };

  return (
    <Card className="mt-3 p-3.5">
      <ol aria-label={t("order.progress")} aria-live="polite" className="flex flex-col gap-3">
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
                  {t(`status.${step}`)}
                  <span className="sr-only"> ({done ? t("order.done") : t("order.notDone")})</span>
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
