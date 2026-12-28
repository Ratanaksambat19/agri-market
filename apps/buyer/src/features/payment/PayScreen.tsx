"use client";

import { GO_BACK } from "@/components/ScreenTransition";
import { QRCodeCanvas } from "qrcode.react";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { Button, ButtonLink } from "@/components/Button";
import { Card } from "@/components/Card";
import { ClockIcon } from "@/components/icons";
import { Message } from "@/components/Message";
import { QueryState } from "@/components/QueryState";
import { Screen } from "@/components/Screen";
import { showToast } from "@/components/Toast";
import { useOrder, useStartPayment } from "@/lib/api/hooks";
import { useNow } from "@/lib/clock";
import { t } from "@/lib/i18n";
import { formatCountdown, formatRiel } from "@/lib/format";
import { confirmClosing, hapticSuccess, isTelegram } from "@/lib/telegram";

// Plain text on purpose. This must never become a valid KHQR code.
const QR_TEXT = "DEMO ONLY - NOT A PAYMENT";

export function PayScreen() {
  const { number } = useParams<{ number: string }>();
  const router = useRouter();
  const now = useNow();
  const query = useOrder(number);
  const startPayment = useStartPayment();
  const qr = useRef<HTMLCanvasElement>(null);
  const order = query.data;
  const status = order?.status;
  const isPending = status === "pending_payment";

  useEffect(() => {
    if (isPending) return confirmClosing();
  }, [isPending]);

  useEffect(() => {
    if (!status || status === "pending_payment" || status === "expired") return;
    hapticSuccess();
    router.replace(`/orders/${number}`);
  }, [status, number, router]);

  function save() {
    // Telegram's browser cannot download an image made on the page.
    if (isTelegram()) return showToast(t("pay.saveInTelegram"));
    if (qr.current) saveQr(qr.current, number);
    showToast(t("pay.saved"));
  }

  const paymentStarted = startPayment.isPending || startPayment.isSuccess;

  return (
    <Screen
      title={t("pay.title")}
      subtitle={order?.saleName ?? t("miniService")}
      back="/orders"
      bottom={
        isPending ? (
          <>
            <Button
              disabled={paymentStarted}
              onClick={() => startPayment.mutate(number, { onError: () => showToast(t("error.text")) })}
            >
              {paymentStarted ? t("pay.bankOpened") : t("pay.openBank")}
            </Button>
            <Button variant="secondary" onClick={save}>{t("pay.save")}</Button>
          </>
        ) : status === "expired" ? (
          <>
            <ButtonLink href={`/sales/${order?.saleNumber}`} {...GO_BACK}>{t("pay.chooseAgain")}</ButtonLink>
            <ButtonLink href="/sales" {...GO_BACK} variant="secondary">{t("sale.seeAll")}</ButtonLink>
          </>
        ) : undefined
      }
    >
      <QueryState query={query} notFoundTitle={t("error.orderNotFound")} skeleton={["h-94", "h-11"]}>
        {(data) =>
          data.status === "expired" ? (
            <Message icon={<ClockIcon className="size-14" />} title={t("pay.expiredTitle")} text={t("pay.expiredText")} />
          ) : (
            <>
              <Card className="flex flex-col items-center p-3.5">
                <p className="text-[15px] text-muted">{t("pay.total")}</p>
                <p className="mt-1 text-[32px] leading-11 font-bold">{formatRiel(data.total)}</p>
                <div className="mt-2 rounded-button border-2 border-dashed border-control bg-white p-3">
                  <QRCodeCanvas
                    ref={qr}
                    value={QR_TEXT}
                    size={416}
                    style={{ width: 208, height: 208 }}
                    role="img"
                    aria-label={t("pay.qrLabel")}
                  />
                </div>
                <p className="mt-2 font-semibold text-danger">{t("pay.doNotPay")}</p>
                <p className="text-[15px] font-semibold">{t("pay.order", { number: data.number })}</p>
              </Card>
              <div className="mt-3 flex items-center gap-2 rounded-button bg-waiting-bg px-3 py-2.5 text-sm font-medium text-waiting">
                <ClockIcon className="size-5" />
                <span className="flex-1">{t("pay.hold")}</span>
                <span role="timer" aria-label={t("pay.holdLeft")} className="text-base font-bold tabular-nums">
                  {formatCountdown(data.holdExpiresAt - now)}
                </span>
              </div>
              <p role="status" className="mt-3 text-center text-[15px] leading-[21px] text-muted">{t("pay.waiting")}</p>
            </>
          )
        }
      </QueryState>
    </Screen>
  );
}

/** Saves the QR with its warning, so the image cannot be mistaken for a real code. */
function saveQr(source: HTMLCanvasElement, orderNumber: string) {
  const margin = 48;
  const canvas = document.createElement("canvas");
  canvas.width = source.width + margin * 2;
  canvas.height = source.height + margin * 2 + 48;
  const context = canvas.getContext("2d");
  if (!context) return;
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(source, margin, margin, source.width, source.width);
  context.fillStyle = "#a3261b";
  context.font = "bold 32px sans-serif";
  context.textAlign = "center";
  context.fillText(t("pay.doNotPay"), canvas.width / 2, canvas.height - margin);

  const link = document.createElement("a");
  link.href = canvas.toDataURL("image/png");
  link.download = `demo-qr-${orderNumber}.png`;
  link.click();
}
