import type { SaleDetail } from "@agri/api";
import { formatKg, formatRiel } from "@agri/shared";
import { Card, ItemRow } from "@agri/ui";
import { t } from "@/lib/i18n";
import { itemName } from "@/lib/itemName";

/** What the sale sells, with the prices of this sale. */
export function SaleItems({ sale: { status, items } }: { sale: SaleDetail }) {
  return (
    <Card className="flex flex-col gap-2.5 p-3.5">
      <h2 className="font-bold">{t("parts.items")}</h2>
      {items.map((item) => {
        const { orderedKg: ordered, offeredKg } = item;
        const offered = formatKg(offeredKg);
        return (
          <ItemRow
            key={item.id}
            photoUrl={item.photoUrl}
            name={itemName(item)}
            detail={t("common.pricePerKg", { price: formatRiel(item.pricePerKg) })}
            end={
              <span className="text-[15px] font-semibold">
                {status === "draft" ? offered : t("orders.kgOfOffered", { ordered, offered })}
              </span>
            }
          />
        );
      })}
    </Card>
  );
}
