"use client";

import { GO_BACK } from "@/components/ScreenTransition";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Button, ButtonLink } from "@/components/Button";
import { Card, Row } from "@/components/Card";
import { AlertIcon, BasketIcon } from "@/components/icons";
import { Message } from "@/components/Message";
import { QueryState } from "@/components/QueryState";
import { Screen } from "@/components/Screen";
import { showToast } from "@/components/Toast";
import { useBuyer, useCreateOrder, useDropoffPoints, useSale } from "@/lib/api/hooks";
import { ApiError, type QuantityChange } from "@/lib/api/types";
import { useNow } from "@/lib/clock";
import { copy } from "@/lib/copy";
import { formatKg, formatLongDay, formatRiel, isValidPhone } from "@/lib/format";
import { basketLines, useBasket } from "./store";

export function BasketScreen() {
  const router = useRouter();
  const { basket, dropoffPointId, phone, setContact, setBasket, empty } = useBasket();
  const saleQuery = useSale(basket?.saleNumber);
  const points = useDropoffPoints();
  const createOrder = useCreateOrder();
  const canMessage = useBuyer().data?.canMessage ?? true;
  const now = useNow();
  const [changes, setChanges] = useState<QuantityChange[]>([]);
  const [showErrors, setShowErrors] = useState(false);
  const pointsRef = useRef<HTMLFieldSetElement>(null);
  const phoneRef = useRef<HTMLInputElement>(null);

  if (!basket) {
    return (
      <Screen
        title={copy.basket.title}
        subtitle={copy.miniService}
        back="/sales"
        bottom={<ButtonLink href="/sales" {...GO_BACK}>{copy.basket.seeSales}</ButtonLink>}
      >
        <Changes changes={changes} />
        <Message icon={<BasketIcon className="size-14" />} title={copy.basket.emptyTitle} text={copy.basket.emptyText} />
      </Screen>
    );
  }

  const sale = saleQuery.data;
  const { lines, total } = sale ? basketLines(sale, basket.quantities) : { lines: [], total: 0 };
  const isClosed = sale !== undefined && (!sale.isOpen || now >= sale.closesAt);
  const pointError = showErrors && !dropoffPointId;
  const phoneError = showErrors && !isValidPhone(phone);

  async function pay() {
    if (!basket || !dropoffPointId || !isValidPhone(phone)) {
      setShowErrors(true);
      if (!dropoffPointId) pointsRef.current?.querySelector("input")?.focus();
      else phoneRef.current?.focus();
      return;
    }
    setChanges([]);
    try {
      const order = await createOrder.mutateAsync({
        saleNumber: basket.saleNumber,
        items: lines.map((line) => ({ productId: line.product.id, kg: line.kg })),
        dropoffPointId,
        phone,
      });
      // The order now holds the goods, so the basket starts again.
      router.replace(`/orders/${order.number}/pay`);
      empty();
      setShowErrors(false);
    } catch (error) {
      if (error instanceof ApiError && error.code === "NOT_ENOUGH_LEFT") {
        setChanges(error.changes);
        const left = Object.fromEntries(error.changes.map((change) => [change.productId, change.leftKg]));
        setBasket(basket.saleNumber, { ...basket.quantities, ...left });
      } else if (!(error instanceof ApiError && error.code === "SALE_CLOSED")) {
        // A closed sale is shown by the refreshed sale data.
        showToast(copy.error.text);
      }
    }
  }

  return (
    <Screen
      title={copy.basket.title}
      subtitle={sale?.name ?? copy.miniService}
      back={`/sales/${basket.saleNumber}`}
      bottom={
        isClosed ? (
          <Button
            onClick={() => {
              router.push("/sales", GO_BACK);
              empty();
            }}
          >
            {copy.basket.closedAction}
          </Button>
        ) : (
          <>
            <Button onClick={pay} disabled={!sale || createOrder.isPending}>
              {createOrder.isPending ? copy.basket.paying : copy.basket.pay(formatRiel(total))}
            </Button>
            <ButtonLink variant="secondary" href={`/sales/${basket.saleNumber}`} {...GO_BACK}>
              {copy.basket.addMore}
            </ButtonLink>
          </>
        )
      }
    >
      <QueryState query={saleQuery} notFoundTitle={copy.error.saleNotFound} skeleton={["h-38", "h-16", "h-16", "h-12"]}>
        {(data) => (
          <>
            {isClosed && <Notice><p>{copy.basket.closed}</p></Notice>}
            <Changes changes={changes} />
            <Card className="flex flex-col gap-1.5 p-3.5">
              {lines.map(({ product, kg, amount }) => (
                <Row key={product.id} label={copy.basket.line(product.name, formatKg(kg))} value={formatRiel(amount)} />
              ))}
              <div className="mt-1 border-t border-line pt-2 text-lg font-bold">
                <Row label={copy.basket.total} value={formatRiel(total)} />
              </div>
            </Card>

            <fieldset ref={pointsRef} className="mt-3.5" aria-describedby={pointError ? "point-error" : undefined}>
              <legend className="mb-2.5 text-[17px] font-semibold">{copy.basket.where}</legend>
              <QueryState query={points} skeleton={["h-15", "h-15"]}>
                {(all) => (
                  <div className="flex flex-col gap-3">
                    {all.map((point) => (
                      <label
                        key={point.id}
                        className="flex min-h-15 cursor-pointer items-center gap-3 rounded-button border border-control bg-white px-3 py-2 has-checked:border-primary has-checked:bg-primary-tint has-focus-visible:outline-3 has-focus-visible:outline-primary"
                      >
                        <input
                          type="radio"
                          name="dropoff-point"
                          checked={dropoffPointId === point.id}
                          onChange={() => setContact({ dropoffPointId: point.id })}
                          className="size-[22px] shrink-0 accent-primary focus-visible:outline-none"
                        />
                        <span>
                          <span className="block font-semibold">{point.name}</span>
                          <span className="block text-sm text-muted">
                            {copy.basket.pointDetails(point.address, point.hours)}
                          </span>
                        </span>
                      </label>
                    ))}
                  </div>
                )}
              </QueryState>
              {pointError && <FieldError id="point-error">{copy.basket.pointError}</FieldError>}
            </fieldset>

            <p className="mt-3 text-sm leading-5 text-muted">
              {(canMessage ? copy.basket.pickupDay : copy.basket.pickupDayNoMessages)(formatLongDay(data.pickupDate))}
            </p>

            <label htmlFor="phone" className="mt-3 mb-1.5 block text-[15px] font-semibold">
              {copy.basket.phone}
            </label>
            <input
              ref={phoneRef}
              id="phone"
              type="tel"
              autoComplete="tel"
              required
              value={phone}
              onChange={(event) => setContact({ phone: event.target.value })}
              aria-invalid={phoneError}
              aria-describedby={phoneError ? "phone-error phone-help" : "phone-help"}
              className="h-12 w-full rounded-button border border-control bg-white px-3 aria-invalid:border-danger"
            />
            {phoneError && <FieldError id="phone-error">{copy.basket.phoneError}</FieldError>}
            <p id="phone-help" className="mt-2.5 text-sm leading-5 text-muted">{copy.basket.phoneHelp}</p>
          </>
        )}
      </QueryState>
    </Screen>
  );
}

function FieldError({ id, children }: { id: string; children: string }) {
  return (
    <p id={id} role="alert" className="mt-1.5 flex items-center gap-1.5 text-sm font-medium text-danger">
      <AlertIcon className="size-4" />
      {children}
    </p>
  );
}

function Notice({ children }: { children: React.ReactNode }) {
  return (
    <div role="alert" className="mb-3 flex gap-2.5 rounded-button bg-waiting-bg p-3 text-[15px] text-waiting">
      <AlertIcon className="mt-0.5 size-5" />
      <div>{children}</div>
    </div>
  );
}

/** What ran out since the buyer chose. */
function Changes({ changes }: { changes: QuantityChange[] }) {
  if (changes.length === 0) return null;
  return (
    <Notice>
      <p className="font-semibold">{copy.basket.changedTitle}</p>
      {changes.map((change) => (
        <p key={change.productId}>
          {change.leftKg === 0
            ? copy.basket.changedSoldOut(change.name)
            : copy.basket.changedLess(change.name, formatKg(change.leftKg), formatKg(change.wantedKg))}
        </p>
      ))}
      <p>{copy.basket.changedAction}</p>
    </Notice>
  );
}
