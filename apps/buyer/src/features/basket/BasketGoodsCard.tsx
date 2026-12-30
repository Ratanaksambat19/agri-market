"use client";

import { daysBetween, formatDate, formatKg, formatRiel, formatTime, formatWeekdayTime, useNow } from "@agri/shared";
import { Button, Card, Chip, ItemRow, StatusChip } from "@agri/ui";
import { Can } from "@/access";
import { t } from "@/lib/i18n";
import { BasketGoodsQuantity } from "./BasketGoodsQuantity";
import { removeSale, type BasketGroup, type BasketLine } from "./store";

const MINUTE = 60_000;

interface Props {
  group: BasketGroup;
  /** The key of the item whose quantity is open, in any card. */
  open: string | null;
  onOpen: (key: string | null) => void;
  onChange: (saleNumber: string, item: BasketLine["item"], kg: number) => void;
}

/** The goods of one sale. After its closing time they stay to be seen, but nobody can order them any more. */
export function BasketGoodsCard({ group: { sale, lines }, open, onOpen, onChange }: Props) {
  const now = useNow(MINUTE);
  const status = sale.isOpen ? "open" : "closed";
  const closes =
    daysBetween(now, sale.closesAt) === 0
      ? t("basketGoods.closes", { time: formatTime(sale.closesAt) })
      : t("basketGoods.closesOn", { time: formatWeekdayTime(sale.closesAt) });

  return (
    <Card className="px-3.5 pt-3.5 pb-1">
      <div className="flex items-start justify-between gap-3">
        <h2 className="min-w-0 text-[17px] leading-6.5 font-bold break-words">{sale.name}</h2>
        <div className="shrink-0">
          {sale.isOpen ? <Chip tone="waiting">{closes}</Chip> : <StatusChip kind="sale" status="closed" />}
        </div>
      </div>
      <p className="pb-2.5 text-sm/normal break-words text-muted">
        {t("basketGoods.from", { province: sale.province, day: formatDate(sale.pickupDate) })}
      </p>
      <ul className="divide-y divide-line border-t border-line">
        {lines.map(({ item, kg, amount }) => {
          const key = `${sale.number}/${item.id}`;
          return (
            <li key={item.id} className={`py-2.5 ${sale.isOpen ? "" : "text-muted"}`}>
              <ItemRow
                size="large"
                photoUrl={item.photoUrl}
                name={item.name}
                detail={oneUnit(t("common.pricePerKg", { price: formatRiel(item.pricePerKg) }))}
                detail2={sale.isOpen && kg === item.leftKg ? t("basketGoods.onlyLeft", { kg: formatKg(kg) }) : undefined}
                end={
                  <div className="flex flex-col items-end">
                    <Can
                      action="basket.edit"
                      status={status}
                      fallback={<span className="text-sm leading-6 text-muted">{formatKg(kg)}</span>}
                    >
                      <div className="flex items-center">
                        <BasketGoodsQuantity
                          product={item.name}
                          kg={kg}
                          max={item.leftKg}
                          open={open === key}
                          onOpen={(isOpen) => onOpen(isOpen ? key : null)}
                          onChange={(next) => onChange(sale.number, item, next)}
                        />
                        <span className="-ml-1 text-sm text-muted">{t("basketGoods.unit")}</span>
                      </div>
                    </Can>
                    <span className="font-semibold">{formatRiel(amount)}</span>
                  </div>
                }
              />
            </li>
          );
        })}
      </ul>
      {!sale.isOpen && (
        <div className="border-t border-line py-2.5">
          {/* Not an action: it needs an open sale, and this only tidies up on the phone. */}
          <Button variant="secondary" loading={false} onClick={() => removeSale(sale.number)}>
            {t("basketGoods.removeSale")}
          </Button>
        </div>
      )}
    </Card>
  );
}

/** A price without its unit says nothing, so the line never breaks inside. "\u2060" joins two letters invisibly. */
const oneUnit = (price: string) => price.replace(" ", "\u00a0").replace("/", "/\u2060");
