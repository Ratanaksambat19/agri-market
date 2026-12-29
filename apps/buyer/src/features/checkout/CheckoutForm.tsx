"use client";

import { QueryState } from "@agri/ui";
import { formatRiel } from "@agri/shared";
import { ActionButton } from "@/access";
import { ScreenBottom } from "@/components/ScreenBottom";
import { StubNote } from "@/components/StubNote";
import type { BasketGroup } from "@/features/basket/store";
import { t } from "@/lib/i18n";
import { useDropoffPoints } from "@/queries/session";

interface Props {
  groups: BasketGroup[];
  /** Call it with true while the order is being sent, and with false after. It locks the goods. */
  onSending: (sending: boolean) => void;
}

/**
 * BUYER-5 builds this. The button does nothing yet.
 *
 * After an order, open its page first, and call clear() when this form goes away: in the function that an effect
 * returns. The next page takes a moment, so clear() before or right after router.replace() shows "Your basket is empty".
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- BUYER-5 calls onSending
export function CheckoutForm({ groups, onSending }: Props) {
  const points = useDropoffPoints();
  const total = groups.reduce((sum, { sale, amount }) => sum + (sale.isOpen ? amount : 0), 0);
  return (
    <section>
      <h2 className="mb-2.5 text-[17px] font-semibold">{t("checkout.where")}</h2>
      <QueryState query={points} skeleton={["h-15", "h-15"]}>
        {(all) => all.map((point) => <p key={point.id}>{point.name}</p>)}
      </QueryState>
      <StubNote task="BUYER-5" />
      <ScreenBottom>
        <ActionButton action="order.place" disabled>{t("checkout.order", { total: formatRiel(total) })}</ActionButton>
      </ScreenBottom>
    </section>
  );
}
