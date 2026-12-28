"use client";

import { usePathname, useRouter } from "next/navigation";
import { Button } from "@/components/Button";
import { Sheet } from "@/components/Sheet";
import { showToast } from "@/components/Toast";
import { useBasket } from "@/features/basket/store";
import { useOpenSales, useOrder } from "@/lib/api/hooks";
import { mock } from "@/lib/api/mock";
import type { Order } from "@/lib/api/types";
import { t } from "@/lib/i18n";
import { useDemoAction } from "./hooks";
import { resetDemo } from "./reset";
import { useDemoPanel } from "./useLongPress";

const { demoApi } = mock;

async function moveOrder(action: () => Promise<Order | null>) {
  const order = await action();
  return order ? t("demo.orderMoved", { number: order.number, status: t(`orderStatus.${order.status}`) }) : t("demo.noOrder");
}

/** The sale on screen, or the closest match when the screen shows no single sale. */
function useSaleOnScreen(open: boolean): string | undefined {
  const pathname = usePathname();
  const inSale = pathname.match(/^\/sales\/([\w-]+)/)?.[1];
  const orderNumber = pathname.match(/^\/orders\/([\w-]+)/)?.[1];
  const order = useOrder(open ? orderNumber : undefined);
  const openSales = useOpenSales(open);
  const inBasket = useBasket((state) => state.basket?.saleNumber);
  return inSale ?? order.data?.saleNumber ?? inBasket ?? openSales.data?.at(0)?.number;
}

/** The presenter plays the staff side here. */
export function DemoPanel() {
  const router = useRouter();
  const { open, setOpen } = useDemoPanel();
  const sale = useSaleOnScreen(open);
  const demo = useDemoAction();
  const close = () => setOpen(false);

  const run = (action: () => Promise<string>) =>
    demo.mutate(action, {
      onSuccess: showToast,
      onError: () => showToast(t("error.title")),
      onSettled: close,
    });
  const go = (path: string) => {
    close();
    router.push(path);
  };

  const orderActions = [
    { label: t("demo.nextStatus"), action: demoApi.nextStatus },
    { label: t("demo.markReady"), action: demoApi.markReady },
    { label: t("demo.paymentArrives"), action: demoApi.paymentArrives },
    { label: t("demo.holdEnds"), action: demoApi.holdEnds },
  ];

  return (
    <Sheet open={open} title={t("demo.title")} onClose={close}>
      <p className="-mt-2 text-[15px] text-muted">{t("demo.intro")}</p>
      <div className="grid grid-cols-2 gap-2.5">
        {orderActions.map(({ label, action }) => (
          <Button key={label} variant="secondary" disabled={demo.isPending} onClick={() => run(() => moveOrder(action))}>
            {label}
          </Button>
        ))}
        <Button
          variant="secondary"
          disabled={demo.isPending || !sale}
          onClick={() => sale && run(async () => t("demo.saleClosed", { sale: (await demoApi.closeSale(sale)).number }))}
        >
          {sale ? t("demo.closeSale", { sale }) : t("demo.closeSaleNone")}
        </Button>
        <Button
          variant="secondary"
          disabled={demo.isPending || !sale}
          onClick={() =>
            sale &&
            run(async () => {
              const product = await demoApi.sellOut(sale);
              return product ? t("demo.soldOut", { product }) : t("demo.nothingLeft");
            })
          }
        >
          {sale ? t("demo.sellOut", { sale }) : t("demo.sellOutNone")}
        </Button>
        <Button variant="secondary" onClick={() => go("/demo/channel")}>{t("demo.openChannel")}</Button>
        <Button variant="secondary" onClick={() => go("/demo/bot")}>{t("demo.openBot")}</Button>
      </div>
      <Button onClick={resetDemo}>{t("demo.reset")}</Button>
    </Sheet>
  );
}
