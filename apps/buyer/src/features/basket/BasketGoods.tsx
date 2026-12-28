"use client";

import { Card, ItemRow, Row } from "@agri/ui";
import { formatKg, formatRiel } from "@agri/shared";
import { StubNote } from "@/components/StubNote";
import type { BasketGroup } from "./store";

interface Props {
  groups: BasketGroup[];
  /** True while the order is being sent. Nothing may change then. */
  locked: boolean;
}

/** BUYER-4 builds this. */
export function BasketGoods({ groups, locked }: Props) {
  return (
    <section className="flex flex-col gap-3" aria-busy={locked}>
      {groups.map(({ sale, lines, kg, amount }) => (
        <Card key={sale.number} className="flex flex-col gap-2.5 p-3.5">
          <h2 className="font-bold">{sale.name}</h2>
          {lines.map((line) => (
            <ItemRow key={line.item.id} photoUrl={line.item.photoUrl} name={line.item.name} detail={formatKg(line.kg)} end={formatRiel(line.amount)} />
          ))}
          <Row label={formatKg(kg)} value={formatRiel(amount)} />
        </Card>
      ))}
      <StubNote task="BUYER-4" />
    </section>
  );
}
