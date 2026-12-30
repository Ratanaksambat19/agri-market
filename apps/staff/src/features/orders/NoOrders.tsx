import type { SaleDetail } from "@agri/api";
import { ListIcon, Message } from "@agri/ui";
import { t } from "@/lib/i18n";

export function NoOrders({ sale }: { sale: SaleDetail }) {
  const isOpen = sale.status === "open";
  return (
    <Message
      icon={<ListIcon className="size-12" />}
      title={isOpen ? t("orders.emptyOpen") : t("orders.emptyClosed")}
      text={isOpen ? t("orders.emptyOpenText") : t("orders.emptyClosedText")}
    />
  );
}
