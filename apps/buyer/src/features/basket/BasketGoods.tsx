"use client";

import { useState } from "react";
import { formatKg, formatRiel, haptic } from "@agri/shared";
import { Card, ConfirmSheet, Row } from "@agri/ui";
import { ActionButton } from "@/access";
import { t } from "@/lib/i18n";
import { BasketGoodsCard } from "./BasketGoodsCard";
import { setKg, type BasketGroup, type BasketLine } from "./store";

interface Props {
  groups: BasketGroup[];
  /** True while the order is being sent. Nothing may change then. */
  locked: boolean;
}

/** How long a sheet slides away, in ms. */
const CLOSING = 250;

/** One card for each sale, then the total of the sales that are still open. */
export function BasketGoods({ groups, locked }: Props) {
  /** The item whose quantity is open. Its id is only unique together with the sale. */
  const [open, setOpen] = useState<string | null>(null);
  /** What the buyer is asked about before it goes. */
  const [removing, setRemoving] = useState<{ saleNumber: string; item: BasketLine["item"] } | null>(null);

  const openGroups = groups.filter(({ sale }) => sale.isOpen);
  const kg = openGroups.reduce((sum, group) => sum + group.kg, 0);
  const amount = openGroups.reduce((sum, group) => sum + group.amount, 0);

  function change(saleNumber: string, item: BasketLine["item"], next: number) {
    haptic();
    if (next > 0) return setKg(saleNumber, item.id, next);
    setOpen(null);
    setRemoving({ saleNumber, item });
  }

  function remove() {
    if (!removing) return;
    const { saleNumber, item } = removing;
    setRemoving(null);
    // The last goods take this whole part of the screen with them, and the sheet too. So the sheet goes first.
    setTimeout(() => setKg(saleNumber, item.id, 0), CLOSING);
  }

  return (
    <section className="flex flex-col gap-3" aria-busy={locked}>
      {/* Locks every button in the cards at once. */}
      <fieldset disabled={locked} className="flex min-w-0 flex-col gap-3">
        {groups.map((group) => (
          <BasketGoodsCard key={group.sale.number} group={group} open={locked ? null : open} onOpen={setOpen} onChange={change} />
        ))}
      </fieldset>
      {openGroups.length > 0 && (
        <Card className="p-3.5 text-lg leading-7 font-bold">
          <Row label={t("basketGoods.total", { kg: formatKg(kg) })} value={formatRiel(amount)} />
        </Card>
      )}
      <ConfirmSheet
        open={removing !== null}
        title={t("basketGoods.removeTitle", { product: removing?.item.name ?? "" })}
        onClose={() => setRemoving(null)}
        confirm={
          <ActionButton action="basket.edit" status="open" loading={false} onClick={remove}>
            {t("basketGoods.removeConfirm")}
          </ActionButton>
        }
        cancelLabel={t("basketGoods.removeCancel")}
      >
        <p>{t("basketGoods.removeText")}</p>
      </ConfirmSheet>
    </section>
  );
}
