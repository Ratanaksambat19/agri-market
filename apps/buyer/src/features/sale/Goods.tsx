import type { BuyerSale, BuyerSaleItem, Kg } from "@agri/api";
import { formatKg, formatRiel, formatTime, formatTimeLeft, toMs } from "@agri/shared";
import { Card, Chip, ClockIcon, ProductPicture, RichText } from "@agri/ui";
import { Can } from "@/access";
import { QuantityControl } from "@/components/QuantityControl";
import { t } from "@/lib/i18n";

interface Props {
  sale: BuyerSale;
  lines: { item: BuyerSaleItem; kg: Kg }[];
  now: number;
  onChange: (saleItemId: string, kg: Kg) => void;
}

/** The goods of an open sale, two next to each other. */
export function Goods({ sale: { closesAt }, lines, now, onChange }: Props) {
  return (
    <>
      <div className="mb-3 flex items-center gap-2.5">
        <ClockIcon className="size-5 text-primary" />
        <p className="flex-1"><RichText text={t("sale.closesAt", { time: formatTime(closesAt) })} /></p>
        {now > 0 && <p className="font-semibold text-primary">{formatTimeLeft(toMs(closesAt) - now)}</p>}
      </div>
      <ul className="grid grid-cols-2 gap-2.5">
        {lines.map(({ item, kg }) => (
          <li key={item.id} className="min-w-0">
            <ProductCard item={item} kg={kg} onChange={(next) => onChange(item.id, next)} />
          </li>
        ))}
      </ul>
    </>
  );
}

function ProductCard({ item, kg, onChange }: { item: BuyerSaleItem; kg: Kg; onChange: (kg: Kg) => void }) {
  const { name, photoUrl, pricePerKg, leftKg } = item;
  const soldOut = leftKg === 0;
  return (
    <Card className="h-full p-2 pb-2.5">
      <div className="relative flex h-34 items-start justify-center rounded-[10px] bg-produce">
        <span className={soldOut ? "opacity-40" : undefined}><ProductPicture photoUrl={photoUrl} size="card" /></span>
        <div className="absolute right-0 bottom-0">
          {soldOut ? (
            <span className="block p-1.5"><Chip tone="neutral">{t("sale.soldOut")}</Chip></span>
          ) : (
            <Can action="basket.edit" status="open">
              <QuantityControl product={name} kg={kg} max={leftKg} onChange={onChange} />
            </Can>
          )}
        </div>
      </div>
      <h2 className="mt-1.5 leading-5.5 font-semibold break-words">{name}</h2>
      {/* A price without its unit says nothing, so they stay on one line. */}
      <p className="text-[15px] leading-5.5 font-medium whitespace-nowrap">{t("common.pricePerKg", { price: formatRiel(pricePerKg) })}</p>
      <p className="text-sm text-muted">{t("sale.left", { kg: formatKg(leftKg) })}</p>
    </Card>
  );
}
