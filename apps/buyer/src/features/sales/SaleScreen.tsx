"use client";

import { GO_BACK } from "@/components/ScreenTransition";
import { useParams, useRouter } from "next/navigation";
import { Button, ButtonLink } from "@/components/Button";
import { Card } from "@/components/Card";
import { ClockIcon } from "@/components/icons";
import { Message } from "@/components/Message";
import { ProductPicture } from "@/components/ProductPicture";
import { QuantityControl } from "@/components/QuantityControl";
import { QueryState } from "@/components/QueryState";
import { RichText } from "@/components/RichText";
import { Screen } from "@/components/Screen";
import { Chip } from "@/components/StatusChip";
import { basketLines, useBasket, useQuantities, type Quantities } from "@/features/basket/store";
import { SwitchSaleSheet } from "@/features/basket/SwitchSaleSheet";
import { useOpenSales, useSale } from "@/lib/api/hooks";
import type { Sale, SaleProduct } from "@/lib/api/types";
import { daysBetween, useNow } from "@/lib/clock";
import { t } from "@/lib/i18n";
import { formatKg, formatRiel, formatShortDay, formatTime, formatTimeLeft } from "@/lib/format";
import { SaleCards } from "./SaleCard";

export function SaleScreen() {
  const { number } = useParams<{ number: string }>();
  const router = useRouter();
  const now = useNow(60_000);
  const query = useSale(number);
  const chosen = useQuantities(number);
  const { choose, setBasket } = useBasket.getState();
  const basketSale = useBasket((state) => state.basket?.saleNumber);

  const sale = query.data;
  const isOpen = sale !== undefined && sale.isOpen && now < sale.closesAt;

  // Never offer more than is left, even if another buyer was faster.
  const quantities: Quantities = {};
  for (const product of sale?.products ?? []) {
    quantities[product.id] = Math.min(chosen[product.id] ?? 0, product.leftKg);
  }
  const { totalKg, total } = sale ? basketLines(sale, quantities) : { totalKg: 0, total: 0 };

  let bottom;
  if (isOpen) {
    bottom = (
      <Button
        disabled={totalKg === 0}
        onClick={() => {
          setBasket(number, quantities);
          router.push("/basket");
        }}
      >
        {totalKg === 0 ? t("sale.choose") : t("sale.add", { kg: formatKg(totalKg), total: formatRiel(total) })}
      </Button>
    );
  } else if (sale) {
    bottom = (
      <>
        <ButtonLink href="/sales" {...GO_BACK} variant="secondary">{t("sale.seeAll")}</ButtonLink>
        <ButtonLink href="/orders" variant="secondary">{t("sale.viewOrders")}</ButtonLink>
      </>
    );
  }

  return (
    <Screen title={sale?.name ?? ""} subtitle={sale?.province ?? t("miniService")} back="/sales" bottom={bottom}>
      <QueryState query={query} notFoundTitle={t("error.saleNotFound")} skeleton={["h-8", "h-51", "h-51"]}>
        {(data) =>
          isOpen ? (
            <>
              <div className="mb-3 flex items-center gap-2.5">
                <ClockIcon className="size-5 text-primary" />
                <p className="flex-1"><RichText text={t("sale.closesAt", { time: formatTime(data.closesAt) })} /></p>
                <p className="font-semibold text-primary">{formatTimeLeft(data.closesAt - now)}</p>
              </div>
              <ul className="grid grid-cols-2 gap-2.5">
                {data.products.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    kg={quantities[product.id]}
                    onChange={(kg) => choose(number, { ...quantities, [product.id]: kg })}
                  />
                ))}
              </ul>
              <SwitchSaleSheet
                open={basketSale !== undefined && basketSale !== number}
                onClose={() => router.replace("/sales", GO_BACK)}
                onEmptied={() => {}}
              />
            </>
          ) : (
            <ClosedSale sale={data} now={now} />
          )
        }
      </QueryState>
    </Screen>
  );
}

function ProductCard({ product, kg, onChange }: { product: SaleProduct; kg: number; onChange: (kg: number) => void }) {
  const soldOut = product.leftKg === 0;
  return (
    <li>
      <Card className="h-full p-2 pb-2.5">
        <div className="relative flex h-34 items-start justify-center rounded-[10px] bg-produce">
          <span className={soldOut ? "opacity-40" : undefined}><ProductPicture image={product.image} size="card" /></span>
          <div className="absolute right-0 bottom-0">
            {soldOut ? (
              <span className="block p-1.5"><Chip tone="neutral">{t("sale.soldOut")}</Chip></span>
            ) : (
              <QuantityControl product={product.name} kg={kg} max={product.leftKg} onChange={onChange} />
            )}
          </div>
        </div>
        <h2 className="mt-1.5 leading-[22px] font-semibold">{product.name}</h2>
        <p className="text-[15px] leading-[22px] font-medium">{t("pricePerKg", { price: formatRiel(product.pricePerKg) })}</p>
        <p className="text-sm text-muted">{t("sale.left", { kg: formatKg(product.leftKg) })}</p>
      </Card>
    </li>
  );
}

function ClosedSale({ sale, now }: { sale: Sale; now: number }) {
  const others = useOpenSales();
  const time = formatTime(sale.closesAt);
  const today = daysBetween(sale.closesAt, now) === 0;
  const day = formatShortDay(sale.closesAt);

  return (
    <QueryState query={others} skeleton={["h-40", "h-63"]}>
      {(data) => {
        const sales = data.filter((other) => other.number !== sale.number);
        const text =
          sales.length > 0
            ? today ? t("sale.closedToday", { time }) : t("sale.closedEarlier", { day, time })
            : today ? t("sale.closedTodayNoOthers", { time }) : t("sale.closedEarlierNoOthers", { day, time });
        return (
          <>
            <Message icon={<ClockIcon className="size-14" />} title={t("sale.closedTitle")} text={text} />
            <SaleCards sales={sales} />
          </>
        );
      }}
    </QueryState>
  );
}
