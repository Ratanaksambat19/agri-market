"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/Button";
import { Card, Row } from "@/components/Card";
import { ProductPicture } from "@/components/ProductPicture";
import { Chip } from "@/components/StatusChip";
import { useBasket } from "@/features/basket/store";
import { SwitchSaleSheet } from "@/features/basket/SwitchSaleSheet";
import type { Sale } from "@/lib/api/types";
import { t } from "@/lib/i18n";
import { formatKg, formatShortDay, formatTime } from "@agri/shared";

function SaleCard({ sale, onView }: { sale: Sale; onView: () => void }) {
  const available = sale.products.reduce((sum, product) => sum + product.leftKg, 0);
  return (
    <Card className="flex flex-col gap-3 p-3.5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 id={`${sale.number}-name`} className="text-lg leading-6 font-bold">{sale.name}</h2>
          <p className="text-[15px] leading-5 text-muted">{t("sale.fromProvince", { province: sale.province })}</p>
        </div>
        <Chip tone="waiting">{t("sales.closes", { time: formatTime(sale.closesAt) })}</Chip>
      </div>
      <div className="flex flex-wrap gap-[7px]">
        {sale.products.map((product) => (
          <ProductPicture key={product.id} image={product.image} />
        ))}
      </div>
      <Row label={t("sales.pickup")} value={formatShortDay(sale.pickupDate)} />
      <Row label={t("sales.available")} value={formatKg(available)} />
      <Button onClick={onView} aria-describedby={`${sale.number}-name`}>
        {t("sales.view")}
      </Button>
    </Card>
  );
}

/** Sale cards that ask before leaving a basket from another sale. */
export function SaleCards({ sales }: { sales: Sale[] }) {
  const router = useRouter();
  const basketSale = useBasket((state) => state.basket?.saleNumber);
  const [switchTo, setSwitchTo] = useState<string | null>(null);

  function open(number: string) {
    if (basketSale && basketSale !== number) setSwitchTo(number);
    else router.push(`/sales/${number}`);
  }

  return (
    <div className="flex flex-col gap-3">
      {sales.map((sale) => (
        <SaleCard key={sale.number} sale={sale} onView={() => open(sale.number)} />
      ))}
      <SwitchSaleSheet
        open={switchTo !== null}
        onClose={() => setSwitchTo(null)}
        onEmptied={() => {
          setSwitchTo(null);
          router.push(`/sales/${switchTo}`);
        }}
      />
    </div>
  );
}
