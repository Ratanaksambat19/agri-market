import type { HandoverPart } from "@agri/api";
import { formatRiel } from "@agri/shared";
import { Card, ItemRow } from "@agri/ui";
import { t } from "@/lib/i18n";

/** What the buyer gets now, by sale. */
export function ReadyGoods({ parts }: { parts: HandoverPart[] }) {
  return (
    <Card>
      <Parts parts={parts} />
    </Card>
  );
}

/** Grey, and on the colour of the page, because nobody may hand these over today. */
export function LaterGoods({ parts }: { parts: HandoverPart[] }) {
  return (
    <section className="rounded-card border border-line p-3.5 text-muted">
      <h2 className="mb-2.5 text-[15px] font-semibold">{t("handover.later")}</h2>
      <Parts parts={parts} />
    </section>
  );
}

function Parts({ parts }: { parts: HandoverPart[] }) {
  return (
    <div className="flex flex-col gap-3 divide-y divide-line">
      {parts.map(({ id, saleName, amount, lines }) => (
        <div key={id} className="flex flex-col gap-2 not-last:pb-3">
          <div className="flex items-baseline justify-between gap-2.5">
            <h3 className="min-w-0 font-bold break-words">{saleName}</h3>
            <span className="shrink-0 text-[15px] font-semibold">{formatRiel(amount)}</span>
          </div>
          {lines.map(({ name, kg }, index) => (
            <ItemRow
              key={index}
              photoUrl={null}
              name={name}
              // 1 kg is 1 pack.
              end={<span className="text-[15px] font-semibold">{t("handover.packs", { count: kg })}</span>}
            />
          ))}
        </div>
      ))}
    </div>
  );
}
