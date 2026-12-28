"use client";

import { GO_BACK } from "@/components/ScreenTransition";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Button, ButtonLink } from "@/components/Button";
import { Card, Row } from "@/components/Card";
import { AlertIcon, BasketIcon } from "@/components/icons";
import { Message } from "@/components/Message";
import { ProductPicture } from "@/components/ProductPicture";
import { QueryState } from "@/components/QueryState";
import { Screen } from "@/components/Screen";
import { Sheet } from "@/components/Sheet";
import { showToast } from "@/components/Toast";
import { useBuyer, useCreateOrder, useSale } from "@/lib/api/hooks";
import { ApiError, type QuantityChange } from "@/lib/api/types";
import { useNow } from "@/lib/clock";
import { t } from "@/lib/i18n";
import { formatKg, formatLongDay, formatRiel, isValidPhone } from "@/lib/format";
import { PhoneField, PointField } from "./ContactFields";
import { QuantityChip } from "./QuantityChip";
import { basketLines, useBasket } from "./store";

interface Product {
  id: string;
  name: string;
}

function setKg(productId: string, kg: number) {
  const { basket, setBasket } = useBasket.getState();
  if (basket) setBasket(basket.saleNumber, { ...basket.quantities, [productId]: kg });
}

export function BasketScreen() {
  /** The product the buyer is asked about before it is removed. */
  const [removing, setRemoving] = useState<Product | null>(null);
  return (
    <>
      <Basket onRemove={setRemoving} />
      {/* Outside the basket, so it can still slide away when the last product is removed. */}
      <Sheet
        open={removing !== null}
        title={t("basket.removeTitle", { product: removing?.name ?? "" })}
        onClose={() => setRemoving(null)}
      >
        <p>{t("basket.removeText")}</p>
        <Button
          onClick={() => {
            if (removing) setKg(removing.id, 0);
            setRemoving(null);
          }}
        >
          {t("basket.removeConfirm")}
        </Button>
        <Button variant="secondary" onClick={() => setRemoving(null)}>{t("basket.removeCancel")}</Button>
      </Sheet>
    </>
  );
}

function Basket({ onRemove }: { onRemove: (product: Product) => void }) {
  const router = useRouter();
  const { basket, dropoffPointId, phone, setBasket, empty } = useBasket();
  const saleQuery = useSale(basket?.saleNumber);
  const createOrder = useCreateOrder();
  const canMessage = useBuyer().data?.canMessage ?? true;
  const now = useNow(60_000);
  const [changes, setChanges] = useState<QuantityChange[]>([]);
  const [showErrors, setShowErrors] = useState(false);
  const pointsRef = useRef<HTMLFieldSetElement>(null);
  const phoneRef = useRef<HTMLInputElement>(null);

  if (!basket) {
    return (
      <Screen
        title={t("basket.title")}
        subtitle={t("miniService")}
        back="/sales"
        bottom={<ButtonLink href="/sales" {...GO_BACK}>{t("basket.seeSales")}</ButtonLink>}
      >
        <Changes changes={changes} />
        <Message icon={<BasketIcon className="size-14" />} title={t("basket.emptyTitle")} text={t("basket.emptyText")} />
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
        showToast(t("error.text"));
      }
    }
  }

  return (
    <Screen
      title={t("basket.title")}
      subtitle={sale?.name ?? t("miniService")}
      back={`/sales/${basket.saleNumber}`}
      bottom={
        isClosed ? (
          <Button
            onClick={() => {
              router.push("/sales", GO_BACK);
              empty();
            }}
          >
            {t("basket.closedAction")}
          </Button>
        ) : (
          <>
            <Button onClick={pay} disabled={!sale || createOrder.isPending}>
              {createOrder.isPending ? t("basket.paying") : t("basket.pay", { total: formatRiel(total) })}
            </Button>
            <ButtonLink variant="secondary" href={`/sales/${basket.saleNumber}`} {...GO_BACK}>
              {t("basket.addMore")}
            </ButtonLink>
          </>
        )
      }
    >
      <QueryState query={saleQuery} notFoundTitle={t("error.saleNotFound")} skeleton={["h-80", "h-16", "h-16", "h-12"]}>
        {(data) => (
          <>
            {isClosed && <Notice><p>{t("basket.closed")}</p></Notice>}
            <Changes changes={changes} />
            <Card className="p-3.5">
              {/* Locked while the order is being created, so it always matches what is shown. */}
              <fieldset disabled={isClosed || createOrder.isPending}>
                <ul className="flex flex-col divide-y divide-line">
                  {lines.map(({ product, kg, amount }) => (
                    <li key={product.id} className="flex items-center gap-3 py-2.5 first:pt-0">
                      <ProductPicture image={product.image} size="large" />
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold">{product.name}</p>
                        <p className="text-sm text-muted">{t("pricePerKg", { price: formatRiel(product.pricePerKg) })}</p>
                      </div>
                      <div className="flex shrink-0 flex-col items-end">
                        <div className="flex items-center">
                          <QuantityChip
                            product={product.name}
                            kg={kg}
                            max={product.leftKg}
                            onChange={(next) => (next === 0 ? onRemove(product) : setKg(product.id, next))}
                          />
                          <span className="-ml-1 text-sm text-muted">{t("basket.unit")}</span>
                        </div>
                        <span className="font-semibold">{formatRiel(amount)}</span>
                      </div>
                    </li>
                  ))}
                </ul>
              </fieldset>
              <div className="border-t border-line pt-2.5 text-lg font-bold">
                <Row label={t("basket.total")} value={formatRiel(total)} />
              </div>
            </Card>

            <PointField ref={pointsRef} label={t("basket.where")} error={pointError} />

            <p className="mt-3 text-sm leading-5 text-muted">
              {t(canMessage ? "basket.pickupDay" : "basket.pickupDayNoMessages", { day: formatLongDay(data.pickupDate) })}
            </p>

            <PhoneField ref={phoneRef} error={phoneError} />
          </>
        )}
      </QueryState>
    </Screen>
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
      <p className="font-semibold">{t("basket.changedTitle")}</p>
      {changes.map((change) => (
        <p key={change.productId}>
          {change.leftKg === 0
            ? t("basket.changedSoldOut", { product: change.name })
            : t("basket.changedLess", { product: change.name, left: formatKg(change.leftKg), wanted: formatKg(change.wantedKg) })}
        </p>
      ))}
      <p>{t("basket.changedAction")}</p>
    </Notice>
  );
}
