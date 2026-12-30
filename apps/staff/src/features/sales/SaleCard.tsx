import Link from "next/link";
import type { ReactNode } from "react";
import type { SaleSummary } from "@agri/api";
import { formatKg, formatRiel, formatTime } from "@agri/shared";
import { Card, ProgressBar, StatusChip } from "@agri/ui";
import { Can, useAccess } from "@/access";
import { ExportButtons } from "@/components/ExportButtons";
import { t } from "@/lib/i18n";
import { saleDays } from "@/lib/saleDays";

/** One sale. The card is one link, and the files of a completed sale are buttons below it, outside of the link. */
export function SaleCard({ sale }: { sale: SaleSummary }) {
  const { number, name, status } = sale;
  const { can } = useAccess();
  // A draft opens at its first step, which needs all three. Who may not open it still sees that it is there.
  const canOpen = status !== "draft" || (can("sales.create") && can("sales.edit", { status }) && can("items.view"));
  const content = (
    <>
      {/* With large text the status goes below the name. */}
      <div className="flex flex-wrap items-start gap-x-2.5 gap-y-1">
        <h2 className="min-w-0 flex-1 basis-32 text-[17px] leading-6.5 font-bold break-words">{name}</h2>
        <StatusChip kind="sale" status={status} />
      </div>
      <p className="text-sm leading-5.5 text-muted">{number}, {saleDays(sale)}</p>
      <KeyFact sale={sale} />
    </>
  );
  const box = "flex flex-col gap-1.5 p-3.5";
  return (
    <Card className="overflow-hidden">
      {canOpen ? (
        <Link href={`/sales/${number}`} className={`${box} rounded-card -outline-offset-3 active:bg-primary-tint`}>
          {content}
        </Link>
      ) : (
        <div className={box}>{content}</div>
      )}
      {status === "completed" && (
        <Can action="orders.export" status={status}>
          <div className="flex flex-col gap-2.5 px-3.5 pb-3.5">
            <ExportButtons sale={sale} list={{ type: "ORDERS" }} />
          </div>
        </Can>
      )}
    </Card>
  );
}

/** What matters most at this moment of the sale. */
function KeyFact({ sale }: { sale: SaleSummary }) {
  const { status, offeredKg, orderedKg, orderCount, collectedCount } = sale;
  switch (status) {
    case "draft":
      return <Fact>{t("sales.draft", { kg: formatKg(offeredKg) })}</Fact>;
    case "open":
      return (
        <>
          <Fact>{t("sales.open", { ordered: orderedKg, offered: formatKg(offeredKg), time: formatTime(sale.closesAt) })}</Fact>
          <ProgressBar label={t("sales.openBar")} value={orderedKg} max={offeredKg} />
        </>
      );
    case "ready_for_pickup":
      return (
        <>
          <Fact>{t("sales.ready", { collected: collectedCount, count: orderCount })}</Fact>
          <ProgressBar label={t("sales.readyBar")} value={collectedCount} max={orderCount} />
        </>
      );
    case "completed":
      return (
        <>
          <Fact>{t("sales.total", { kg: formatKg(orderedKg), count: orderCount, amount: formatRiel(sale.totalAmount) })}</Fact>
          <p className="text-sm leading-5.5 text-muted">{collected(orderCount, collectedCount)}</p>
        </>
      );
    // From closed to arrived, and any status that the server adds later.
    default:
      return <Fact>{t("sales.closed", { kg: formatKg(orderedKg), count: sale.buyerCount })}</Fact>;
  }
}

const Fact = ({ children }: { children: ReactNode }) => <p className="text-[15px] leading-6">{children}</p>;

function collected(orders: number, done: number): string {
  // A sale without orders is completed as soon as it closes.
  if (orders === 0) return t("sales.noOrders");
  return done === orders ? t("sales.allCollected") : t("sales.notCollected", { collected: done, left: orders - done });
}
